// Codex Hobby Center — los datos de las cartas, que vienen de Scryfall.
//
// Las cartas quedan en la base con el mismo formato compacto de data/inventario.js (lo escribe
// scripts/construir_inventario.py; compactar() es la misma receta en JavaScript), así la tienda no
// distingue las que vinieron en la foto publicada de las que subió el staff.

import { insertarVarias, SUBIR_VERSION } from "./esquema.mjs"
import { esUuid, Fallo, linea, plano } from "./util.mjs"
import { leerCartas, leerPublicado, leerStock, trozos, usdDe } from "./catalogo.mjs"

const API = "https://api.scryfall.com"
const CABECERAS = { "User-Agent": "ArcaneCodexCatalog/1.0", Accept: "application/json" }
const FORMATOS = [
  "standard", "pioneer", "modern", "legacy", "vintage", "commander", "pauper", "brawl", "standardbrawl", "historic", "timeless",
  "alchemy", "explorer", "oathbreaker", "penny", "duel", "paupercommander", "predh", "premodern", "oldschool", "gladiator", "future",
]
const LEGAL = { legal: "l", not_legal: "n", banned: "b", restricted: "r" }
const RAREZA = { common: "c", uncommon: "u", rare: "r", mythic: "m", special: "s", bonus: "s" }
const IDIOMAS = new Set(["en", "es", "fr", "de", "it", "pt", "ja", "ko", "ru", "zhs", "zht", "he", "la", "grc", "ar", "sa", "ph"])
export const idiomaValido = (v) => IDIOMAS.has(v)

/* ------------------------------------------------------------ Scryfall */

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
let turno = Promise.resolve()
/** Scryfall admite 2 consultas por segundo en /cards/collection y /cards/search, y 10 en las demás. */
function esperarTurno(pausa) {
  const mio = turno
  turno = turno.then(() => dormir(pausa))
  return mio
}
async function pedirScryfall(ruta, cuerpo, { pausa = 110, intentos = 3 } = {}) {
  let motivo = ""
  for (let i = 1; i <= intentos; i++) {
    await esperarTurno(pausa)
    let r
    try {
      r = await fetch(API + ruta, {
        method: cuerpo ? "POST" : "GET",
        headers: cuerpo ? { ...CABECERAS, "Content-Type": "application/json" } : CABECERAS,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        signal: AbortSignal.timeout(20000),
      })
    } catch (e) {
      motivo = e.message
      await dormir(600 * i)
      continue
    }
    if (r.ok) return r.json()
    if (r.status === 404) return null
    motivo = "HTTP " + r.status
    if (r.status === 429) throw new Fallo(503, "scryfall", "Scryfall pidió bajar el ritmo. Espera medio minuto y vuelve a intentarlo.")
    if (r.status < 500) break
    await dormir(600 * i)
  }
  throw new Fallo(502, "scryfall", `Scryfall no respondió (${motivo}). Vuelve a intentarlo en un momento.`)
}

/* ------------------------------------------------------------ compactar */

function deCaras(c, clave, sep) {
  if (c[clave]) return c[clave]
  const v = (c.card_faces || []).map((f) => f[clave]).filter(Boolean)
  return v.length ? v.join(sep) : null
}
function sinRecordatorio(t) {
  return t ? t.replace(/\s*\([^()]*\)/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim() : t
}
const numero = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v))
const oraculoDe = (c) => c.oracle_id || ((c.card_faces || []).find((f) => f.oracle_id) || {}).oracle_id || null
const enOrden = (cs) => [...new Set(cs)].sort((a, b) => "WUBRG".indexOf(a) - "WUBRG".indexOf(b)).join("")

