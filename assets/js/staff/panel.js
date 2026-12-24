// Codex Hobby Center — panel de staff: la entrada, la barra lateral, el buscador y las secciones.
//
// La distribución (barra que se pliega, cajón en el teléfono, cabecera con buscador) viene del «Dashboard
// Shell» de 21st.dev, de isaiahbjork, rehecha sin dependencias y con la identidad de la marca. Las
// secciones y su contenido siguen al panel de TOP DECK.

import { $, $$, aviso, campo, cargando, copiar, cuandoCierreSesion, cuantas, dinero, esc, estado, fallo, fecha, formulario, icono, imagen, logo, pausa, pedir, pieFormulario } from "./ui.js"

const raiz = $("#raiz"), app = $("#app")
let usuario = null, demo = false, actual = null, contadores = { porAtender: 0, ultimo: "" }

const SECCIONES = {
  resumen: { nombre: "Resumen", permiso: "resumen", cargar: () => import("./resumen.js") },
  pedidos: { nombre: "Pedidos", permiso: "pedidos", cargar: () => import("./pedidos.js") },
  clientes: { nombre: "Clientes", permiso: "clientes", cargar: () => import("./clientes.js") },
  inventario: { nombre: "Inventario", permiso: "inventario", cargar: () => import("./inventario.js") },
  cargar: { nombre: "Cargar cartas", permiso: "cargar", cargar: () => import("./cargar.js") },
  usuarios: { nombre: "Usuarios y roles", permiso: "usuarios", cargar: () => import("./usuarios.js") },
}
const GRUPOS = [["", ["resumen", "pedidos", "clientes"]], ["Cartas", ["inventario", "cargar"]], ["Equipo", ["usuarios"]]]
const puede = (p) => usuario.puede.includes(p)
const primera = () => Object.keys(SECCIONES).find((s) => puede(SECCIONES[s].permiso))

/* ---------------------------------------------------------------- tema */

const guardado = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d
  } catch {
    return d
  }
}
const guardar = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {}
}
function tema(t) {
  const noche = t !== "light"
  raiz.dataset.theme = noche ? "dark" : "light"
  document.documentElement.style.colorScheme = noche ? "dark" : "light"
  $('meta[name="theme-color"]').content = noche ? "#0B1D3A" : "#E7DCCF"
  const b = $("[data-tema]")
  if (b) {
    b.innerHTML = icono(noche ? "sol" : "luna", 16)
    b.setAttribute("aria-label", noche ? "Cambiar a modo pergamino (claro)" : "Cambiar a modo noche (oscuro)")
  }
}
tema(guardado("ac-tema", "dark"))

/* ------------------------------------------------------------- entrada */

function puerta(titulo, texto, cuerpo, ancha = false) {
  document.title = "Panel · Codex Hobby Center"
  app.innerHTML = `<main class="st-puerta"><div class="st-puerta-caja"${ancha ? " data-ancha" : ""}><span class="st-puerta-sello">${logo({ tam: 84 })}</span>
    <header><span class="ac-label">Panel de staff</span><h1>${titulo}</h1>${texto ? `<p>${texto}</p>` : ""}</header>${cuerpo}
    <a class="ac-linkbtn" href="../">Volver a la tienda</a></div></main>`
}

function verEntrar(mensaje = "") {
  usuario = actual = null
  puerta("Entra al panel", "", `<form>${campo("correo", "Correo", { tipo: "email", extra: 'autocomplete="username" required' })}${campo("clave", "Clave", { tipo: "password", extra: 'autocomplete="current-password" required' })}${pieFormulario("Entrar")}</form>
    <details class="st-ayuda"><summary>Olvidé mi clave</summary><p>Pídele a alguien de administración un enlace nuevo: lo crea en «Usuarios y roles». Si nadie puede entrar, en el equipo donde está el proyecto corre <code>npm run clave -- tu-correo</code>.</p></details>`)
  const f = $("form", app)
  if (mensaje) {
    $(".ac-msg", f).dataset.s = "error"
    $(".ac-msg", f).textContent = mensaje
  }
  f.elements.correo.focus()
  formulario(f, async (v) => abrir((await pedir("POST", "cuenta/entrar", v)).usuario))
}

