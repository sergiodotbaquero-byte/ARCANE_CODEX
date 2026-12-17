// Codex Hobby Center — panel de staff: piezas que usan todas las secciones.

const V = window.AC_VISUAL
export const M = window.AC_MTG
export const CFG = window.AC_CONFIG || {}
export const logo = V.logo
export const chispa = V.chispa
export const reducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches

export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/* -------------------------------------------------------------- textos */

const moneda = CFG.moneda || "COP", local = CFG.locale || "es-CO"
const fDinero = new Intl.NumberFormat(local, { style: "currency", currency: moneda, maximumFractionDigits: 0, minimumFractionDigits: 0 })
const fNumero = new Intl.NumberFormat(local)
const fDecimal = new Intl.NumberFormat(local, { maximumFractionDigits: 1 })
export const dinero = (v) => fDinero.format(v || 0)
export const numero = (v) => fNumero.format(v || 0)
/** «$ 1,2 M» y «$ 350 mil»: para ejes y espacios chicos. */
export function corto(v) {
  const a = Math.abs(v)
  return a >= 1e6 ? `$ ${fDecimal.format(v / 1e6)} M` : a >= 1e3 ? `$ ${fNumero.format(Math.round(v / 1e3))} mil` : `$ ${fNumero.format(Math.round(v || 0))}`
}
export const cuantas = (n, una, varias) => `${numero(n)} ${n === 1 ? una : varias}`
const dia = (d, o) => d.toLocaleDateString("es-CO", o)
export function fecha(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ""), d = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(iso)
  return iso && !isNaN(d) ? dia(d, { day: "numeric", month: "short", year: "numeric" }).replace(/ de /g, " ") : "—"
}
export function fechaHora(iso) {
  const d = new Date(iso)
  // la hora no se parte en dos líneas
  return iso && !isNaN(d) ? `${dia(d, { day: "numeric", month: "short" }).replace(/ de /g, " ")}, ${d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "\u00a0")}` : "—"
}
export function hace(iso) {
  if (!iso) return "nunca"
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (min < 1) return "ahora"
  if (min < 60) return `hace ${min} min`
  if (min < 1440) return `hace ${Math.round(min / 60)} h`
  const dias = Math.round(min / 1440)
  return dias === 1 ? "ayer" : dias < 30 ? `hace ${dias} días` : fecha(iso)
}

export const ESTADOS = { pendiente: "Esperando pago", pagado: "Pagado", preparando: "En preparación", enviado: "Enviado", listo: "Listo para entregar", entregado: "Entregado", cancelado: "Cancelado" }
export const estado = (e) => `<span class="st-estado" data-estado="${e}">${ESTADOS[e]}</span>`

export function imagen(id, tam = "small", img = 1) {
  return img ? `<img src="https://cards.scryfall.io/${tam}/front/${id[0]}/${id[1]}/${id}.jpg" alt="" loading="lazy" decoding="async">` : `<span class="st-sin-img" aria-hidden="true"></span>`
}
export const version = (x) => [M.acabados[x.f], x.cd, M.idiomas[x.lg] || x.lg].join(" · ")

/* -------------------------------------------------------------- iconos */

