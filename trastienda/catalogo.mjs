// Codex Hobby Center — el catálogo del lado del servidor.
//
// Hay dos fuentes y una manda:
//   · la foto que viaja con cada publicación de la página (data/, la escribe scripts/catalogo.mjs);
//   · la base de datos, que es la verdad: ahí están las existencias de este momento y las cartas que el
//     staff subió después de esa foto.
// La tienda abre con la foto y le pide al servidor solo las diferencias (cambiosPublicos).

import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import "./navegador.mjs"
import "../assets/js/config.js"
import "../assets/js/precio.js"
import { ajuste, guardarAjuste, insertarVarias, SUBIR_VERSION } from "./esquema.mjs"

export const CFG = globalThis.AC_CONFIG
const PRECIO = globalThis.AC_PRECIO

export const ACABADOS = { n: "Normal", f: "Foil", e: "Foil grabado" }
export const ESTADOS_CARTA = ["NM", "LP", "MP", "HP", "DMG"]

/** "<id de Scryfall>|<acabado>|<estado>|<idioma>" → sus partes, o null si no tiene esa forma. */
export function partirClave(clave) {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\|([nfe])\|(NM|LP|MP|HP|DMG)\|([a-z]{2,3})$/.exec(String(clave))
  return m && { id: m[1], f: m[2], cd: m[3], lg: m[4] }
}

export function trozos(lista, n) {
  const r = []
  for (let i = 0; i < lista.length; i += n) r.push(lista.slice(i, i + n))
  return r
}

/** Hoy en Colombia (UTC−5 todo el año), como AAAA-MM-DD. */
export function hoyColombia(d = new Date()) {
  return new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10)
}

/* ---------------------------------------------------- la foto publicada */

function carpetaConDatos() {
  const candidatas = []
  try {
    let d = dirname(fileURLToPath(import.meta.url))
    for (let i = 0; i < 5; i++) {
      candidatas.push(d)
      d = dirname(d)
    }
  } catch {}
  candidatas.push(process.cwd())
  return candidatas.find((c) => existsSync(join(c, "data", "inventario.js")))
}

function leerObjeto(ruta, nombre) {
  const t = readFileSync(ruta, "utf8")
  const i = t.indexOf("{", t.indexOf(nombre)), j = t.lastIndexOf("}")
  if (t.indexOf(nombre) < 0 || i < 0 || j < i) throw new Error(`${ruta} no tiene el formato esperado`)
  return JSON.parse(t.slice(i, j + 1))
}

// Para que la tienda abra rápido, la foto viaja en partes. Aquí cada carta recupera sus textos de reglas y el
// identificador que comparte con sus otras impresiones.
function juntar(D, rutaTextos, rutaOraculos) {
  const T = leerObjeto(rutaTextos, "AC_TEXTOS"), O = JSON.parse(readFileSync(rutaOraculos, "utf8"))
  if (T.inventario !== D.generado || O.inventario !== D.generado) throw new Error("Los archivos de data/ son de catálogos distintos: ejecuta «npm run catalogo» y publícalos juntos")
  D.cartas.forEach((c, i) => {
    if (O.o[i]) c.o = O.o[i]
    if (T.x[i]) c.x = T.x[i]
    if (T.xe[i]) c.xe = T.xe[i]
  })
}

let foto = null
/** La foto publicada, lista para consultar. Se vuelve a leer solo si cambió algún archivo. */
export function leerPublicado() {
  const carpeta = carpetaConDatos()
  if (!carpeta) throw new Error("Falta data/inventario.js")
  const rutas = ["inventario.js", "precios.js", "textos.js", "servidor/oraculos.json"].map((f) => join(carpeta, "data", f))
  const huella = rutas.map((f) => {
    try {
      const s = statSync(f)
      return `${s.size}:${Math.floor(s.mtimeMs)}`
    } catch {
      return "-"
    }
  }).join("|")
  if (foto && foto.huella === huella) return foto

  const D = leerObjeto(rutas[0], "AC_DATA")
  if (D.textos) juntar(D, rutas[2], rutas[3])
  const PR = existsSync(rutas[1]) ? leerObjeto(rutas[1], "AC_PRECIOS") : null
  const fechaPrecios = PRECIO.unir(D, PR)
  const cartas = new Map(D.cartas.map((c) => [c.id, c]))
  const productos = new Map()
  D.productos.forEach((p) => {
    const id = D.cartas[p.c].id, clave = `${id}|${p.f}|${p.cd}|${p.lg}`
    productos.set(clave, { clave, id, f: p.f, cd: p.cd, lg: p.lg, q: p.q, ad: p.ad || null, u: p.u ?? null })
  })
  return (foto = { huella, generado: D.generado, formatos: D.formatos, sets: D.sets, cartas, productos, cargados: D.cargados || [], tasa: PRECIO.tasa(CFG, PR), fechaPrecios })
}