/** Un código de instalación difícil de adivinar y fácil de copiar a mano: sin letras que se confundan. */
function codigoNuevo() {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789", al = crypto.getRandomValues(new Uint32Array(20))
  return [...al].map((n, i) => (i && i % 5 === 0 ? "-" : "") + letras[n % letras.length]).join("")
}
const variables = (lista) => `<ul class="st-variables">${lista.map(([nombre, que, valor]) => `<li><span><code>${nombre}</code><small>${que}</small>${valor ? `<code class="st-codigo">${valor}</code>` : ""}</span>
  <button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-copiar="${valor || nombre}">${icono("copiar", 13)}${valor ? "Copiar código" : "Copiar nombre"}</button></li>`).join("")}</ul>`
const CODIGO = () => ["CODIGO_INSTALACION", "Este código, hecho para ti. Guárdalo: te lo pedimos al crear la primera cuenta.", codigoNuevo()]

/** La página está publicada, pero nadie ha conectado la base: los pasos, sin tener que buscar el README. */
function verSinBase() {
  puerta("Conecta la base de datos", "La tienda ya vende con el inventario publicado. Para abrir las cuentas, registrar los pedidos y usar este panel falta conectar su base de datos. Es gratis y se hace una sola vez.", `<ol class="st-pasos">
    <li><b>Crea la base.</b> Abre una cuenta en <a href="https://turso.tech" target="_blank" rel="noopener">turso.tech</a> y crea una base de datos en la región <b>US East (Ohio)</b>. Si te deja elegir el motor, escoge <b>libSQL</b>. Copia su dirección y crea una llave (<i>token</i>) para leer y escribir.</li>
    <li><b>Pásala a Netlify.</b> En la configuración del proyecto abre <b>Environment variables</b> y agrega estas tres:${variables([
      ["TURSO_DATABASE_URL", "La dirección de la base: empieza por libsql://"],
      ["TURSO_AUTH_TOKEN", "La llave. Márcala como secreta y no la pegues en ningún otro lado."],
      CODIGO(),
    ])}</li>
    <li><b>Vuelve a publicar</b> la página, para que lea las variables.</li>
    <li><b>Abre esta dirección otra vez</b> y crea la cuenta de administración con ese código.</li></ol>`, true)
}

function verInstalar({ pideCodigo, hayCodigo }) {
  if (!hayCodigo) {
    return puerta("Falta el código de instalación", "Evita que otra persona cree la primera cuenta antes que tú. Agrega esta variable donde está publicada la página (en Netlify, <b>Environment variables</b>), vuelve a publicar y abre esta dirección otra vez.", variables([CODIGO()]), true)
  }
  puerta("Crea la primera cuenta", "Es la de administración: desde ella invitas al resto del equipo.", `<form>${campo("nombre", "Tu nombre", { extra: 'autocomplete="name" maxlength="60" required' })}${campo("correo", "Correo", { tipo: "email", extra: 'autocomplete="username" required' })}
    ${campo("clave", "Clave", { tipo: "password", nota: "Mínimo 10 caracteres. Tres o cuatro palabras sueltas funcionan muy bien.", extra: 'autocomplete="new-password" required' })}
    ${pideCodigo ? campo("codigo", "Código de instalación", { nota: "El que pusiste en la variable CODIGO_INSTALACION. Si estás en tu equipo, aparece en la ventana donde corre el servidor.", extra: 'autocomplete="off" required' }) : ""}${pieFormulario("Crear cuenta y abrir el panel")}</form>`)
  const f = $("form", app)
  f.elements.nombre.focus()
  formulario(f, async (v) => {
    abrir((await pedir("POST", "staff/instalar", v)).usuario)
    aviso("Listo. El inventario publicado ya está en la base de datos.")
  })
}

