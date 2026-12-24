// Codex Hobby Center — cargar cartas: con la cámara, a mano o desde archivos. Las tres maneras dejan las
// cartas en una misma lista por revisar; nada entra al inventario hasta que se confirma, y cada carga se
// puede deshacer entera después.

import { $, $$, CFG, M, aviso, confirmar, cuantas, dinero, errorDe, esc, fallo, fecha, fechaHora, icono, imagen, numero, paginas, pausa, pedir, ventana } from "./ui.js"
import { huellaDe, interpretar, leerTexto, MAX_PESO, PLANTILLA } from "./archivo.js"
import { ediciones, mismoNombre } from "./scryfall.js"

const MODOS = {
  escaneo: ["Escanear", "Con la cámara del teléfono o del computador", "camara", () => import("./escaner.js")],
  manual: ["A mano", "Con un código corto o por el nombre", "mano", () => import("./manual.js")],
  archivo: ["Subir archivos", "CSV de ManaBox y otras aplicaciones, o una lista", "archivo", async () => ({ montar: montarArchivo })],
}
const POR_PAGINA = 50
const TERMINADOS = { nonfoil: "n", foil: "f", etched: "e" }

/** Un identificador al azar, también cuando la página se abre por la red de la casa sin https. */
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")
}

/* ------------------------------------------------------- por revisar */

// La lista se queda guardada en el equipo: si se cierra la pestaña a mitad de una caja, no se pierde.
//   filas:   { u, fu: fuente, id, f, cd, lg, q, ad, avisos, c: la carta }
//   fuentes: { [fu]: { origen, nombre, huella, lote, previa } }, una por archivo, una para lo escaneado y otra para lo escrito
//   malas:   lo que no se pudo reconocer
const GUARDA = "st-bandeja"
let B = { filas: [], fuentes: {}, malas: [], tasa: 0, sig: 1 }
try {
  const g = JSON.parse(localStorage.getItem(GUARDA))
  if (g && Array.isArray(g.filas) && g.fuentes) B = g
} catch {}
function guardarYa() {
  try {
    B.filas.length || B.malas.length ? localStorage.setItem(GUARDA, JSON.stringify(B)) : localStorage.removeItem(GUARDA)
  } catch {
    // no cabe: mejor no recordar nada que recordar una lista vieja
    try { localStorage.removeItem(GUARDA) } catch {}
  }
}
const guardar = pausa(guardarYa, 400)
addEventListener("pagehide", guardarYa)

let raiz = null // la sección en pantalla, o null si la persona está en otra parte del panel
let pagina = 1, soloAvisos = false, subiendo = false
// el trabajo en curso: reconocer lo que trae un archivo y buscar los nombres en español
let cola = [], total = 0, trabajando = false, problema = ""
const porTraducir = new Set()
let traducidas = 0, traduciendo = false

/** La fuente abierta de una manera de cargar; los archivos crean la suya. */
function fuenteDe(origen) {
  B.fuentes[origen] ||= { origen, nombre: `${{ manual: "A mano", escaneo: "Escaneo" }[origen]}, ${fecha(new Date().toISOString()).replace(/ \d{4}$/, "")}`, huella: "", lote: uuid() }
  return origen
}
const resumida = (c) => ({ o: c.o, n: c.n, es: c.es, s: c.s, sn: c.sn, cn: c.cn, r: c.r, img: c.img, fin: c.fin, usd: c.usd, hay: c.hay })
const precioDe = (x) => window.AC_PRECIO.calcular(CFG, B.tasa, { u: x.c.usd ? x.c.usd[x.f] : null, f: x.f, cd: x.cd, r: x.c.r })
/** Lo que conviene mirar de una fila antes de subirla. */
function avisosDe(x) {
  const r = [...(x.avisos || [])]
  if (x.c.fin && x.c.fin.length && !x.c.fin.some((f) => TERMINADOS[f] === x.f)) r.push(`Esta versión no existe en ${M.acabados[x.f].toLowerCase()}.`)
  return r
}