/** Un objeto de Scryfall reducido a lo que usa la página. */
export function compactar(c) {
  const caras = c.card_faces || [], una = (k) => c[k] || (caras[0] && caras[0][k]) || null
  const colores = c.colors || caras.flatMap((f) => f.colors || [])
  let img = c.image_uris ? 1 : 0
  if (caras.length > 1 && caras.slice(0, 2).every((f) => f.image_uris)) img = 2
  if (c.image_status === "missing" || c.image_status === "placeholder") img = 0
  const efectos = c.frame_effects || []
  const banderas = [
    c.full_art && "fa", c.textless && "tl", c.promo && "pr", c.reprint && "rp", c.reserved && "rl", c.game_changer && "gc",
    c.border_color === "borderless" && "bl", efectos.includes("showcase") && "sc", efectos.includes("extendedart") && "ea",
    efectos.includes("etched") && "et", c.oversized && "ov", c.story_spotlight && "ss", c.variation && "va",
  ].filter(Boolean)
  const leg = c.legalities || {}, esp = c.lang === "es"
  const r = {
    id: c.id, o: oraculoDe(c), n: c.name, pn: c.lang !== "en" ? deCaras(c, "printed_name", " // ") : null,
    m: deCaras(c, "mana_cost", " // "), v: c.cmc ?? (caras[0] ? caras[0].cmc : 0) ?? 0, t: deCaras(c, "type_line", " // "), x: deCaras(c, "oracle_text", "\n//\n"),
    c: enOrden(colores), ci: enOrden(c.color_identity || []), p: una("power"), to: una("toughness"), l: una("loyalty"), d: una("defense"),
    k: c.keywords, r: RAREZA[c.rarity] || "c", s: c.set, cn: c.collector_number, y: c.released_at,
    lg: FORMATOS.map((f) => LEGAL[leg[f] || "not_legal"] || "n").join(""), a: una("artist"), f: banderas, fr: c.frame, b: c.border_color,
    lay: c.layout, pm: (c.produced_mana || []).join(""), er: c.edhrec_rank, img, lang: c.lang || "en", fin: c.finishes,
  }
  if (esp) {
    r.te = deCaras(c, "printed_type_line", " // ")
    r.xe = sinRecordatorio(deCaras(c, "printed_text", "\n//\n"))
    r.es = r.pn ? [r.pn] : []
  }
  return limpiar(r)
}
function limpiar(r) {
  for (const k of Object.keys(r)) if (r[k] == null || r[k] === "" || (Array.isArray(r[k]) && !r[k].length)) delete r[k]
  return r
}
/** Suma los nombres y textos en español que se conocen de la misma carta en otras impresiones. */
function conEspanol(carta, es) {
  if (!es) return carta
  const nombres = [...new Set([...(carta.lang === "es" && carta.pn ? [carta.pn] : []), ...(es.es || [])])]
  return limpiar({ ...carta, es: nombres, te: (carta.lang === "es" && carta.te) || es.te, xe: (carta.lang === "es" && carta.xe) || es.xe })
}

const preciosDe = (c) => {
  const p = c.prices || {}
  return { usd: numero(p.usd), usd_foil: numero(p.usd_foil), usd_grabada: numero(p.usd_etched) }
}
const PRECIO_DE = { nonfoil: "usd", foil: "usd_foil", etched: "usd_grabada" }
/**
 * Scryfall casi nunca les pone precio a las impresiones en otros idiomas: lo que les falte se toma de la
 * inglesa, igual que en scripts/actualizar_precios.mjs. entradas: [{ carta, precios }]; se completan ahí mismo.
 */
async function completarPrecios(entradas, conocidas = new Map()) {
  const lugar = (k) => `${k.s}/${k.cn}`, incompletas = entradas.filter(({ carta, precios }) => (carta.lang || "en") !== "en" && (carta.fin || ["nonfoil"]).some((f) => !precios[PRECIO_DE[f]]))
  const faltan = new Map(incompletas.filter((e) => !conocidas.has(lugar(e.carta))).map((e) => [lugar(e.carta), { set: e.carta.s, collector_number: e.carta.cn }]))
  for (const g of trozos([...faltan.values()], 75)) {
    const r = await pedirScryfall("/cards/collection", { identifiers: g }, { pausa: 550 })
    for (const s of (r && r.data) || []) if (s.lang === "en") conocidas.set(`${s.set}/${s.collector_number}`, preciosDe(s))
  }
  for (const { carta, precios } of incompletas) {
    const ingles = conocidas.get(lugar(carta)) || {}
    for (const k of Object.values(PRECIO_DE)) precios[k] ||= ingles[k] || null
  }
}

/* ------------------------------------------------------------ guardar */