const TRAZOS = {
  resumen: '<path d="M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z"/>',
  pedidos: '<path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/>',
  clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.500 20c.8-3.600 3.300-5.500 6.500-5.500s5.700 1.900 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.900c1.900.8 3.100 2.500 3.600 5.100"/>',
  inventario: '<path d="M8 3h11a1 1 0 0 1 1 1v13"/><rect x="4" y="7" width="12" height="14" rx="1.500"/><path d="M10 11l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  cargar: '<path d="M12 15V4M8 8l4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  usuarios: '<path d="M12 3l8 3v5c0 5-3.400 8.500-8 10-4.600-1.500-8-5-8-10V6z"/><path d="M9 11.500l2.200 2.200 4-4.200"/>',
  salir: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 8l-4 4 4 4M6 12h10"/>',
  tienda: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  buscar: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  plegar: '<rect x="3.500" y="4.500" width="17" height="15" rx="1.500"/><path d="M9.500 4.500v15M16 10l-2 2 2 2"/>',
  desplegar: '<rect x="3.500" y="4.500" width="17" height="15" rx="1.500"/><path d="M9.500 4.500v15M14 10l2 2-2 2"/>',
  sol: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2v2.500M12 19.500V22M4.200 4.200L6 6M18 18l1.800 1.800M2 12h2.500M19.500 12H22M4.200 19.800L6 18M18 6l1.800-1.800"/>',
  luna: '<path d="M20.500 14.600A8.500 8.500 0 0 1 9.400 3.500a8.500 8.500 0 1 0 11.100 11.100z"/>',
  sube: '<path d="M7 17L17 7M9 7h8v8"/>', baja: '<path d="M7 7l10 10M17 9v8H9"/>', igual: '<path d="M5 12h14"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  izq: '<path d="M14.500 6l-6 6 6 6"/>', der: '<path d="M9.500 6l6 6-6 6"/>', abajo: '<path d="M6 9.500l6 6 6-6"/>',
  chat: '<path d="M4 19.500l1.300-3.900A8 8 0 1 1 8.400 18.700z"/>', copiar: '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  bajar: '<path d="M12 4v11M8 11l4 4 4-4M4 19h16"/>', archivo: '<path d="M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9z"/><path d="M13 3v6h6M8.500 13h7M8.500 16.500h5"/>',
  camara: '<path d="M4 8h3l1.500-3h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.700"/>',
  mano: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>', papelera: '<path d="M4 7h16M10 7V5h4v2M6 7l1 12.200a1 1 0 0 0 1 .8h8a1 1 0 0 0 1-.8L18 7"/>',
  visto: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', alerta: '<path d="M12 4l9 16H3zM12 10v4.500M12 17.300v.2"/>', grafica: '<path d="M4 18l5-6 4 3 7-9"/>', tabla: '<path d="M4 5h16v14H4zM4 10h16M10 10v9"/>',
  camion: '<path d="M2.500 6.500h11v9h-11zM13.500 9.500h4l3 3v3h-7"/><circle cx="6.500" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>', punto: '<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  reloj: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.300 2"/>', enlace: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
}
export const icono = (n, t = 17) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[n]}</svg>`

/* ------------------------------------------------------------ servidor */

let alCerrarSesion = () => {}
export const cuandoCierreSesion = (f) => (alCerrarSesion = f)
/** Pide algo al servidor. Si la sesión se venció, el panel vuelve a la entrada. */
export async function pedir(metodo, ruta, cuerpo) {
  try {
    return await window.AC_PEDIR(metodo, ruta, cuerpo)
  } catch (e) {
    if (e.codigo === "entrar") alCerrarSesion(e.message)
    throw e
  }
}

/* -------------------------------------------------------------- avisos */

let relojAviso = 0
export function aviso(texto, { accion, hacer, malo = false, ms = accion ? 7000 : 4200 } = {}) {
  const el = $("#aviso")
  el.innerHTML = `${malo ? icono("alerta") : ""}<span>${esc(texto)}</span>${accion ? `<button type="button" class="ac-btn ac-btn-solid ac-btn-sm">${esc(accion)}</button>` : ""}`
  if (accion) $("button", el).onclick = () => (el.hidePopover(), hacer())
  // se vuelve a mostrar para quedar encima de cualquier ventana abierta
  if (el.matches(":popover-open")) el.hidePopover()
  el.showPopover()
  clearTimeout(relojAviso)
  relojAviso = setTimeout(() => el.matches(":popover-open") && el.hidePopover(), ms)
}
export const fallo = (e) => aviso(e.message, { malo: true })

/* ------------------------------------------------------------ ventanas */

/** Una ventana sobre el panel. Devuelve el <dialog>; se cierra con Escape, con la X o tocando afuera. */
export function ventana({ titulo, etiqueta = "", cuerpo = "", ancho = 560, lateral = false, alCerrar, afuera = true }) {
  const d = document.createElement("dialog")
  d.className = "st-ventana" + (lateral ? " st-lateral" : "")
  d.style.setProperty("--ancho", ancho + "px")
  d.setAttribute("aria-labelledby", "ventanaTitulo")
  d.innerHTML = `<div class="st-ventana-caja"><header class="st-ventana-cab"><div>${etiqueta ? `<span class="ac-label">${etiqueta}</span>` : ""}<h2 id="ventanaTitulo" tabindex="-1">${titulo}</h2></div>
    <button type="button" class="ac-icon" data-cerrar aria-label="Cerrar">${icono("cerrar")}</button></header><div class="st-ventana-cuerpo">${cuerpo}</div></div>`
  $("#raiz").append(d)
  d.addEventListener("click", (e) => (e.target.closest("[data-cerrar]") || (afuera && e.target === d)) && d.close())
  d.addEventListener("close", () => {
    d.remove()
    alCerrar?.()
  })
  d.showModal()
  const primero = $("[autofocus], .st-ventana-cuerpo :is(input, select, textarea):not([type=hidden])", d)
  ;(primero || $("h2", d)).focus()
  return d
}
/** Pregunta antes de algo que no se deshace fácil. Resuelve true o false. */
export function confirmar({ titulo, texto, si = "Sí", no = "No" }) {
  return new Promise((listo) => {
    let r = false
    const d = ventana({ titulo: esc(titulo), ancho: 440, alCerrar: () => listo(r), cuerpo: `<p class="st-texto">${texto}</p><div class="st-acciones"><button type="button" class="ac-btn ac-btn-line" data-cerrar>${esc(no)}</button><button type="button" class="ac-btn ac-btn-solid" data-si autofocus>${esc(si)}</button></div>` })
    $("[data-si]", d).onclick = () => {
      r = true
      d.close()
    }
  })
}

/* --------------------------------------------------------- formularios */

/** Un campo con su etiqueta, su nota y su lugar para el error. */
export function campo(nombre, etiqueta, { valor = "", tipo = "text", nota = "", opcional = false, extra = "", opciones, filas, pre = "f" } = {}) {
  const id = `${pre}-${nombre}`, comun = `id="${id}" name="${nombre}" aria-describedby="${id}-error" ${extra}`
  const control = opciones
    ? `<span class="ac-select"><select ${comun}>${opciones.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(valor) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></span>`
    : filas
      ? `<textarea class="ac-field ac-area" rows="${filas}" ${comun}>${esc(valor)}</textarea>`
      : tipo === "password"
        ? `<span class="ac-clave"><input class="ac-field" type="password" maxlength="200" ${comun}><button type="button" class="ac-linkbtn" data-ver-clave aria-label="Mostrar la clave">Ver</button></span>`
        : `<input class="ac-field" type="${tipo}" value="${esc(valor)}" ${comun}>`
  return `<div class="ac-campo"><label for="${id}">${esc(etiqueta)}${opcional ? " <i>(opcional)</i>" : ""}</label>${control}${nota ? `<small class="ac-campo-nota">${nota}</small>` : ""}<small class="ac-campo-error" id="${id}-error"></small></div>`
}
export const pieFormulario = (texto, extra = "") => `<p class="ac-msg" role="alert"></p><div class="st-acciones">${extra}<button type="submit" class="ac-btn ac-btn-solid">${texto}</button></div>`

/** Conecta un formulario: junta sus valores, apaga el botón mientras se envía y pone cada error en su campo. */
export function formulario(f, enviar) {
  const error = (el, texto) => {
    const s = el && el.id && document.getElementById(el.id + "-error")
    if (!s) return false
    texto ? el.setAttribute("aria-invalid", "true") : el.removeAttribute("aria-invalid")
    s.textContent = texto
    return true
  }
  f.noValidate = true
  f.addEventListener("input", (e) => e.target.getAttribute("aria-invalid") && error(e.target, ""))
  f.addEventListener("submit", async (e) => {
    e.preventDefault()
    const b = f.querySelector("[type=submit]"), msg = f.querySelector(".ac-msg"), texto = b.innerHTML
    if (b.disabled) return
    const v = {}
    for (const el of f.elements) if (el.name && (el.type !== "radio" || el.checked)) v[el.name] = el.type === "checkbox" ? el.checked : el.type === "password" ? el.value : el.value.trim()
    b.disabled = true
    b.innerHTML = '<span class="ac-spin" aria-hidden="true"></span>Un momento…'
    if (msg) {
      msg.textContent = ""
      delete msg.dataset.s
    }
    try {
      await enviar(v, f)
    } catch (er) {
      const el = er.datos && er.datos.campo && f.elements[er.datos.campo]
      if (el && error(el, er.message)) el.focus()
      else if (msg) {
        msg.dataset.s = "error"
        msg.textContent = er.message
      } else fallo(er)
      if (!er.codigo) console.error(er)
    }
    b.disabled = false
    b.innerHTML = texto
  })
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ver-clave]")
  if (!b) return
  const i = b.previousElementSibling, ver = i.type === "password"
  i.type = ver ? "text" : "password"
  b.textContent = ver ? "Ocultar" : "Ver"
  b.setAttribute("aria-label", ver ? "Ocultar la clave" : "Mostrar la clave")
  i.focus()
})

/* --------------------------------------------------------------- listas */

export const cargando = (texto = "Cargando…") => `<p class="st-cargando"><span class="ac-spin" aria-hidden="true"></span>${esc(texto)}</p>`
export const vacio = (titulo, texto = "", accion = "") => `<div class="st-vacio">${chispa(24)}<h3>${titulo}</h3>${texto ? `<p>${texto}</p>` : ""}${accion}</div>`
export const errorDe = (e) => `<div class="st-vacio">${icono("alerta", 24)}<h3>No pudimos traer esto.</h3><p>${esc(e.message)}</p><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-reintentar>Intentar de nuevo</button></div>`

export function paginas(pagina, total) {
  return total > 1
    ? `<nav class="st-paginas" aria-label="Páginas"><button type="button" class="ac-icon" data-pagina="${pagina - 1}"${pagina <= 1 ? " disabled" : ""} aria-label="Página anterior">${icono("izq")}</button><span>Página ${numero(pagina)} de ${numero(total)}</span><button type="button" class="ac-icon" data-pagina="${pagina + 1}"${pagina >= total ? " disabled" : ""} aria-label="Página siguiente">${icono("der")}</button></nav>`
    : ""
}
/** Encabezado de columna que ordena la lista. */
export function columna(id, texto, orden, sentido, clase = "") {
  const activa = orden === id
  return `<th scope="col" class="${clase}"${activa ? ` aria-sort="${sentido === "asc" ? "ascending" : "descending"}"` : ""}><button type="button" data-orden="${id}">${texto}<i aria-hidden="true">${activa ? icono(sentido === "asc" ? "izq" : "der", 11) : ""}</i></button></th>`
}

/** Espera a que la persona deje de escribir. */
export function pausa(fn, ms = 260) {
  let t
  return (...a) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...a), ms)
  }
}

export async function copiar(texto, listo = "Copiado.") {
  try {
    await navigator.clipboard.writeText(texto)
    aviso(listo)
  } catch {
    const d = ventana({ titulo: "Cópialo de aquí", cuerpo: `<textarea class="ac-field ac-area" rows="5" readonly>${esc(texto)}</textarea>` })
    $("textarea", d).select()
  }
}
/** El enlace para escribirle a un cliente. Los celulares colombianos van con el 57. */
export function whatsapp(celular, texto = "") {
  const n = String(celular || "").replace(/\D/g, "")
  return `https://wa.me/${n.length === 10 ? "57" + n : n}${texto ? "?text=" + encodeURIComponent(texto) : ""}`
}
