#!/usr/bin/env node
/*
  Codex Hobby Center — precios de mercado y TRM del día.

  Lee data/inventario.js, consulta en Scryfall el precio de mercado de TCGplayer
  (en dólares, por impresión y acabado) y la TRM oficial de la Superintendencia
  Financiera (datos.gov.co), y escribe data/precios.js. La página usa ese archivo
  en lugar de los precios con los que se generó el inventario.

  Uso, desde la carpeta del proyecto:
    node scripts/actualizar_precios.mjs             publica solo si toca (reglas abajo)
    node scripts/actualizar_precios.mjs --forzar    publica siempre
    node scripts/actualizar_precios.mjs --revisar   consulta y resume, sin escribir nada

  Escribe data/precios.js (publica) cuando:
    - el archivo no existe o es de otro inventario;
    - pasaron DIAS_ENTRE_PUBLICACIONES días desde la última publicación (7);
    - alguna carta subió ALERTA_PORCENTAJE % (25) y al menos ALERTA_USD dólares (3),
      o una carta que no tenía precio ahora vale ALERTA_USD dólares o más;
    - se pide con --forzar (o con la variable FORZAR=1).
  Las tres cifras se cambian con variables de entorno del mismo nombre.
  Cada publicación es un despliegue nuevo de la página; en el plan gratis de
  Netlify por créditos cada despliegue cuesta 15 de 300 créditos al mes, por eso
  no se publica a diario.

  Sin dependencias: Node 18 o superior.
*/
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..")
const INVENTARIO = join(RAIZ, "data", "inventario.js")
const SALIDA = join(RAIZ, "data", "precios.js")

const SCRYFALL = "https://api.scryfall.com/cards/collection"
const TRM_URL = "https://www.datos.gov.co/resource/32sa-8pi3.json"
const CABECERAS = { "User-Agent": "ArcaneCodexCatalog/1.0", Accept: "application/json" }
const PAUSA_MS = 550 // Scryfall admite 2 consultas por segundo en /cards/collection
const ESPERA_429_MS = 31000 // tras un HTTP 429, Scryfall bloquea durante 30 segundos
const LOTE = 75 // máximo de cartas por consulta en /cards/collection

const args = new Set(process.argv.slice(2))
const env = process.env
const FORZAR = args.has("--forzar") || /^(1|true|si|sí|yes)$/i.test((env.FORZAR || "").trim())
const REVISAR = args.has("--revisar")
const DIAS = numeroEnv("DIAS_ENTRE_PUBLICACIONES", 7)
const ALERTA_PCT = numeroEnv("ALERTA_PORCENTAJE", 25)
const ALERTA_USD = numeroEnv("ALERTA_USD", 3)

function numeroEnv(clave, defecto) {
  const t = (env[clave] || "").trim()
  const n = Number(t)
  return t !== "" && Number.isFinite(n) && n >= 0 ? n : defecto
}

const log = (...partes) => console.log(...partes)
const dormir = ms => new Promise(r => setTimeout(r, ms))
const usd = v => (v == null ? "—" : "US$" + v.toFixed(2))

/** Lee el objeto JSON de un archivo tipo `window.X = {...};`. */
function leerObjeto(ruta, nombre) {
  const t = readFileSync(ruta, "utf8")
  const i = t.indexOf("{", t.indexOf(nombre))
  const j = t.lastIndexOf("}")
  if (t.indexOf(nombre) < 0 || i < 0 || j < i) throw new Error(`${ruta} no tiene el formato esperado`)
  return JSON.parse(t.slice(i, j + 1))
}

/** Fecha de hoy en Colombia (UTC−5 todo el año), como AAAA-MM-DD. */
function fechaColombia(d = new Date()) {
  return new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10)
}

/* ------------------------------------------------------------- Scryfall */

let ultimaConsulta = 0

async function consultarScryfall(identificadores) {
  for (let intento = 1; intento <= 5; intento++) {
    const espera = ultimaConsulta + PAUSA_MS - Date.now()
    if (espera > 0) await dormir(espera)
    ultimaConsulta = Date.now()
    let r
    try {
      r = await fetch(SCRYFALL, {
        method: "POST",
        headers: { ...CABECERAS, "Content-Type": "application/json" },
        body: JSON.stringify({ identifiers: identificadores }),
        signal: AbortSignal.timeout(60000),
      })
    } catch (e) {
      log(`    reintento ${intento}/5 (${e.message})`)
      await dormir(3000 * intento)
      continue
    }
    if (r.ok) return r.json()
    if (r.status === 429) {
      const pide = Number(r.headers.get("retry-after")) || 0
      log(`    Scryfall pidió bajar el ritmo (HTTP 429); espero y reintento (${intento}/5)`)
      await dormir(Math.max(ESPERA_429_MS, pide * 1000))
      continue
    }
    if (r.status >= 500) {
      log(`    reintento ${intento}/5 (HTTP ${r.status})`)
      await dormir(3000 * intento)
      continue
    }
    const cuerpo = await r.text().catch(() => "")
    throw new Error(`Scryfall respondió HTTP ${r.status}: ${cuerpo.slice(0, 200)}`)
  }
  throw new Error("Scryfall no respondió después de 5 intentos")
}