const COLUMNAS = ["id", "oraculo", "datos", "usd", "usd_foil", "usd_grabada", "precios", "espanol"]
/** Guarda cartas nuevas y pone al día el precio de las que ya estaban (sus textos no se tocan). */
async function guardarCartas(bd, entradas) {
  if (!entradas.length) return
  const ahora = new Date().toISOString()
  const oraculos = [...new Set(entradas.map((e) => e.carta.o).filter(Boolean))]
  // si otra impresión de la misma carta ya tiene sus textos en español, se aprovechan
  const conocidas = new Map()
  const partes = await bd.varias(trozos(oraculos, 150).map((g) => ({ sql: `SELECT oraculo, datos FROM cartas WHERE espanol <> '' AND oraculo IN (${g.map(() => "?").join(", ")})`, args: g })))
  for (const f of partes.flat()) {
    const d = JSON.parse(f.datos)
    if (!conocidas.has(f.oraculo) || (d.es && !conocidas.get(f.oraculo).es)) conocidas.set(f.oraculo, { es: d.es, te: d.te, xe: d.xe })
  }
  const filas = entradas.map(({ carta, precios }) => {
    const es = conocidas.get(carta.o)
    return [carta.id, carta.o || null, JSON.stringify(conEspanol(carta, es)), precios.usd, precios.usd_foil, precios.usd_grabada, ahora, es ? ahora.slice(0, 10) : ""]
  })
  for (const g of trozos(filas, 200)) {
    await bd.escribir(insertarVarias("cartas", COLUMNAS, g, `ON CONFLICT (id) DO UPDATE SET usd = excluded.usd, usd_foil = excluded.usd_foil, usd_grabada = excluded.usd_grabada, precios = excluded.precios`, 40))
  }
  await guardarEdiciones(bd, entradas.map((e) => e.carta.s))
}
async function guardarEdiciones(bd, codigos) {
  const unicos = [...new Set(codigos)], publicadas = leerPublicado().sets
  const conocidas = new Set((await bd.todas("SELECT codigo FROM ediciones")).map((f) => f.codigo))
  for (const codigo of unicos.filter((c) => !publicadas[c] && !conocidas.has(c))) {
    const s = await pedirScryfall("/sets/" + encodeURIComponent(codigo))
    if (!s) continue
    const datos = { n: s.name, y: s.released_at, t: s.set_type, i: (s.icon_svg_uri || "").split("?")[0], p: s.parent_set_code || null }
    await bd.escribir([{ sql: "INSERT INTO ediciones (codigo, datos) VALUES (?, ?) ON CONFLICT (codigo) DO NOTHING", args: [codigo, JSON.stringify(datos)] }, SUBIR_VERSION])
  }
}

/* --------------------------------------------------------- identificar */

const DIA = 86400e3
/**
 * Reconoce hasta 75 cartas (lo que Scryfall acepta por consulta). Cada una llega con su ID de Scryfall,
 * con edición y número, o solo con el nombre. Las que son nuevas quedan guardadas en la base; las
 * existencias no se tocan hasta que se confirma la carga.
 */