async function verEnlace(enlace) {
  try {
    const r = await pedir("POST", "cuenta/enlace/ver", { enlace })
    puerta(`Hola, ${esc(r.nombre.split(" ")[0])}`, `${r.nueva ? "Te invitaron al panel. Elige la clave" : "Elige la clave nueva"} de <b>${esc(r.correo)}</b>.`,
      `<form><input type="hidden" autocomplete="username" value="${esc(r.correo)}">${campo("clave", "Clave", { tipo: "password", nota: `Mínimo ${r.staff ? 10 : 8} caracteres. Tres o cuatro palabras sueltas funcionan muy bien.`, extra: 'autocomplete="new-password" required' })}${pieFormulario("Guardar y entrar")}</form>`)
    const f = $("form", app)
    f.elements.clave.focus()
    formulario(f, async (v) => {
      const { usuario: u } = await pedir("POST", "cuenta/enlace", { enlace, clave: v.clave })
      history.replaceState(null, "", location.pathname)
      abrir(u)
    })
  } catch (e) {
    history.replaceState(null, "", location.pathname)
    verEntrar(e.message)
  }
}

function verCliente(u) {
  puerta("Esta cuenta es de cliente", `Entraste como <b>${esc(u.correo)}</b>. Para ver tus pedidos abre tu cuenta en la tienda. Si trabajas aquí, pídele a administración que te cambie el rol.`,
    `<div class="st-acciones"><button type="button" class="ac-btn ac-btn-line" data-otra>Entrar con otra cuenta</button><a class="ac-btn ac-btn-solid" href="../#cuenta">Ir a mi cuenta</a></div>`)
  $("[data-otra]", app).onclick = async () => {
    await pedir("POST", "cuenta/salir").catch(() => {})
    verEntrar()
  }
}

/* ------------------------------------------------------------- armazón */

function abrir(u) {
  usuario = u
  // la tienda usa esta marca para saber si vale la pena preguntar por la sesión
  try { localStorage.setItem("ac-sesion", "1") } catch {}
  if (u.rol === "cliente") return verCliente(u)
  app.innerHTML = `<a class="ac-sr st-saltar" href="#pagina">Saltar al contenido</a><div class="st" data-plegada="${guardado("st-plegada", false)}" data-abierta="false">
    <div class="st-velo" data-cerrar-menu></div>
    <aside class="st-lado" id="lado" aria-label="Secciones del panel">
      <div class="st-marca"><a href="#/" title="Codex Hobby Center">${logo({ tam: 34 })}<span><b>CODEX</b><small>Panel de staff</small></span></a><button type="button" class="ac-icon st-solo-movil" data-cerrar-menu aria-label="Cerrar menú">${icono("cerrar")}</button></div>
      <nav class="st-nav">${GRUPOS.map(([titulo, ids]) => {
        const van = ids.filter((id) => puede(SECCIONES[id].permiso))
        return van.length ? `<div>${titulo ? `<h2>${titulo}</h2>` : ""}<ul>${van.map((id) => `<li><a href="#/${id}" data-seccion="${id}" title="${SECCIONES[id].nombre}">${icono(id, 18)}<span>${SECCIONES[id].nombre}</span><b class="st-cuenta" data-cuenta="${id}" hidden></b></a></li>`).join("")}</ul></div>` : ""
      }).join("")}</nav>
      <div class="st-lado-pie"><p class="st-precios" id="precios" hidden></p>
        <div class="st-yo"><span class="st-inicial" aria-hidden="true">${esc([...u.nombre][0].toUpperCase())}</span><span class="st-yo-nombre"><b>${esc(u.nombre)}</b><small>${esc(u.rolNombre)}</small></span>
        <button type="button" class="ac-icon" data-salir aria-label="Cerrar sesión" title="Cerrar sesión">${icono("salir", 16)}</button>
        <button type="button" class="ac-icon st-solo-ancho" data-plegar></button></div></div>
    </aside>
    <div class="st-cuerpo">
      <header class="st-cab"><button type="button" class="ac-icon st-solo-movil" data-abrir-menu aria-label="Abrir menú" aria-controls="lado">${icono("menu")}</button>
        <p class="st-miga"><span>Codex</span><i aria-hidden="true">/</i><b id="miga"></b></p>
        <div class="st-buscar" role="search"><label class="ac-sr" for="buscar">Buscar cartas, pedidos o clientes</label>${icono("buscar", 16)}<input id="buscar" type="search" placeholder="Buscar carta, pedido o cliente" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="hallazgos" aria-autocomplete="list"><kbd aria-hidden="true">/</kbd><div class="st-hallazgos" id="hallazgos" role="listbox" aria-label="Resultados" hidden></div></div>
        <button type="button" class="ac-icon" data-tema></button><a class="ac-btn ac-btn-line ac-btn-sm st-ir-tienda" href="../" target="_blank" rel="noopener" title="Abrir la tienda en otra pestaña">${icono("tienda", 14)}<span>Tienda</span></a></header>
      ${demo ? '<p class="st-demo">Datos de ejemplo: estas ventas y estos clientes son inventados. Nada de lo que hagas aquí toca la tienda de verdad.</p>' : ""}
      <main class="st-pagina" id="pagina" tabindex="-1"></main>
    </div></div>`
  tema(raiz.dataset.theme)
  plegar(guardado("st-plegada", false))
  conectarArmazon()
  navegar()
  contar()
}