/** Precios de cada impresión (por id) y de la impresión inglesa de las cartas en otro idioma. */
async function traerPrecios(ids, pares) {
  const porId = new Map()
  const ingles = new Map()
  const total = Math.ceil(ids.length / LOTE) + Math.ceil(pares.length / LOTE)
  let hechos = 0
  let fallidos = 0
  const lote = async (identificadores, guardar) => {
    hechos++
    try {
      const r = await consultarScryfall(identificadores)
      for (const c of r.data || []) guardar(c)
    } catch (e) {
      fallidos++
      log(`    ! lote ${hechos}/${total}: ${e.message}`)
    }
    if (hechos % 10 === 0 || hechos === total) log(`    lote ${hechos}/${total}`)
  }
  for (let k = 0; k < ids.length; k += LOTE) {
    await lote(ids.slice(k, k + LOTE).map(id => ({ id })), c => porId.set(c.id, c.prices || {}))
  }
  for (let k = 0; k < pares.length; k += LOTE) {
    await lote(
      pares.slice(k, k + LOTE).map(([set, collector_number]) => ({ set, collector_number })),
      c => { if (c.lang === "en") ingles.set(`${c.set}/${c.collector_number}`, c.prices || {}) },
    )
  }
  return { porId, ingles, total, fallidos }
}

const CAMPO = { n: "usd", f: "usd_foil", e: "usd_etched" }
const OTROS = { n: ["usd_foil", "usd_etched"], f: ["usd", "usd_etched"], e: ["usd_foil", "usd"] }