export async function identificar(c) {
  const pedidas = Array.isArray(c.cuerpo.cartas) ? c.cuerpo.cartas.slice(0, 75) : []
  if (!pedidas.length) throw new Fallo(400, "vacio", "No llegó ninguna carta.")
  const lista = pedidas.map((p) => {
    const id = linea(p.id, 40).toLowerCase(), s = linea(p.s, 8).toLowerCase(), cn = linea(p.cn, 12), n = linea(p.n, 160), lg = linea(p.lg, 5).toLowerCase()
    const por = esUuid(id) ? { id } : /^[a-z0-9]{2,6}$/.test(s) && /^[\w★†.\-+]+$/u.test(cn) ? { set: s, collector_number: cn } : n ? (/^[a-z0-9]{2,6}$/.test(s) ? { name: n, set: s } : { name: n }) : null
    return { por, lg: IDIOMAS.has(lg) ? lg : "", id: null }
  })

  // 1. las que ya están en la base con el precio de hoy no se vuelven a preguntar
  const guardadas = await leerCartas(c.bd, lista.filter((x) => x.por && x.por.id).map((x) => x.por.id))
  const fresca = (f) => f && f.precios && Date.now() - Date.parse(f.precios) < DIA && ((f.datos.lang || "en") === "en" || usdDe(f, "n"))
  const porPreguntar = [], vistas = new Set()
  for (const x of lista) {
    if (!x.por) continue
    if (x.por.id && fresca(guardadas.get(x.por.id))) x.id = x.por.id
    else {
      const k = JSON.stringify(x.por)
      if (!vistas.has(k)) {
        vistas.add(k)
        porPreguntar.push(x.por)
      }
    }
  }

  // 2. las demás, a Scryfall
  const nuevas = new Map()
  if (porPreguntar.length) {
    const r = await pedirScryfall("/cards/collection", { identifiers: porPreguntar }, { pausa: 550 })
    for (const s of (r && r.data) || []) nuevas.set(s.id, { carta: compactar(s), precios: preciosDe(s) })
    const sueltas = [...nuevas.values()].map((e) => e.carta)
    const nombreIgual = (a, b) => plano(a) === plano(b) || plano(a.split(" // ")[0]) === plano(b)
    for (const x of lista) {
      if (x.id || !x.por) continue
      const { id, set, collector_number: cn, name } = x.por
      const hallada = id ? (nuevas.has(id) ? { id } : null) : cn ? sueltas.find((k) => k.s === set && k.cn.toLowerCase() === cn.toLowerCase()) : sueltas.find((k) => nombreIgual(k.n, name) && (!set || k.s === set))
      if (hallada) x.id = hallada.id
    }
  }

  // 3. si la carta física está en otro idioma, se busca esa impresión; si Scryfall no la tiene, queda la inglesa
  const de = (id) => (nuevas.get(id) || {}).carta || (guardadas.get(id) || {}).datos
  for (const x of lista) {
    const k = x.id && de(x.id)
    if (!k || !x.lg || x.lg === "en" || x.lg === k.lang) continue
    const clave = `${k.s}/${k.cn}/${x.lg}`
    let otra = [...nuevas.values()].find((e) => `${e.carta.s}/${e.carta.cn}/${e.carta.lang}` === clave)
    if (!otra) {
      const s = await pedirScryfall(`/cards/${encodeURIComponent(k.s)}/${encodeURIComponent(k.cn)}/${x.lg}`)
      if (s) nuevas.set(s.id, (otra = { carta: compactar(s), precios: preciosDe(s) }))
    }
    if (otra) x.id = otra.carta.id
  }

  // 4. los precios que les falten a las que no están en inglés
  const inglesas = new Map()
  for (const f of guardadas.values()) if (fresca(f) && (f.datos.lang || "en") === "en") inglesas.set(`${f.datos.s}/${f.datos.cn}`, f)
  for (const { carta, precios } of nuevas.values()) if ((carta.lang || "en") === "en") inglesas.set(`${carta.s}/${carta.cn}`, precios)
  await completarPrecios([...nuevas.values()], inglesas)
  await guardarCartas(c.bd, [...nuevas.values()])
  return { cartas: await describir(c.bd, lista.map((x) => x.id)), tasa: leerPublicado().tasa.valor }
}

/** Lo que el panel necesita mostrar de cada carta: datos, precio de mercado por acabado y cuántas hay ya. */
async function describir(bd, ids) {
  const filas = await leerCartas(bd, ids.filter(Boolean)), stock = await leerStock(bd), { sets } = stock
  const hay = new Map()
  for (const x of stock.lista) if (filas.has(x.id) && x.q > 0) hay.set(x.id, [...(hay.get(x.id) || []), { f: x.f, cd: x.cd, lg: x.lg, q: x.q }])
  const base = leerPublicado()
  return ids.map((id) => {
    const f = id && filas.get(id)
    if (!f) return null
    const k = f.datos
    const usd = (a) => {
      const p = base.productos.get(`${id}|${a}|NM|${k.lang}`)
      return usdDe(f, a) ?? (p ? p.u : null)
    }
    return {
      id, o: k.o, n: k.n, es: (k.es || [])[0] || "", s: k.s, sn: (sets[k.s] || {}).n || k.s.toUpperCase(), cn: k.cn, r: k.r, lang: k.lang, img: k.img || 0, fin: k.fin || [], t: k.t || "",
      usd: { n: usd("n"), f: usd("f"), e: usd("e") }, hay: hay.get(id) || [], faltaEspanol: !f.espanol,
    }
  })
}

/* -------------------------------------------------------------- español */