const armazon = () => $(".st", app)
function plegar(si) {
  armazon().dataset.plegada = si
  const b = $("[data-plegar]", app)
  b.innerHTML = icono(si ? "desplegar" : "plegar", 16)
  b.setAttribute("aria-label", si ? "Desplegar el menú" : "Plegar el menú")
  b.setAttribute("aria-expanded", String(!si))
}
function menu(si) {
  armazon().dataset.abierta = si
  $(".st-cuerpo", app).inert = si
  ;(si ? $(".st-nav a", app) : $("[data-abrir-menu]", app)).focus()
}

function conectarArmazon() {
  app.onclick = async (e) => {
    const b = e.target.closest("button, a, [data-cerrar-menu]")
    if (!b) return
    if (b.matches("[data-plegar]")) {
      const si = armazon().dataset.plegada !== "true"
      guardar("st-plegada", si)
      plegar(si)
    } else if (b.matches("[data-abrir-menu]")) menu(true)
    else if (b.matches("[data-cerrar-menu]")) menu(false)
    else if (b.matches("[data-tema]")) {
      const t = raiz.dataset.theme === "dark" ? "light" : "dark"
      guardar("ac-tema", t)
      tema(t)
    } else if (b.matches("[data-salir]")) {
      await pedir("POST", "cuenta/salir").catch(() => {})
      try { localStorage.removeItem("ac-sesion") } catch {}
      verEntrar()
    }
  }
  conectarBuscador()
}

/* ------------------------------------------------------------ secciones */

