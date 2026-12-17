// Codex Hobby Center — lo que el panel le pregunta directamente a Scryfall, sin pasar por el servidor:
// las ediciones que existen, sugerencias de nombres y las versiones de una carta.

const API = "https://api.scryfall.com"
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Scryfall admite 2 búsquedas por segundo y 10 de lo demás: cada consulta espera su turno
let libre = 0
async function turno(ms, senal) {
  for (;;) {
    senal?.throwIfAborted()
    const espera = libre - Date.now()
    if (espera <= 0) break
    await dormir(espera)
  }
  libre = Date.now() + ms
}

/** Una consulta a Scryfall. Devuelve null si no hay resultados. */
export async function scryfall(ruta, senal) {
  await turno(ruta.startsWith("/cards/search") ? 520 : 110, senal)
  let r
  try {
    r = await fetch(API + ruta, { headers: { Accept: "application/json" }, signal: senal })
  } catch (e) {
    if (e.name === "AbortError") throw e
    throw new Error("No pudimos conectar con Scryfall. Revisa tu internet e intenta de nuevo.")
  }
  if (r.status === 404) return null
  if (!r.ok) throw new Error(r.status === 429 ? "Scryfall pidió bajar el ritmo. Espera medio minuto y vuelve a intentarlo." : "Scryfall no respondió. Intenta de nuevo en un momento.")
  return r.json()
}
export const cancelada = (e) => e.name === "AbortError"
const busqueda = (q, op) => "/cards/search?" + new URLSearchParams({ q, ...op })

/* ----------------------------------------------------------- ediciones */

let pedido = null
/** Las ediciones en papel: { codigo: { n: nombre, y: fecha, t: tipo, i: ícono, p: edición madre, c: cuántas cartas } }. Se piden una vez al día. */
export function ediciones() {
  return (pedido ||= traerEdiciones().catch((e) => {
    pedido = null
    throw e
  }))
}
async function traerEdiciones() {
  const hoy = new Date().toISOString().slice(0, 10)
  let guardadas = null
  try { guardadas = JSON.parse(localStorage.getItem("st-ediciones")) } catch {}
  if (guardadas && guardadas.dia === hoy) return guardadas.sets
  try {
    const { data } = await scryfall("/sets"), sets = {}
    for (const s of data) if (!s.digital) sets[s.code] = { n: s.name, y: s.released_at || "", t: s.set_type, i: (s.icon_svg_uri || "").split("?")[0], p: s.parent_set_code || "", c: s.card_count }
    try { localStorage.setItem("st-ediciones", JSON.stringify({ dia: hoy, sets })) } catch {}
    return sets
  } catch (e) {
    if (guardadas) return guardadas.sets // las de ayer sirven
    throw e
  }
}

/* ------------------------------------------------------------- nombres */

export const llano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
const deFrente = (n) => String(n || "").split(" // ")[0]
/** ¿Es la misma carta? Vale el nombre completo, el de la cara de adelante y el nombre en español. */
export const mismoNombre = (escrito, c) => [c.n, deFrente(c.n), c.es, deFrente(c.es)].some((n) => n && llano(n) === llano(escrito)) || llano(deFrente(escrito)) === llano(deFrente(c.n))

/**
 * Nombres de cartas que se parecen a lo escrito, en inglés o en español. Llama a alLlegar(lista) apenas
 * tiene los del inglés, que son más rápidos, y otra vez cuando llegan los del español.
 */
export async function sugerir(q, senal, alLlegar) {
  const hallados = new Map(), buscado = llano(q)
  const entregar = () => {
    const puntos = (t) => (llano(t).startsWith(buscado) ? 0 : (" " + llano(t)).includes(" " + buscado) ? 1 : 2)
    const nota = (x) => Math.min(puntos(x.n), x.es ? puntos(x.es) : 3)
    alLlegar([...hallados.values()].sort((a, b) => nota(a) - nota(b) || a.n.length - b.n.length).slice(0, 12))
  }
  const palabras = q.replace(/[^\p{L}\p{N}' -]/gu, " ").split(/\s+/).filter(Boolean).map((p) => `"${p}"`).join(" ")
  const trabajos = [
    scryfall("/cards/autocomplete?" + new URLSearchParams({ q }), senal).then((r) => {
      for (const n of (r && r.data) || []) if (!hallados.has(n)) hallados.set(n, { n })
    }),
    palabras && scryfall(busqueda("lang:es " + palabras, { unique: "cards" }), senal).then((r) => {
      for (const c of (r && r.data) || []) hallados.set(c.name, { n: c.name, es: c.printed_name || (c.card_faces || []).map((f) => f.printed_name).filter(Boolean).join(" // ") })
    }),
  ]
  const r = await Promise.allSettled(trabajos.map((t) => Promise.resolve(t).then(entregar)))
  const malo = r.filter((x) => x.status === "rejected")
  if (malo.length === r.length) throw malo[0].reason
}

/** Marco y borde en un número, igual que clase() en scripts/huellas.py. */
export function claseDe(c) {
  const efectos = c.frame_effects || [], marco = ["1993", "1997", "2003", "2015", "future"].indexOf(c.frame), borde = ["black", "white", "borderless", "silver", "gold", "yellow"].indexOf(c.border_color)
  return (marco < 0 ? 5 : marco) * 18 + Math.max(0, borde) * 3 + (efectos.includes("extendedart") ? 1 : c.full_art || efectos.includes("showcase") ? 2 : 0)
}
const enLista = (c) => ({ id: c.id, n: c.name, s: c.set, sn: c.set_name, cn: c.collector_number, y: c.released_at || "", fin: c.finishes || [], clase: claseDe(c), rara: c.promo || c.set === "plst" || /promo|memorabilia/.test(c.set_type) ? 1 : 0, img: c.image_uris || (c.card_faces || []).some((f) => f.image_uris) ? 1 : 0 })

const dibujos = new Map()
/** Todas las impresiones en papel que llevan el mismo dibujo, de la más nueva a la más vieja. */
export function mismoDibujo(dibujo) {
  if (!dibujos.has(dibujo)) dibujos.set(dibujo, scryfall(busqueda(`illustrationid:${dibujo} game:paper`, { unique: "prints", order: "released", dir: "desc", include_variations: "true", include_extras: "true" })).then((r) => (r ? r.data.map(enLista) : []), (e) => {
    dibujos.delete(dibujo)
    throw e
  }))
  return dibujos.get(dibujo)
}

/** Las impresiones en papel de una carta, de la más nueva a la más vieja. */
export async function versiones({ n, o }, { edicion = "", senal } = {}) {
  let ruta = busqueda(`${o ? "oracleid:" + o : `!"${deFrente(n).replace(/"/g, "")}"`} game:paper${edicion ? " set:" + edicion : ""}`, { unique: "prints", order: "released", dir: "desc", include_variations: "true", include_extras: "true" })
  const lista = []
  let total = 0
  for (let p = 0; ruta && p < 2; p++) {
    const r = await scryfall(ruta, senal)
    if (!r) break
    total = r.total_cards
    for (const c of r.data) if (o || mismoNombre(n, { n: c.name })) lista.push(enLista(c))
    ruta = r.has_more ? r.next_page.slice(API.length) : null
  }
  return { lista, faltan: Math.max(0, ruta ? total - lista.length : 0) }
}