/* --------------------------------------------------------- las cartas */

const USD = { n: ["usd", "usd_foil", "usd_grabada"], f: ["usd_foil", "usd", "usd_grabada"], e: ["usd_grabada", "usd_foil", "usd"] }
/** El precio en dólares de una fila de `cartas` para un acabado: el suyo o, si no tiene, el de otro. */
export function usdDe(fila, acabado) {
  for (const k of USD[acabado]) if (fila && fila[k] > 0) return fila[k]
  return null
}

export function precioFinal(u, f, cd, rareza, pf) {
  return PRECIO.calcular(CFG, leerPublicado().tasa.valor, { u, f, cd, r: rareza, pf })
}

/** Filas de la tabla `cartas` por id: { datos (objeto), usd, usd_foil, usd_grabada, precios, espanol }. */
export async function leerCartas(bd, ids) {
  const mapa = new Map()
  const unicos = [...new Set(ids)]
  for (const viaje of trozos(trozos(unicos, 150), 8)) {
    const partes = await bd.varias(viaje.map((g) => ({
      sql: `SELECT id, datos, usd, usd_foil, usd_grabada, precios, espanol FROM cartas WHERE id IN (${g.map(() => "?").join(", ")})`,
      args: g,
    })))
    for (const f of partes.flat()) mapa.set(f.id, { ...f, datos: JSON.parse(f.datos) })
  }
  return mapa
}

/* ----------------------------------------------------- las existencias */

let stock = null
/** Todo lo que hay en la base, con su carta, su precio y las ediciones. Se guarda en memoria hasta que algo cambie. */
export async function leerStock(bd) {
  const base = leerPublicado()
  const version = await ajuste(bd, "version")
  if (stock && stock.bd === bd && stock.version === version && stock.huella === base.huella) return stock
  const [filas, ediciones] = await bd.varias([
    { sql: "SELECT clave, carta, acabado, estado, idioma, cantidad, precio_fijo, agregado FROM productos" },
    { sql: "SELECT codigo, datos FROM ediciones" },
  ])
  const sets = { ...base.sets }
  for (const f of ediciones) if (!sets[f.codigo]) sets[f.codigo] = JSON.parse(f.datos)
  const propias = await leerCartas(bd, filas.filter((f) => !base.productos.has(f.clave)).map((f) => f.carta))
  const lista = [], porClave = new Map()
  for (const f of filas) {
    const p = base.productos.get(f.clave), fila = propias.get(f.carta)
    const carta = base.cartas.get(f.carta) || (fila && fila.datos)
    if (!carta) continue
    const u = p ? p.u : usdDe(fila, f.acabado)
    const x = {
      clave: f.clave, id: f.carta, carta, f: f.acabado, cd: f.estado, lg: f.idioma, q: f.cantidad, ad: f.agregado, pf: f.precio_fijo || null, u,
      publicada: !!p, precio: precioFinal(u, f.acabado, f.estado, carta.r, f.precio_fijo),
    }
    lista.push(x)
    porClave.set(x.clave, x)
  }
  return (stock = { bd, version, huella: base.huella, lista, porClave, sets, publico: null })
}

/**
 * Lo que cambió desde la foto publicada, en el formato que entiende assets/js/conexion.js:
 * q: copias de ahora · p: precios puestos a mano · cartas, productos y sets: lo que la foto no trae.
 */