/** #/pedidos/123?estado=pagado → { seccion, partes: ["123"], filtros } */
function leerDireccion() {
  const [ruta, consulta = ""] = location.hash.replace(/^#\/?/, "").split("?"), partes = ruta.split("/").filter(Boolean).map(decodeURIComponent)
  return { seccion: partes[0] || "", partes: partes.slice(1), filtros: new URLSearchParams(consulta) }
}

let turno = 0
async function navegar() {
  if (!usuario || usuario.rol === "cliente" || !armazon()) return
  const d = leerDireccion(), pedida = SECCIONES[d.seccion], id = pedida && puede(pedida.permiso) ? d.seccion : primera(), s = SECCIONES[id], mio = ++turno
  if (armazon().dataset.abierta === "true") menu(false)
  // la misma sección con otros filtros o abriendo una ficha: no se vuelve a armar
  if (actual && actual.id === id && actual.vista && actual.vista.cambiar && actual.vista.cambiar(d) !== false) return
  if (actual && actual.vista && actual.vista.cerrar) actual.vista.cerrar()
  actual = { id, vista: null }
  document.title = `${s.nombre} · Codex Hobby Center`
  $("#miga").textContent = s.nombre
  for (const a of $$("[data-seccion]", app)) a.dataset.seccion === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")
  const pagina = $("#pagina")
  pagina.innerHTML = cargando()
  scrollTo(0, 0)
  try {
    const modulo = await s.cargar()
    if (mio !== turno) return
    pagina.innerHTML = ""
    actual.vista = modulo.montar(pagina, { ...d, usuario, puede, demo, contar, filtrar }) || {}
  } catch (e) {
    console.error(e)
    if (mio === turno) pagina.innerHTML = `<div class="st-vacio"><h3>No pudimos abrir esta parte del panel.</h3><p>Revisa tu conexión y vuelve a cargar la página.</p></div>`
  }
}
/** Deja los filtros de la sección en la dirección, para volver a ellos o compartirlos. */
function filtrar(cambios, partes = []) {
  const { seccion } = leerDireccion(), q = new URLSearchParams()
  for (const [k, v] of Object.entries(cambios)) if (v) q.set(k, v)
  history.replaceState(null, "", "#/" + [seccion || (actual && actual.id), ...partes].map(encodeURIComponent).join("/") + (q.size ? "?" + q : ""))
}
addEventListener("hashchange", () => {
  const enlace = /^#enlace=([\w-]{20,100})$/.exec(location.hash)
  if (enlace) verEnlace(enlace[1])
  else navegar()
})

/* ----------------------------------------------------------- pendientes */

async function contar() {
  if (!usuario || !puede("pedidos") || !armazon()) return
  try {
    const r = await pedir("GET", "staff/contadores"), b = $('[data-cuenta="pedidos"]', app)
    if (!b) return
    b.hidden = !r.porAtender
    b.textContent = r.porAtender
    b.title = cuantas(r.porAtender, "pedido esperando pago o por preparar", "pedidos esperando pago o por preparar")
    document.title = document.title.replace(/^\(\d+\) /, "")
    if (r.porAtender) document.title = `(${r.porAtender}) ${document.title}`
    if (contadores.ultimo && r.ultimo > contadores.ultimo) {
      aviso("Llegó un pedido nuevo.", { accion: "Ver", hacer: () => (location.hash = "#/pedidos?estado=pendiente") })
      if (actual && actual.vista && actual.vista.novedad) actual.vista.novedad()
    }
    contadores = r
    const p = $("#precios")
    p.hidden = false
    p.innerHTML = `<span>Precios del ${esc(fecha(r.precios))}</span><b>Dólar a ${esc(dinero(r.trm))}</b>`
  } catch {}
}
setInterval(() => document.visibilityState === "visible" && contar(), 90000)
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && contar())

/* ------------------------------------------------------------- buscador */