function valor(precios, campo) {
  const n = precios && precios[campo] != null ? Number(precios[campo]) : NaN
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Precio en USD de un producto: el de su impresión y acabado; si no hay, el del
 * mismo acabado en la impresión inglesa; después, el de otro acabado; y si nada
 * de eso existe, el precio anterior.
 */
function precioProducto(propio, ingles, acabado, anterior) {
  const campo = CAMPO[acabado] || "usd"
  let v = valor(propio, campo)
  if (v) return [v, "propio"]
  v = valor(ingles, campo)
  if (v) return [v, "ingles"]
  for (const otro of OTROS[acabado] || []) {
    v = valor(propio, otro) || valor(ingles, otro)
    if (v) return [v, "otroAcabado"]
  }
  if (anterior != null) return [anterior, "anterior"]
  return [null, "sinPrecio"]
}

/* ------------------------------------------------------------------ TRM */

async function traerTRM() {
  const hoy = fechaColombia()
  const consulta = new URLSearchParams({
    $where: `vigenciadesde <= '${hoy}T00:00:00.000'`,
    $order: "vigenciadesde DESC",
    $limit: "1",
  })
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await fetch(`${TRM_URL}?${consulta}`, { headers: CABECERAS, signal: AbortSignal.timeout(30000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const [fila] = await r.json()
      const v = Number(fila && fila.valor)
      if (!(v > 1000 && v < 20000)) throw new Error("la respuesta no trae una TRM válida")
      const tasa = {
        valor: v,
        desde: String(fila.vigenciadesde).slice(0, 10),
        hasta: String(fila.vigenciahasta || fila.vigenciadesde).slice(0, 10),
        fuente: "Superfinanciera",
      }
      if (tasa.hasta < hoy) log(`  ! La TRM más reciente es la del ${tasa.desde}; se usa esa.`)
      return tasa
    } catch (e) {
      log(`    TRM: intento ${intento}/3 falló (${e.message})`)
      if (intento < 3) await dormir(3000 * intento)
    }
  }
  return null
}

/* ----------------------------------------------------------------- main */

async function main() {
  if (!existsSync(INVENTARIO)) {
    log("No encontré data/inventario.js. Genera el inventario primero.")
    process.exit(1)
  }
  const D = leerObjeto(INVENTARIO, "AC_DATA")
  const P = D.productos
  const C = D.cartas

  let previo = null
  if (existsSync(SALIDA)) {
    try {
      previo = leerObjeto(SALIDA, "AC_PRECIOS")
    } catch (e) {
      log(`  ! No pude leer data/precios.js (${e.message}); se generará de nuevo.`)
    }
  }
  const alineado = !!(previo && previo.inventario === D.generado && Array.isArray(previo.u) && previo.u.length === P.length)
  const anteriores = P.map((p, i) => (alineado && previo.u[i] != null ? previo.u[i] : p.u ?? null))

  log(`Inventario del ${D.generado}: ${P.length} productos`)

  log("1) TRM del día (Superfinanciera, datos.gov.co)")
  let tasa = await traerTRM()
  if (tasa) log(`  TRM $${tasa.valor.toFixed(2)} (vigente del ${tasa.desde} al ${tasa.hasta})`)
  else if (previo && previo.tasa) {
    tasa = previo.tasa
    log(`  ! Sin respuesta; se conserva la TRM anterior ($${tasa.valor}, del ${tasa.desde}).`)
  } else log("  ! Sin respuesta y sin TRM anterior: la página usará tasaRespaldo de config.js.")

  log("2) Precios de Scryfall (mercado de TCGplayer, USD)")
  const ids = [...new Set(P.map(p => C[p.c].id))]
  const pares = [...new Map(
    P.map(p => C[p.c]).filter(c => (c.lang || "en") !== "en" && c.s && c.cn).map(c => [`${c.s}/${c.cn}`, [c.s, c.cn]]),
  ).values()]
  log(`  ${ids.length} impresiones + ${pares.length} impresiones inglesas de cartas en otro idioma`)
  const { porId, ingles, total, fallidos } = await traerPrecios(ids, pares)
  if (porId.size === 0) {
    log("  ! Scryfall no devolvió ninguna carta: no se escribe nada.")
    process.exit(1)
  }
  if (fallidos) log(`  ! ${fallidos} de ${total} lotes fallaron; esos productos conservan su precio anterior.`)

  const origen = { propio: 0, ingles: 0, otroAcabado: 0, anterior: 0, sinPrecio: 0 }
  const nuevos = P.map((p, i) => {
    const c = C[p.c]
    const [v, de] = precioProducto(porId.get(c.id), ingles.get(`${c.s}/${c.cn}`), p.f, anteriores[i])
    origen[de]++
    return v == null ? null : Math.round(v * 100) / 100
  })

  // cambios respecto a lo publicado
  const subidas = []
  let cambian = 0
  if (alineado) {
    P.forEach((p, i) => {
      const a = previo.u[i]
      const n = nuevos[i]
      if (n !== a) cambian++
      if (n == null) return
      const fuerte = a == null ? n >= ALERTA_USD : n >= a * (1 + ALERTA_PCT / 100) && n - a >= ALERTA_USD
      if (fuerte) subidas.push({ i, a, n })
    })
    subidas.sort((x, y) => y.n - (y.a || 0) - (x.n - (x.a || 0)))
  }

  const motivos = []
  const ahora = new Date()
  if (FORZAR) motivos.push("se pidió publicar")
  if (!previo) motivos.push("todavía no había precios publicados")
  else if (!alineado) motivos.push("el inventario cambió")
  else {
    const dias = (ahora - new Date(previo.fecha)) / 864e5
    if (!(dias < DIAS - 1 / 12)) motivos.push(`la última publicación es de hace ${dias.toFixed(1)} días`)
    if (subidas.length) motivos.push(`${subidas.length} ${subidas.length === 1 ? "carta subió" : "cartas subieron"} fuerte`)
  }
  const publicar = motivos.length > 0

  const resumen = [
    `TRM: ${tasa ? `$${tasa.valor.toFixed(2)} (vigente del ${tasa.desde} al ${tasa.hasta})` : "sin dato"}`,
    `Productos con precio: ${P.length - origen.sinPrecio} de ${P.length} ` +
      `(su impresión ${origen.propio} · impresión inglesa ${origen.ingles} · otro acabado ${origen.otroAcabado} · ` +
      `precio anterior ${origen.anterior} · sin precio ${origen.sinPrecio})`,
  ]
  if (alineado) resumen.push(`Cambian respecto a lo publicado: ${cambian} productos`)
  resumen.push(publicar
    ? `Decisión: publicar (${motivos.join("; ")})`
    : `Decisión: no publicar todavía (última publicación: ${previo.fecha}; se publica cada ${DIAS} días o antes si una carta sube ${ALERTA_PCT} % y US$${ALERTA_USD})`)
  const destacadas = subidas.slice(0, 10).map(({ i, a, n }) => {
    const c = C[P[i].c]
    const pct = a ? ` (+${Math.round((n / a - 1) * 100)} %)` : ""
    return `${c.n} (${String(c.s).toUpperCase()} ${c.cn}${P[i].f === "n" ? "" : P[i].f === "f" ? ", foil" : ", grabada"}): ${usd(a)} → ${usd(n)}${pct}`
  })

  log("")
  resumen.forEach(l => log("  " + l))
  if (destacadas.length) {
    log("  Subidas fuertes:")
    destacadas.forEach(l => log("    · " + l))
  }

  if (env.GITHUB_STEP_SUMMARY) {
    const md = ["### Precios de Codex Hobby Center", "", ...resumen.map(l => "- " + l)]
    if (destacadas.length) md.push("", "**Subidas fuertes**", "", ...destacadas.map(l => "- " + l))
    appendFileSync(env.GITHUB_STEP_SUMMARY, md.join("\n") + "\n")
  }

  if (!publicar || REVISAR) {
    if (REVISAR) log("\n--revisar: no se escribió nada.")
    return
  }

  const salida = {
    inventario: D.generado,
    fecha: ahora.toISOString().replace(/\.\d+Z$/, "Z"),
    tasa,
    u: nuevos,
  }
  const js = "/* Generado por scripts/actualizar_precios.mjs — no editar a mano. */\n" +
    "window.AC_PRECIOS = " + JSON.stringify(salida) + ";\n"
  writeFileSync(SALIDA + ".tmp", js, "utf8")
  renameSync(SALIDA + ".tmp", SALIDA)
  log(`\nListo: data/precios.js (${Math.round(js.length / 1024)} KB)`)
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