export async function cambiosPublicos(bd) {
  const s = await leerStock(bd)
  if (s.publico) return s.publico
  const base = leerPublicado(), todas = s.sets
  const q = {}, p = {}, cartas = [], productos = [], sets = {}, vistas = new Set()
  for (const x of s.lista) {
    const b = base.productos.get(x.clave)
    if (b) {
      if (x.q !== b.q) q[x.clave] = x.q
      if (x.pf) p[x.clave] = x.pf
      continue
    }
    if (x.q <= 0) continue
    if (!base.cartas.has(x.id) && !vistas.has(x.id)) {
      vistas.add(x.id)
      const { o, uri, ...carta } = x.carta // la página no los usa
      cartas.push(carta)
      if (!base.sets[x.carta.s] && todas[x.carta.s]) sets[x.carta.s] = todas[x.carta.s]
    }
    productos.push({ i: x.id, f: x.f, q: x.q, cd: x.cd, lg: x.lg, u: x.u, ...(x.ad ? { ad: x.ad } : {}), ...(x.pf ? { pf: x.pf } : {}) })
  }
  return (s.publico = { activa: true, version: s.version, base: base.generado, q, p, cartas, productos, sets })
}

/**
 * Pasa a la base lo que trae la foto publicada y la base todavía no tiene. Nunca toca las existencias
 * de lo que ya está: esas las manda la base. Se puede llamar siempre: si no hay nada nuevo, no hace nada.
 */
const cargas = new WeakMap()
export function cargarPublicado(bd, quien = null) {
  const { generado } = leerPublicado(), previa = cargas.get(bd)
  // varias pestañas del panel pueden pedirlo a la vez: se hace una sola vez
  if (previa && previa.generado === generado) return previa.carga
  const carga = cargar(bd, quien)
  cargas.set(bd, { generado, carga })
  carga.catch(() => cargas.delete(bd))
  return carga
}
async function cargar(bd, quien) {
  const base = leerPublicado()
  if ((await ajuste(bd, "base")) === base.generado) return { filas: 0, copias: 0 }
  const [tiene, conoce, sets] = await bd.varias([
    { sql: "SELECT clave FROM productos" },
    { sql: "SELECT id FROM cartas" },
    { sql: "SELECT codigo FROM ediciones" },
  ])
  const ahora = new Date().toISOString()
  const ids = new Set(conoce.map((f) => f.id)), claves = new Set(tiene.map((f) => f.clave)), codigos = new Set(sets.map((f) => f.codigo))
  const cartas = [...base.cartas.values()].filter((c) => !ids.has(c.id))
  for (const g of trozos(cartas, 300)) {
    await bd.escribir(insertarVarias("cartas", ["id", "oraculo", "datos", "espanol"], g.map((c) => [c.id, c.o || null, JSON.stringify(c), base.generado.slice(0, 10)]), "ON CONFLICT (id) DO NOTHING", 50))
  }
  const ed = Object.entries(base.sets).filter(([k]) => !codigos.has(k))
  if (ed.length) await bd.escribir(insertarVarias("ediciones", ["codigo", "datos"], ed.map(([k, v]) => [k, JSON.stringify(v)]), "ON CONFLICT (codigo) DO NOTHING"))
  const nuevos = [...base.productos.values()].filter((p) => !claves.has(p.clave))
  for (const g of trozos(nuevos, 900)) {
    await bd.escribir(insertarVarias(
      "productos", ["clave", "carta", "acabado", "estado", "idioma", "cantidad", "agregado", "actualizado"],
      g.map((p) => [p.clave, p.id, p.f, p.cd, p.lg, p.q, p.ad, ahora]), "ON CONFLICT (clave) DO NOTHING",
    ))
  }
  const copias = nuevos.reduce((n, p) => n + p.q, 0)
  await bd.escribir([
    ...(nuevos.length ? [{
      sql: "INSERT INTO lotes (id, origen, nombre, filas, copias, usuario, fecha) VALUES (?, 'inicial', ?, ?, ?, ?, ?)",
      args: [crypto.randomUUID(), "Catálogo publicado", nuevos.length, copias, quien, ahora],
    }] : []),
    guardarAjuste("base", base.generado),
    SUBIR_VERSION,
  ])
  return { filas: nuevos.length, copias }
}