function conectarBuscador() {
  const input = $("#buscar"), lista = $("#hallazgos")
  let marcado = -1, vuelta = 0
  const cerrar = () => {
    lista.hidden = true
    marcado = -1
    input.setAttribute("aria-expanded", "false")
    input.removeAttribute("aria-activedescendant")
  }
  const marcar = (k) => {
    const op = $$("[role=option]", lista)
    if (!op.length) return
    marcado = (k + op.length) % op.length
    op.forEach((o, i) => o.setAttribute("aria-selected", String(i === marcado)))
    op[marcado].scrollIntoView({ block: "nearest" })
    input.setAttribute("aria-activedescendant", op[marcado].id)
  }
  const buscar = pausa(async () => {
    const q = input.value.trim(), mio = ++vuelta, e = encodeURIComponent(q)
    if (q.length < 2) return cerrar()
    const pedirSi = (permiso, ruta) => (puede(permiso) ? pedir("GET", ruta).catch(() => null) : null)
    const [cartas, pedidos, clientes] = await Promise.all([pedirSi("inventario", `staff/inventario?ver=todo&orden=nombre&q=${e}`), pedirSi("pedidos", `staff/pedidos?q=${e}`), pedirSi("clientes", `staff/clientes?q=${e}`)])
    if (mio !== vuelta || document.activeElement !== input) return
    let n = 0
    const opcion = (href, dentro) => `<a role="option" id="hallazgo-${n++}" aria-selected="false" tabindex="-1" href="${href}">${dentro}</a>`
    const grupo = (titulo, r, filas, ver) => (filas.length ? `<div role="group" aria-label="${titulo}"><h3>${titulo}</h3>${filas.join("")}${r.total > filas.length ? opcion(ver, `<span class="st-ver-todo">Ver ${cuantas(r.total, "resultado", "resultados")}</span>`) : ""}</div>` : "")
    lista.innerHTML =
      (cartas ? grupo("Cartas", cartas, cartas.filas.slice(0, 5).map((x) => opcion(`#/inventario/${encodeURIComponent(x.clave)}`, `${imagen(x.id, "small", x.img)}<span><b>${esc(x.n)}</b><small>${esc(x.s.toUpperCase())} ${esc(x.cn)}${x.f === "n" ? "" : " · Foil"} · ${x.q ? cuantas(x.q, "copia", "copias") : "agotada"}</small></span><span>${dinero(x.precio)}</span>`)), `#/inventario?ver=todo&q=${e}`) : "") +
      (pedidos ? grupo("Pedidos", pedidos, pedidos.pedidos.slice(0, 3).map((p) => opcion(`#/pedidos/${p.id}`, `<span><b>#${p.numero} · ${esc(p.nombre)}</b><small>${cuantas(p.copias, "carta", "cartas")}</small></span>${estado(p.estado)}`)), `#/pedidos?q=${e}`) : "") +
      (clientes ? grupo("Clientes", clientes, clientes.clientes.slice(0, 3).map((c) => opcion(`#/clientes/${encodeURIComponent(c.id)}`, `<span><b>${esc(c.nombre)}</b><small>${esc(c.correo || c.celular)}</small></span><span>${dinero(c.comprado)}</span>`)), `#/clientes?q=${e}`) : "") ||
      `<p>Nada con «${esc(q)}».</p>`
    lista.hidden = false
    marcado = -1
    input.setAttribute("aria-expanded", "true")
  }, 240)
  input.addEventListener("input", buscar)
  input.addEventListener("focus", () => input.value.trim().length > 1 && buscar())
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      marcar(marcado < 0 && e.key === "ArrowUp" ? -1 : marcado + (e.key === "ArrowDown" ? 1 : -1))
    } else if (e.key === "Enter" && !lista.hidden) {
      const op = $$("[role=option]", lista)
      ;(op[marcado] || op[0])?.click()
    } else if (e.key === "Escape") {
      if (!lista.hidden) e.stopPropagation()
      cerrar()
    }
  })
  lista.addEventListener("mousedown", (e) => e.preventDefault())
  lista.addEventListener("click", (e) => {
    if (!e.target.closest("a")) return
    cerrar()
    input.value = ""
    input.blur()
  })
  input.addEventListener("blur", () => setTimeout(cerrar, 120))
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && armazon()?.dataset.abierta === "true") menu(false)
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input, textarea, select, [contenteditable]")) return
  const b = $("#buscar")
  if (!b) return
  e.preventDefault()
  b.focus()
})

/* ------------------------------------------------------------- arranque */

app.addEventListener("click", (e) => {
  const b = e.target.closest(".st-puerta [data-copiar]")
  if (b) copiar(b.dataset.copiar, "Copiado. Pégalo en Netlify.")
})
cuandoCierreSesion((mensaje) => usuario && verEntrar(mensaje))

async function arrancar() {
  const enlace = /^#enlace=([\w-]{20,100})$/.exec(location.hash)
  if (enlace) return verEnlace(enlace[1])
  try {
    const r = await pedir("GET", "staff/inicio")
    demo = r.demo
    if (!r.instalada) return verInstalar(r)
    r.usuario ? abrir(r.usuario) : verEntrar()
  } catch (e) {
    if (e.codigo === "sin-base") return verSinBase()
    puerta("No pudimos abrir el panel", e.estado === 404 || e.codigo === "servidor" ? "Aquí solo están las páginas, sin el servidor. En tu equipo, ábrelo con <code>npm run dev</code>." : esc(e.message), `<div class="st-acciones"><button type="button" class="ac-btn ac-btn-solid" data-otra-vez>Intentar de nuevo</button></div>`)
    $("[data-otra-vez]", app).onclick = () => location.reload()
  }
}
arrancar().catch(fallo)