/** Reconoce una carta suelta y la deja arriba de la lista. x: { id | s, cn | n, f, cd, lg, q }. */
export async function agregar(origen, x) {
  const r = await pedir("POST", "staff/cartas/identificar", { cartas: [{ id: x.id, s: x.s, cn: x.cn, n: x.n, lg: x.lg }] }), c = r.cartas[0]
  if (!c) throw new Error(x.s ? `No encontramos ninguna carta ${x.s.toUpperCase()} ${x.cn}.` : "No encontramos esa carta en Scryfall.")
  B.tasa = r.tasa
  traducir([c])
  return poner(origen, { ...x, c })
}
function poner(origen, x) {
  const fu = fuenteDe(origen), k = B.filas.findIndex((r) => r.fu === fu && r.id === x.c.id && r.f === x.f && r.cd === x.cd && r.lg === x.lg)
  const fila = k >= 0 ? B.filas.splice(k, 1)[0] : { u: B.sig++, fu, id: x.c.id, f: x.f, cd: x.cd, lg: x.lg, q: 0, avisos: x.avisos || [] }
  fila.q = Math.min(999, fila.q + x.q)
  for (const t of x.avisos || []) if (!fila.avisos.includes(t)) fila.avisos.push(t)
  fila.c = resumida(x.c)
  B.filas.unshift(fila)
  pagina = 1
  soloAvisos = false
  guardar()
  pintarLista()
  return fila
}
/** Quita copias de una fila (el «Deshacer» del escáner). */
export function quitarCopias(u, n = 1) {
  const x = B.filas.find((r) => r.u === u)
  if (!x) return
  x.q -= n
  if (x.q < 1) B.filas = B.filas.filter((r) => r !== x)
  guardar()
  pintarLista()
}

/** Una foto o una línea que no se pudo reconocer: queda en la lista para buscarla a mano. */
function sinReconocer(origen, texto, motivo, opciones) {
  B.malas.push({ fu: fuenteDe(origen), texto, motivo, x: { ...opciones, n: "", q: 1 } })
  guardar()
  pintarLista()
}

/** Cuántas copias van de cada edición: en una caja suelen venir varias de la misma. */
const porEdicion = () => B.filas.reduce((r, x) => ((r[x.c.s] = (r[x.c.s] || 0) + x.q), r), {})

/* ------------------------------------------------- reconocer archivos */

/** De qué maneras se puede preguntar por una fila, de la más segura a la menos. */
const formas = (x) => [x.id && { id: x.id }, x.s && x.cn && { s: x.s, cn: x.cn }, x.s && x.n && { n: x.n, s: x.s }, x.n && { n: x.n }].filter(Boolean)

async function insistir(f) {
  for (let i = 1; ; i++) {
    try {
      return await f()
    } catch (e) {
      // sin internet, Scryfall ocupado o un límite de ritmo: se espera y se vuelve a intentar
      if (i > 3 || ![0, 429, 502, 503].includes(e.estado)) throw e
      await new Promise((r) => setTimeout(r, [2000, 6000, 15000][i - 1]))
    }
  }
}

async function reconocer() {
  if (trabajando) return
  trabajando = true
  problema = ""
  pintarLista()
  while (cola.length) {
    // las filas que se preguntan igual van juntas: la normal y la foil de una impresión son una sola consulta
    const grupos = new Map()
    for (const x of cola) {
      const k = JSON.stringify([x.formas[x.i], x.lg])
      if (!grupos.has(k) && grupos.size === 75) continue
      grupos.has(k) ? grupos.get(k).push(x) : grupos.set(k, [x])
    }
    const lista = [...grupos.values()]
    let r
    try {
      r = await insistir(() => pedir("POST", "staff/cartas/identificar", { cartas: lista.map(([x]) => ({ ...x.formas[x.i], lg: x.lg })) }))
    } catch (e) {
      problema = e.message
      break
    }
    const van = new Set(lista.flat())
    B.tasa = r.tasa
    cola = cola.filter((x) => !van.has(x))
    lista.forEach((g, j) => g.forEach((x) => colocar(x, r.cartas[j])))
    traducir(r.cartas.filter(Boolean))
    guardar()
    pintarLista()
  }
  trabajando = false
  pintarLista()
}
function colocar(x, c) {
  if (!B.fuentes[x.fu]) return // quitaron el archivo mientras se leía
  const forma = x.formas[x.i], otra = c && forma.cn && x.n && !mismoNombre(x.n, c)
  if (c && !otra) {
    const avisos = [...x.avisos, ...(x.motivo ? [x.motivo] : [])]
    if (!forma.id && !forma.cn) avisos.push(forma.s ? "La encontramos por el nombre: revisa que sea esta versión." : "No sabemos de qué edición es: revisa que sea esta.")
    B.filas.push({ u: B.sig++, fu: x.fu, id: c.id, f: x.f, cd: x.cd, lg: x.lg, q: x.q, ad: x.ad, avisos, c: resumida(c) })
    return
  }
  if (otra) x.motivo = `El archivo dice «${x.n}», pero ${c.s.toUpperCase()} ${c.cn} es «${c.n}».`
  if (++x.i < x.formas.length) cola.push(x)
  else B.malas.push({ fu: x.fu, linea: x.linea, texto: x.texto, motivo: x.motivo || "Scryfall no tiene esa carta.", x: { n: x.n, q: x.q, f: x.f, cd: x.cd, lg: x.lg, ad: x.ad } })
}

