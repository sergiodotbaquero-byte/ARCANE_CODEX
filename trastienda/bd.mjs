// Codex Hobby Center — la base de datos.
//
// Es SQLite, y puede vivir en dos sitios con el mismo SQL:
//   · un archivo (datos/tienda.db) en tu equipo o en un servidor propio, con el motor que Node ya trae;
//   · Turso, que es SQLite por internet, para la página publicada en Netlify. Se habla por HTTP, con la
//     API que documentan en https://docs.turso.tech/sdk/http/reference, así que no hay paquetes que instalar.
//
// Las dos ofrecen lo mismo:
//   una(sql, args)      la primera fila, o null
//   todas(sql, args)    las filas
//   varias(consultas)   varias lecturas en un solo viaje: [[fila…], [fila…]]
//   escribir(cambios)   una transacción: se aplican todos los cambios o ninguno → [{ cambios, filas }]
// Una consulta es { sql, args }. Las reglas que no se pueden romper (por ejemplo, que no haya menos de
// cero copias) son restricciones de las tablas: si un cambio las viola, escribir() deshace todo y lanza
// un ErrorBD con restriccion = true.

import { mkdirSync } from "node:fs"
import { dirname } from "node:path"

export class ErrorBD extends Error {
  constructor(mensaje, { restriccion = false, sinTabla = false, conexion = false } = {}) {
    super(mensaje)
    this.name = "ErrorBD"
    this.restriccion = restriccion
    this.sinTabla = sinTabla
    this.conexion = conexion // la dirección o la llave están mal: lo arregla quien conecta la base
  }
}
const malConectada = (mensaje) => new ErrorBD(mensaje, { conexion: true })

function traducir(mensaje) {
  return new ErrorBD(mensaje, { restriccion: /constraint/i.test(mensaje), sinTabla: /no such table/i.test(mensaje) })
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const devuelveFilas = (sql) => /^\s*(select|with|pragma)\b/i.test(sql) || /\breturning\b/i.test(sql)
const valor = (v) => (v === undefined ? null : typeof v === "boolean" ? Number(v) : v)

/** Abre la base. Con `url` usa Turso; si no, el archivo. */
export async function abrirBD({ url, token, archivo } = {}) {
  return url ? abrirTurso(url, token) : abrirArchivo(archivo)
}

/* ------------------------------------------------------------- archivo */

async function abrirArchivo(ruta) {
  let DatabaseSync
  try {
    const motor = "node:sqlite" // en una variable: el empaquetador de Netlify no tiene que buscarlo
    ;({ DatabaseSync } = await import(motor))
  } catch {
    throw new ErrorBD(`La base de datos local necesita Node 22.13 o más reciente (tienes ${process.version}).`)
  }
  if (ruta !== ":memory:") mkdirSync(dirname(ruta), { recursive: true })
  const bd = new DatabaseSync(ruta, { timeout: 5000 })
  bd.exec("PRAGMA journal_mode = TRUNCATE")

  const preparadas = new Map()
  const preparar = (sql) => {
    let p = preparadas.get(sql)
    if (!p) {
      if (preparadas.size > 300) preparadas.clear()
      preparadas.set(sql, (p = bd.prepare(sql)))
    }
    return p
  }
  const correr = ({ sql, args = [] }) => {
    const a = args.map(valor)
    if (devuelveFilas(sql)) {
      const filas = preparar(sql).all(...a).map((f) => ({ ...f }))
      return { cambios: filas.length, filas }
    }
    return { cambios: Number(preparar(sql).run(...a).changes), filas: [] }
  }
  const cuidar = (fn) => {
    try {
      return fn()
    } catch (e) {
      throw traducir(e.message)
    }
  }
  return {
    tipo: "archivo",
    todas: async (sql, args) => cuidar(() => correr({ sql, args }).filas),
    una: async (sql, args) => cuidar(() => correr({ sql, args }).filas[0] || null),
    varias: async (consultas) => cuidar(() => consultas.map((c) => correr(c).filas)),
    escribir: async (cambios) =>
      cuidar(() => {
        bd.exec("BEGIN IMMEDIATE")
        try {
          const r = cambios.map(correr)
          bd.exec("COMMIT")
          return r
        } catch (e) {
          try {
            bd.exec("ROLLBACK")
          } catch {}
          throw e
        }
      }),
    cerrar: () => {
      preparadas.clear()
      bd.close()
    },
  }
}

/* --------------------------------------------------------------- Turso */

function aTurso(v) {
  v = valor(v)
  if (v === null) return { type: "null" }
  if (typeof v === "number") return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v }
  if (typeof v === "bigint") return { type: "integer", value: String(v) }
  return { type: "text", value: String(v) }
}
function deTurso(v) {
  return v.type === "null" ? null : v.type === "integer" ? Number(v.value) : v.type === "blob" ? v.base64 : v.value
}