/** Busca los nombres y textos en español de hasta 18 cartas (más no caben en una consulta de Scryfall). */
export async function buscarEspanol(bd, oraculos) {
  const lote = [...new Set(oraculos.filter(esUuid))].slice(0, 18)
  if (!lote.length) return { listas: 0 }
  const halladas = new Map(lote.map((o) => [o, { es: [], te: null, xe: null }]))
  const q = "lang:es (" + lote.map((o) => "oracleid:" + o).join(" or ") + ")"
  let ruta = "/cards/search?" + new URLSearchParams({ q, unique: "prints", order: "released", dir: "desc", include_extras: "true", include_variations: "true" })
  for (let pagina = 0; ruta && pagina < 12; pagina++) {
    const r = await pedirScryfall(ruta, null, { pausa: 550 })
    for (const s of (r && r.data) || []) {
      const a = halladas.get(oraculoDe(s))
      if (!a) continue
      const caras = (s.card_faces || []).map((f) => f.printed_name).filter(Boolean)
      for (const n of [s.printed_name, caras.length > 1 && caras.join(" // "), ...caras]) if (n && !a.es.includes(n)) a.es.push(n)
      a.te ||= deCaras(s, "printed_type_line", " // ")
      a.xe ||= sinRecordatorio(deCaras(s, "printed_text", "\n//\n"))
    }
    ruta = r && r.has_more && r.next_page ? r.next_page.replace(API, "") : null
  }
  const filas = await bd.todas(`SELECT id, oraculo, datos FROM cartas WHERE oraculo IN (${lote.map(() => "?").join(", ")})`, lote)
  const hoy = new Date().toISOString().slice(0, 10)
  if (filas.length) {
    await bd.escribir([
      ...filas.map((f) => ({ sql: "UPDATE cartas SET datos = ?, espanol = ? WHERE id = ?", args: [JSON.stringify(conEspanol(JSON.parse(f.datos), halladas.get(f.oraculo))), hoy, f.id] })),
      SUBIR_VERSION,
    ])
  }
  return { listas: lote.length, conNombre: [...halladas.values()].filter((a) => a.es.length).length }
}
export async function espanol(c) {
  const o = Array.isArray(c.cuerpo.oraculos) ? c.cuerpo.oraculos : []
  if (o.length > 18) throw new Fallo(400, "muchas", "Máximo 18 cartas por consulta.")
  return buscarEspanol(c.bd, o.map(String))
}

/* ------------------------------------------------- precios del mercado */

/**
 * Pone al día el precio de las cartas que subió el staff (las de la foto publicada se actualizan con
 * scripts/actualizar_precios.mjs). Empieza por las que llevan más tiempo sin revisarse.
 */
export async function refrescarPrecios(bd, { maximo = 750, horas = 20 } = {}) {
  const stock = await leerStock(bd)
  const ids = [...new Set(stock.lista.filter((x) => !x.publicada && x.q > 0).map((x) => x.id))]
  const filas = await leerCartas(bd, ids), limite = Date.now() - horas * 3600e3
  const viejas = [...filas.values()].filter((f) => !(Date.parse(f.precios) > limite)).sort((a, b) => a.precios.localeCompare(b.precios)).slice(0, maximo)
  let revisadas = 0
  for (const g of trozos(viejas, 75)) {
    const r = await pedirScryfall("/cards/collection", { identifiers: g.map((f) => ({ id: f.id })) }, { pausa: 550 })
    const ahora = new Date().toISOString(), halladas = ((r && r.data) || []).map((s) => ({ carta: filas.get(s.id).datos, precios: preciosDe(s), antes: filas.get(s.id) }))
    await completarPrecios(halladas)
    // si el precio desaparece de un día para otro se conserva el último conocido
    const cambios = halladas.map(({ precios: p, antes }) => ({
      sql: "UPDATE cartas SET usd = ?, usd_foil = ?, usd_grabada = ?, precios = ? WHERE id = ?",
      args: [p.usd ?? antes.usd, p.usd_foil ?? antes.usd_foil, p.usd_grabada ?? antes.usd_grabada, ahora, antes.id],
    }))
    if (cambios.length) await bd.escribir([...cambios, SUBIR_VERSION])
    revisadas += cambios.length
  }
  return { revisadas, pendientes: Math.max(0, ids.length - viejas.length - [...filas.values()].filter((f) => Date.parse(f.precios) > limite).length) }
}