/** Busca los nombres en español que falten. Sigue aunque se cambie de sección; lo que quede lo termina la tarea de cada día. */
async function traducir(cartas) {
  for (const c of cartas) if (c.faltaEspanol && c.o) porTraducir.add(c.o)
  if (traduciendo || !porTraducir.size) return
  traduciendo = true
  // primero se reconoce todo: las dos cosas comparten el ritmo que admite Scryfall
  while (porTraducir.size) {
    while (trabajando) await new Promise((r) => setTimeout(r, 400))
    const lote = [...porTraducir].slice(0, 18)
    pintarTraduccion()
    try {
      await insistir(() => pedir("POST", "staff/cartas/espanol", { oraculos: lote }))
    } catch {
      break
    }
    for (const o of lote) porTraducir.delete(o)
    traducidas += lote.length
  }
  porTraducir.clear()
  traduciendo = false
  traducidas = 0
  pintarTraduccion()
}
function pintarTraduccion() {
  const p = raiz && $("#traduccion", raiz)
  if (!p) return
  p.hidden = !traduciendo
  p.textContent = `Buscando los nombres en español: ${numero(traducidas)} de ${numero(traducidas + porTraducir.size)}. Puedes seguir trabajando.`
}

/* ------------------------------------------------------- subir archivos */