async function abrirTurso(direccion, token) {
  const raiz = String(direccion).trim().replace(/^(?:libsql|turso|wss):/i, "https:").replace(/\/+$/, "")
  let sitio
  try {
    sitio = new URL(raiz)
  } catch {
    throw malConectada("TURSO_DATABASE_URL no es una dirección válida. Debe verse como libsql://mi-base-mi-cuenta.turso.io")
  }
  // la llave solo viaja cifrada; http se acepta únicamente dentro del mismo equipo (para las pruebas)
  const enCasa = /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(sitio.hostname)
  if (sitio.protocol !== "https:" && !enCasa) throw malConectada("TURSO_DATABASE_URL debe empezar por libsql:// o https://")
  if (!token && !enCasa) throw malConectada("Falta TURSO_AUTH_TOKEN, la llave de la base de datos.")

  async function tuberia(requests, hilo = {}) {
    let r
    try {
      r = await fetch((hilo.url || raiz) + "/v2/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
        body: JSON.stringify({ baton: hilo.baton || null, requests }),
        signal: AbortSignal.timeout(20000),
      })
    } catch (e) {
      if (e.cause && e.cause.code === "ENOTFOUND") throw malConectada("La dirección de TURSO_DATABASE_URL no existe. Cópiala otra vez de Turso.")
      throw Object.assign(new ErrorBD("No pude hablar con la base de datos: " + e.message), { pasajero: true })
    }
    if (!r.ok) {
      const texto = (await r.text().catch(() => "")).slice(0, 300)
      if (r.status === 401 || r.status === 403) throw malConectada("La base de datos rechazó la llave. Revisa TURSO_AUTH_TOKEN: debe ser de esta base y permitir escribir.")
      if (r.status === 404) throw malConectada("En la dirección de TURSO_DATABASE_URL no hay una base de datos. Cópiala otra vez de Turso.")
      throw Object.assign(new ErrorBD(`La base de datos respondió HTTP ${r.status}: ${texto}`), { pasajero: r.status >= 500 || r.status === 429 })
    }
    const j = await r.json()
    return { hilo: { baton: j.baton, url: j.base_url || hilo.url }, resultados: j.results }
  }
  const pedir = ({ sql, args = [] }) => ({ type: "execute", stmt: { sql, args: args.map(aTurso) } })
  const leer = (r) => {
    if (r.type === "error") throw traducir(r.error.message)
    const { cols, rows, affected_row_count } = r.response.result
    return { cambios: Number(affected_row_count) || 0, filas: rows.map((f) => Object.fromEntries(f.map((v, i) => [cols[i].name, deTurso(v)]))) }
  }
  // Si la conexión falla, una lectura se puede repetir sin riesgo
  async function varias(consultas) {
    for (let intento = 1; ; intento++) {
      try {
        const { resultados } = await tuberia([...consultas.map(pedir), { type: "close" }])
        return consultas.map((_, i) => leer(resultados[i]).filas)
      } catch (e) {
        if (!e.pasajero || intento >= 3) throw e
        await dormir(150 * intento)
      }
    }
  }
  // Tres viajes: abrir, aplicar, confirmar. La API ejecuta todo lo que se le manda aunque algo falle en
  // el camino; por eso nada se envía hasta saber que la transacción abrió, y solo se confirma si todo
  // salió bien.
  async function escribir(cambios) {
    let hilo = null
    for (let intento = 1; ; intento++) {
      try {
        const r = await tuberia([pedir({ sql: "BEGIN IMMEDIATE" })])
        hilo = r.hilo
        leer(r.resultados[0])
        break
      } catch (e) {
        if (hilo) await tuberia([{ type: "close" }], hilo).catch(() => {})
        hilo = null
        // otra escritura la tiene ocupada: se espera un poco más cada vez, sin que todas vuelvan juntas
        const ocupada = /busy|locked/i.test(e.message)
        if (!(e.pasajero || ocupada) || intento >= 8) throw e
        await dormir(100 * intento * (0.6 + Math.random() * 0.8))
      }
    }
    let salida
    try {
      const r = await tuberia(cambios.map(pedir), hilo)
      hilo = r.hilo
      salida = r.resultados.map(leer)
    } catch (e) {
      await tuberia([pedir({ sql: "ROLLBACK" }), { type: "close" }], hilo).catch(() => {})
      throw e
    }
    const fin = await tuberia([pedir({ sql: "COMMIT" }), { type: "close" }], hilo)
    leer(fin.resultados[0])
    return salida
  }
  return {
    tipo: "turso",
    varias,
    todas: async (sql, args) => (await varias([{ sql, args }]))[0],
    una: async (sql, args) => (await varias([{ sql, args }]))[0][0] || null,
    escribir,
    cerrar: () => {},
  }
}