function montarArchivo(el) {
  el.innerHTML = `<section class="st-tarjeta st-soltar"><span class="st-soltar-ico">${icono("archivo", 30)}</span><div><h2>Suelta aquí tus archivos</h2><p class="st-texto">Los CSV de ManaBox, Moxfield, Archidekt, Deckbox, Dragon Shield o TCGplayer, una tabla de Excel guardada como CSV, o una lista de texto. Puedes subir varios a la vez.</p></div>
    <div class="st-acciones"><button type="button" class="ac-btn ac-btn-solid" data-elegir>Elegir archivos</button><button type="button" class="ac-btn ac-btn-line" data-pegar>Pegar una lista</button></div>
    <input type="file" multiple accept=".csv,.tsv,.txt,text/csv,text/plain" hidden><ul class="st-errores" role="alert"></ul>
    <p class="ac-campo-nota">Solo se leen el nombre, la edición, el número, las copias, el acabado, el estado y el idioma. Los precios de compra del archivo no se leen ni salen de este equipo. <a download="cartas-de-ejemplo.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent("﻿" + PLANTILLA)}">Bajar un archivo de ejemplo</a></p></section>`
  const zona = $(".st-soltar", el), input = $("input", el)
  const errores = (l) => ($(".st-errores", el).innerHTML = l.map((t) => `<li>${esc(t)}</li>`).join(""))
  $("[data-elegir]", el).onclick = () => input.click()
  $("[data-pegar]", el).onclick = () => {
    const d = ventana({ titulo: "Pegar una lista", ancho: 560, cuerpo: `<form><p class="st-texto">Una carta por línea. Sirven los nombres («4 Sol Ring»), con edición («1 Sol Ring (CMR) 472») y los códigos («FDN 212 x3 foil»).</p><textarea class="ac-field ac-area" style="height:auto;padding-block:12px" rows="10" name="lista" aria-label="Lista de cartas" autofocus></textarea><div class="st-acciones"><button type="button" class="ac-btn ac-btn-line" data-cerrar>Cancelar</button><button type="submit" class="ac-btn ac-btn-solid">Leer la lista</button></div></form>` })
    $("form", d).addEventListener("submit", (e) => {
      e.preventDefault()
      const t = e.target.elements.lista.value
      if (!t.trim()) return
      d.close()
      leer([{ name: "Lista pegada", size: t.length, arrayBuffer: async () => new TextEncoder().encode(t).buffer }])
    })
  }
  input.onchange = () => {
    leer([...input.files])
    input.value = ""
  }
  // se puede soltar en cualquier parte de la página, no solo en el recuadro
  const arrastra = (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return
    e.preventDefault()
    zona.dataset.encima = e.type === "dragover"
  }
  const suelta = (e) => {
    arrastra(e)
    if (e.dataTransfer?.files.length) leer([...e.dataTransfer.files])
  }
  const oyentes = [["dragover", arrastra], ["dragleave", (e) => !e.relatedTarget && (zona.dataset.encima = false)], ["drop", suelta]]
  for (const [t, f] of oyentes) addEventListener(t, f)

  async function leer(archivos) {
    const malos = []
    errores([])
    const sets = await ediciones().catch(() => ({}))
    for (const a of archivos) {
      try {
        if (a.size > MAX_PESO) throw new Error("pesa más de 5 MB.")
        const bytes = await a.arrayBuffer(), huella = await huellaDe(bytes)
        if (huella && Object.values(B.fuentes).some((f) => f.huella === huella)) throw new Error("ya está en la lista.")
        const r = interpretar(leerTexto(bytes), { ediciones: sets })
        if (r.error) throw new Error(r.error[0].toLowerCase() + r.error.slice(1))
        const previa = huella && (await pedir("GET", "staff/lotes?huella=" + huella)).lotes[0], fu = uuid()
        B.fuentes[fu] = { origen: "archivo", nombre: r.nombre || a.name.replace(/\.(csv|tsv|txt)$/i, ""), huella, lote: fu, formato: r.formato, ...(previa ? { previa: { fecha: previa.fecha, copias: previa.copias } } : {}) }
        for (const m of r.malas) B.malas.push({ fu, ...m })
        for (const x of r.filas) cola.push({ ...x, fu, formas: formas(x), i: 0 })
        if (!trabajando && cola.length === r.filas.length) total = 0
        total += r.filas.length
      } catch (e) {
        malos.push(`«${a.name}»: ${e.message}`)
      }
    }
    errores(malos)
    guardar()
    reconocer()
  }
  return { cerrar: () => oyentes.forEach(([t, f]) => removeEventListener(t, f)) }
}

/* --------------------------------------------------------- la lista */

const mini = (campo, valor, opciones, nombre) => `<select class="st-mini" data-c="${campo}" aria-label="${nombre}">${opciones.map(([v, t]) => `<option value="${v}"${v === valor ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`
function filaHTML(x) {
  const fin = (x.c.fin || []).map((f) => TERMINADOS[f]).filter(Boolean), acabados = Object.entries(M.acabados).filter(([k]) => !fin.length || fin.includes(k) || k === x.f)
  const avisos = avisosDe(x), hay = (x.c.hay || []).reduce((n, h) => n + h.q, 0), sinPrecio = !x.c.usd || x.c.usd[x.f] == null
  return `<li data-u="${x.u}"><button type="button" class="st-fila-img" data-version title="Cambiar la versión" aria-label="Cambiar la versión de ${esc(x.c.n)}">${imagen(x.id, "small", x.c.img)}</button>
    <span class="st-fila-que"><b>${esc(x.c.n)}</b><small>${esc([x.c.es, `${x.c.sn} ${x.c.cn}`].filter(Boolean).join(" · "))}${hay ? ` · ya hay ${numero(hay)}` : ""}</small>${avisos.map((t) => `<small class="st-ojo">${icono("alerta", 12)}${esc(t)}</small>`).join("")}</span>
    <span class="st-fila-como">${mini("f", x.f, acabados, "Acabado")}${mini("cd", x.cd, Object.keys(M.condiciones).map((k) => [k, k]), "Estado")}${mini("lg", x.lg, Object.entries(M.idiomas), "Idioma")}</span>
    <span class="ac-qty st-cuantas"><button type="button" data-suma="-1" aria-label="Una menos"${x.q < 2 ? " disabled" : ""}>−</button><input type="number" inputmode="numeric" min="1" max="999" value="${x.q}" data-c="q" aria-label="Copias de ${esc(x.c.n)}"><button type="button" data-suma="1" aria-label="Una más">+</button></span>
    <span class="st-fila-precio">${dinero(precioDe(x))}${sinPrecio ? "<small>sin precio de mercado</small>" : ""}</span>
    <button type="button" class="ac-icon" data-quitar aria-label="Quitar ${esc(x.c.n)} de la lista">${icono("cerrar", 14)}</button></li>`
}

function pintarLista() {
  const caja = raiz && $("#porSubir", raiz)
  if (!caja) return
  const conAviso = B.filas.filter((x) => avisosDe(x).length)
  if (!conAviso.length) soloAvisos = false
  const lista = soloAvisos ? conAviso : B.filas, nPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  pagina = Math.min(pagina, nPaginas)
  const copias = B.filas.reduce((n, x) => n + x.q, 0), valor = B.filas.reduce((n, x) => n + x.q * precioDe(x), 0), leyendo = trabajando || cola.length > 0
  const fuentes = Object.entries(B.fuentes).map(([k, f]) => [k, f, B.filas.filter((x) => x.fu === k).reduce((n, x) => n + x.q, 0)])
  // al repintar, quien está escribiendo en la lista no pierde el lugar
  const foco = caja.contains(document.activeElement) ? document.activeElement : null, donde = foco && [foco.closest("[data-u]")?.dataset.u, foco.dataset.c, foco.dataset.suma]

  caja.hidden = !B.filas.length && !B.malas.length && !leyendo
  if (caja.hidden) return void (caja.innerHTML = "")
  caja.innerHTML = `<div class="st-tarjeta-cab"><div><h2>Por subir</h2><p>Revisa la lista. Nada entra al inventario hasta que la subas.</p></div>${conAviso.length ? `<div class="st-pestanas"><button type="button" data-avisos="" aria-pressed="${!soloAvisos}">Todas<small>${numero(B.filas.length)}</small></button><button type="button" data-avisos="1" aria-pressed="${soloAvisos}">Por revisar<small>${numero(conAviso.length)}</small></button></div>` : ""}</div>
    ${leyendo ? `<div class="st-progreso" role="status"><span>${problema ? esc(problema) : `Reconociendo las cartas: ${numero(total - cola.length)} de ${numero(total)}`}</span>${problema ? '<button type="button" class="ac-btn ac-btn-solid ac-btn-sm" data-seguir>Seguir</button>' : ""}<progress max="${total}" value="${total - cola.length}"></progress></div>` : ""}
    <ul class="st-fuentes">${fuentes.map(([k, f, n]) => `<li data-fu="${k}"><span>${icono(MODOS[f.origen][2], 15)}<input value="${esc(f.nombre)}" maxlength="80" aria-label="Nombre de esta carga"><b>${cuantas(n, "copia", "copias")}</b><button type="button" data-quitar-fuente aria-label="Quitar ${esc(f.nombre)}">${icono("cerrar", 13)}</button></span>${f.previa ? `<small class="st-ojo">${icono("alerta", 12)}Este mismo archivo ya se subió el ${fecha(f.previa.fecha)} (${cuantas(f.previa.copias, "copia", "copias")}). Si lo subes otra vez, se suman.</small>` : ""}</li>`).join("")}</ul>
    ${B.malas.length ? `<details class="st-malas"${B.malas.length < 6 ? " open" : ""}><summary>${icono("alerta", 14)}${cuantas(B.malas.length, "línea que no se va a subir", "líneas que no se van a subir")}</summary><ul>${B.malas.slice(0, 100).map((m, i) => `<li><span><b>${esc(m.texto)}</b><small>${esc((B.fuentes[m.fu] || {}).nombre || "")}${m.linea ? `, línea ${numero(m.linea)}` : ""}. ${esc(m.motivo)}</small></span>${m.x ? `<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-mala="${i}">Buscarla</button>` : ""}</li>`).join("")}</ul></details>` : ""}
    <ul class="st-filas">${lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map(filaHTML).join("")}</ul>${paginas(pagina, nPaginas)}
    ${B.filas.length ? `<div class="st-subir"><p><b>${cuantas(copias, "copia", "copias")}</b> de ${cuantas(B.filas.length, "carta", "cartas")}<small>${dinero(valor)} a precio de venta</small></p><div class="st-acciones"><button type="button" class="ac-btn ac-btn-line" data-vaciar${subiendo ? " disabled" : ""}>Vaciar</button><button type="button" class="ac-btn ac-btn-solid" data-subir${leyendo || subiendo ? " disabled" : ""}>${subiendo ? '<span class="ac-spin" aria-hidden="true"></span>Subiendo…' : `Subir ${cuantas(copias, "copia", "copias")}`}</button></div></div>` : ""}`
  if (donde && donde[0]) {
    const li = $(`[data-u="${donde[0]}"]`, caja), igual = li && (donde[1] ? $(`[data-c="${donde[1]}"]`, li) : donde[2] ? $(`[data-suma="${donde[2]}"]:not(:disabled)`, li) : null)
    igual?.focus({ preventScroll: true })
  }
}

async function cambiarVersion(x, cual) {
  const r = await pedir("POST", "staff/cartas/identificar", { cartas: [{ ...cual, lg: x.lg }] }), c = r.cartas[0]
  if (!c) throw new Error("No encontramos esa versión.")
  B.tasa = r.tasa
  traducir([c])
  const fin = (c.fin || []).map((f) => TERMINADOS[f])
  Object.assign(x, { id: c.id, c: resumida(c), avisos: x.avisos.filter((t) => !/revisa que sea est/.test(t)), f: fin.length === 1 ? fin[0] : x.f })
  guardar()
  pintarLista()
}

async function alTocar(e) {
  const b = e.target.closest("button")
  if (!b) return
  const li = b.closest("[data-u]"), x = li && B.filas.find((r) => r.u === +li.dataset.u)
  if (b.dataset.suma) {
    x.q = Math.min(999, Math.max(1, x.q + +b.dataset.suma))
    guardar()
    pintarLista()
  } else if (b.matches("[data-quitar]")) {
    const k = B.filas.indexOf(x)
    B.filas.splice(k, 1)
    guardar()
    pintarLista()
    aviso(`${x.c.n} salió de la lista.`, {
      accion: "Deshacer",
      hacer() {
        B.filas.splice(k, 0, x)
        guardar()
        pintarLista()
      },
    })
  } else if (b.matches("[data-version]")) {
    const { elegirVersion } = await import("./manual.js")
    elegirVersion({ carta: { n: x.c.n, o: x.c.o }, titulo: x.c.n }, (v) => cambiarVersion(x, v).catch(fallo))
  } else if (b.dataset.mala) {
    const m = B.malas[b.dataset.mala], { elegirVersion } = await import("./manual.js")
    elegirVersion({ inicial: m.x.n, titulo: "Buscar la carta" }, async (v) => {
      const nueva = { u: B.sig++, fu: m.fu, avisos: [], ...m.x, n: undefined }
      try {
        await cambiarVersion(nueva, v)
        B.malas = B.malas.filter((y) => y !== m)
        B.filas.unshift(nueva)
        guardar()
        pintarLista()
      } catch (er) {
        fallo(er)
      }
    })
  } else if (b.dataset.avisos !== undefined) {
    soloAvisos = !!b.dataset.avisos
    pagina = 1
    pintarLista()
  } else if (b.dataset.pagina) {
    pagina = +b.dataset.pagina
    pintarLista()
    $("#porSubir", raiz).scrollIntoView({ block: "start" })
  } else if (b.matches("[data-seguir]")) reconocer()
  else if (b.matches("[data-quitar-fuente]")) quitarFuente(b.closest("[data-fu]").dataset.fu)
  else if (b.matches("[data-vaciar]")) {
    if (!(await confirmar({ titulo: "¿Vaciar la lista?", texto: `Se quitan ${cuantas(B.filas.length, "carta", "cartas")} que todavía no están en el inventario.`, si: "Sí, vaciar" }))) return
    cola = []
    for (const k of Object.keys(B.fuentes)) quitarFuente(k)
  } else if (b.matches("[data-subir]")) subir()
}
function quitarFuente(k) {
  cola = cola.filter((x) => x.fu !== k)
  B.filas = B.filas.filter((x) => x.fu !== k)
  B.malas = B.malas.filter((x) => x.fu !== k)
  delete B.fuentes[k]
  guardar()
  pintarLista()
}
async function alCambiar(e) {
  const t = e.target, li = t.closest("[data-u]"), x = li && B.filas.find((r) => r.u === +li.dataset.u), fu = t.closest("[data-fu]")
  if (fu) {
    B.fuentes[fu.dataset.fu].nombre = t.value.trim() || "Sin nombre"
    return guardar()
  }
  if (!x) return
  const c = t.dataset.c
  if (c === "q") x.q = Math.min(999, Math.max(1, parseInt(t.value, 10) || 1))
  else x[c] = t.value
  guardar()
  pintarLista()
  // cada idioma es otra impresión para Scryfall: se busca la que corresponde
  if (c === "lg") cambiarVersion(x, { s: x.c.s, cn: x.c.cn }).catch(fallo)
}

/** Sube la lista: una carga por archivo, otra de lo escaneado y otra de lo escrito. Cada una entra completa o no entra. */
async function subir() {
  if (subiendo) return
  subiendo = true
  pintarLista()
  let copias = 0
  try {
    for (const [k, f] of Object.entries(B.fuentes)) {
      const filas = B.filas.filter((x) => x.fu === k)
      if (filas.length) {
        const r = await insistir(() => pedir("POST", "staff/lotes", { id: f.lote, origen: f.origen, nombre: f.nombre, huella: f.huella, filas: filas.map((x) => ({ id: x.id, f: x.f, cd: x.cd, lg: x.lg, n: x.q, ad: x.ad })) }))
        copias += r.copias
      }
      quitarFuente(k)
    }
    aviso(`Listo: ${cuantas(copias, "copia entró", "copias entraron")} al inventario.`, { accion: "Ver", hacer: () => (location.hash = "#/inventario?orden=nuevas") })
  } catch (e) {
    fallo(e)
  }
  subiendo = false
  pintarLista()
  pintarCargas()
}

/* ---------------------------------------------------- cargas anteriores */

const ORIGEN = { inicial: "Catálogo inicial", archivo: "Archivo", manual: "A mano", escaneo: "Escaneo" }
async function pintarCargas() {
  const caja = raiz && $("#cargas", raiz)
  if (!caja) return
  try {
    const { lotes } = await pedir("GET", "staff/lotes")
    if (!raiz) return
    caja.innerHTML = lotes.length
      ? `<h2 style="font-size:15px;font-weight:700">Últimas cargas</h2><div class="st-tabla-caja"><table class="st-tabla st-plegable"><thead><tr><th scope="col">Carga</th><th scope="col">Cuándo</th><th scope="col" class="der">Copias</th><th scope="col"><span class="ac-sr">Acciones</span></th></tr></thead><tbody>${lotes.map((l) => `<tr data-lote="${l.id}"${l.deshecho ? ' class="st-cansada"' : ""}><td><b>${esc(l.nombre)}</b><small>${ORIGEN[l.origen]} · ${cuantas(l.filas, "carta", "cartas")}</small></td><td>${fechaHora(l.fecha)}<small>${esc(l.quien || "")}</small></td><td class="der" data-t="Copias"><b>${numero(l.copias)}</b></td><td class="der">${l.deshecho ? "Deshecha" : l.origen === "inicial" ? "" : '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-deshacer>Deshacer</button>'}</td></tr>`).join("")}</tbody></table></div>`
      : ""
    for (const b of $$("[data-deshacer]", caja)) b.onclick = async () => {
      const l = lotes.find((y) => y.id === b.closest("tr").dataset.lote)
      if (!(await confirmar({ titulo: "¿Deshacer esta carga?", texto: `Salen del inventario las ${cuantas(l.copias, "copia", "copias")} de «${esc(l.nombre)}». Lo demás no se toca.`, si: "Sí, deshacer" }))) return
      b.disabled = true
      try {
        const r = await pedir("POST", `staff/lotes/${l.id}/deshacer`)
        aviso(`${cuantas(r.copias, "copia salió", "copias salieron")} del inventario.`)
        pintarCargas()
      } catch (e) {
        b.disabled = false
        fallo(e)
      }
    }
  } catch (e) {
    caja.innerHTML = errorDe(e)
    $("[data-reintentar]", caja).onclick = pintarCargas
  }
}

/* ------------------------------------------------------------ la sección */

export function montar(el, { partes, filtrar }) {
  let modo = "", vista = null, vuelta = 0
  raiz = el
  let ultimo = ""
  try { ultimo = localStorage.getItem("st-modo") } catch {}
  el.innerHTML = `<header class="st-titulo"><div><h1>Cargar cartas</h1><p>Escanéalas, escríbelas o sube un archivo. Puedes mezclar las tres maneras en la misma lista.</p></div></header>
    <div class="st-modos" role="tablist" aria-label="Cómo cargarlas">${Object.entries(MODOS).map(([id, [n, t, i]]) => `<button type="button" role="tab" id="modo-${id}" data-modo="${id}" aria-controls="modo">${icono(i, 22)}<span><b>${n}</b><small>${t}</small></span></button>`).join("")}</div>
    <div class="st-carga"><div id="modo" role="tabpanel" tabindex="-1"></div><section class="st-tarjeta st-por-subir" id="porSubir" aria-label="Por subir" hidden></section></div>
    <p class="st-texto" id="traduccion" role="status" hidden></p><section id="cargas" style="display:flex;flex-direction:column;gap:12px" aria-label="Últimas cargas"></section>`

  async function elegir(m, anotar = true) {
    if (m === modo) return
    const mio = ++vuelta
    modo = m
    vista?.cerrar?.()
    vista = null
    try { localStorage.setItem("st-modo", m) } catch {}
    if (anotar) filtrar({}, [m])
    for (const b of $$("[data-modo]", el)) {
      const si = b.dataset.modo === m
      b.setAttribute("aria-selected", String(si))
      b.tabIndex = si ? 0 : -1
    }
    $(".st-carga", el).dataset.modo = m
    const caja = $("#modo", el)
    caja.setAttribute("aria-labelledby", "modo-" + m)
    caja.innerHTML = ""
    try {
      const modulo = await MODOS[m][3]()
      if (mio === vuelta) vista = modulo.montar(caja, { agregar, quitarCopias, sinReconocer, precioDe, porEdicion })
    } catch (e) {
      console.error(e)
      caja.innerHTML = '<div class="st-vacio"><h3>No pudimos abrir esta parte.</h3><p>Revisa tu conexión y vuelve a cargar la página.</p></div>'
    }
  }
  $(".st-modos", el).addEventListener("click", (e) => {
    const b = e.target.closest("[data-modo]")
    if (b) elegir(b.dataset.modo)
  })
  $(".st-modos", el).addEventListener("keydown", (e) => {
    const ids = Object.keys(MODOS), k = ids.indexOf(modo), ir = { ArrowRight: k + 1, ArrowLeft: k - 1 }[e.key]
    if (ir === undefined) return
    const m = ids[(ir + ids.length) % ids.length]
    elegir(m)
    $("#modo-" + m, el).focus()
  })
  const lista = $("#porSubir", el)
  lista.addEventListener("click", alTocar)
  lista.addEventListener("change", alCambiar)

  const pedido = partes[0]
  elegir(MODOS[pedido] ? pedido : MODOS[ultimo] ? ultimo : matchMedia("(pointer: coarse)").matches ? "escaneo" : "archivo", !MODOS[pedido])
  pintarLista()
  pintarTraduccion()
  pintarCargas()
  return {
    cerrar() {
      vuelta++
      vista?.cerrar?.()
      raiz = null
    },
    cambiar(d) {
      if (MODOS[d.partes[0]]) elegir(d.partes[0], false)
    },
  }
}
// si se cierra la página mientras se reconoce un archivo, esas filas todavía no están en la lista guardada
addEventListener("beforeunload", (e) => (trabajando || subiendo) && e.preventDefault())
