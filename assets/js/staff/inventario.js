// Codex Hobby Center — el inventario: buscar cartas, mover copias, fijar precios y ver qué ha cambiado.

import { $, $$, M, aviso, campo, cargando, cuantas, dinero, errorDe, esc, fallo, fecha, fechaHora, formulario, icono, imagen, numero, paginas, pausa, pedir, pieFormulario, vacio, ventana, version } from "./ui.js"

const VISTAS = [["hay", "Disponibles"], ["agotadas", "Agotadas"], ["foil", "Foil"], ["fijo", "Con precio fijo"], ["sinprecio", "Sin precio de mercado"], ["todo", "Todo"]]
const ORDENES = [["nuevas", "Las más nuevas"], ["nombre", "Por nombre"], ["precio", "Mayor precio"], ["valor", "Mayor valor en caja"], ["copias", "Más copias"]]
const TIPOS = { entrada: "Entraron", venta: "Venta", devolucion: "Volvieron", ajuste: "Ajuste" }

export function montar(el, { filtros, partes, filtrar, puede }) {
  const f = { ver: "hay", q: "", edicion: "", orden: "", pagina: 1 }
  let r = null, ficha = null, vuelta = 0
  const leer = (q) => Object.assign(f, { ver: q.get("ver") || "hay", q: q.get("q") || "", edicion: q.get("edicion") || "", orden: q.get("orden") || "", pagina: +q.get("pagina") || 1 })
  leer(filtros)
  el.innerHTML = `<header class="st-titulo"><div><h1>Inventario</h1><p id="cuenta">Lo que hay en la tienda, a precio de venta.</p></div>
      <div class="st-titulo-fin"><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-movimientos>${icono("reloj", 15)}Movimientos</button><a class="ac-btn ac-btn-line ac-btn-sm" href="/api/staff/inventario.csv" download>${icono("bajar", 15)}Exportar</a>${puede("cargar") ? `<a class="ac-btn ac-btn-solid ac-btn-sm" href="#/cargar">${icono("cargar", 15)}Cargar cartas</a>` : ""}</div></header>
    <div class="st-filtros"><div class="st-pestanas" role="group" aria-label="Qué cartas">${VISTAS.map(([id, t]) => `<button type="button" data-vista="${id}">${t}</button>`).join("")}</div>
      <input class="ac-field" type="search" id="q" placeholder="Nombre en inglés o español, edición o número" aria-label="Buscar en el inventario" value="${esc(f.q)}">
      <span class="ac-select"><select id="edicion" aria-label="Edición"><option value="">Todas las ediciones</option></select></span>
      <span class="ac-select"><select id="orden" aria-label="Orden"><option value="">Orden: automático</option>${ORDENES.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></span></div>
    <div id="lista" style="display:flex;flex-direction:column;gap:14px">${cargando("Abriendo el inventario…")}</div>`
  const lista = $("#lista", el)
  $("#orden", el).value = f.orden

  pedir("GET", "staff/ediciones").then(({ ediciones }) => {
    $("#edicion", el).innerHTML += ediciones.map((e) => `<option value="${esc(e.s)}">${esc(e.n)} (${numero(e.copias)})</option>`).join("")
    $("#edicion", el).value = f.edicion
  }, () => {})

  async function traer() {
    const mio = ++vuelta
    lista.style.opacity = r ? ".55" : ""
    try {
      const nuevo = await pedir("GET", "staff/inventario?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v)))
      if (mio !== vuelta) return
      r = nuevo
      pintar()
    } catch (e) {
      if (mio === vuelta) lista.innerHTML = errorDe(e)
    }
    lista.style.opacity = ""
  }
  const precio = (x) => `<b>${dinero(x.precio)}</b>${x.fijo ? "<small>precio fijo</small>" : x.sinPrecio ? "<small>mínimo por rareza</small>" : ""}`
  function pintar() {
    for (const b of $$("[data-vista]", el)) b.setAttribute("aria-pressed", String(b.dataset.vista === f.ver))
    $("#cuenta", el).textContent = `${cuantas(r.copias, "copia", "copias")} de ${cuantas(r.total, "carta distinta", "cartas distintas")}, por ${dinero(r.valor)} a precio de venta.`
    lista.innerHTML = r.filas.length
      ? `<div class="st-tabla-caja"><table class="st-tabla st-plegable"><thead><tr><th scope="col">Carta</th><th scope="col">Versión</th><th scope="col" class="der">Copias</th><th scope="col" class="der">Precio</th><th scope="col"><span class="ac-sr">Acciones</span></th></tr></thead><tbody>
        ${r.filas.map((x) => `<tr data-clave="${esc(x.clave)}" data-abrir${x.q ? "" : ' class="st-cansada"'}><td><span class="st-carta">${imagen(x.id, "small", x.img)}<span><a href="#/inventario/${encodeURIComponent(x.clave)}"><b>${esc(x.n)}</b></a><small>${esc([x.es, x.sn + " " + x.cn].filter(Boolean).join(" · "))}</small></span></span></td><td>${esc(version(x))}<small>${M.rarezas[x.r]}</small></td><td class="der" data-t="Copias"><b>${numero(x.q)}</b></td><td class="der">${precio(x)}</td><td class="der"><span class="st-fila-acciones"><button type="button" class="ac-icon" data-mas1 aria-label="Sumar una copia de ${esc(x.n)}" title="Entró una copia">${icono("mas", 15)}</button><button type="button" class="ac-icon" data-ficha="mover" aria-label="Mover copias de ${esc(x.n)}" title="Mover copias o cambiar precio">${icono("mano", 15)}</button></span></td></tr>`).join("")}</tbody></table></div>
        <div class="st-pie-lista"><span>${cuantas(r.total, "carta", "cartas")}</span>${paginas(r.pagina, r.paginas)}</div>`
      : f.q || f.edicion || f.ver !== "hay"
        ? vacio("No hay cartas así.", f.ver === "hay" && f.q ? "Puede que esté agotada: mira en «Todo»." : "Prueba con otra búsqueda o quita los filtros.", f.ver !== "todo" ? '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-vista="todo">Buscar en todo</button>' : "")
        : vacio("El inventario está vacío.", "Sube tus primeras cartas con la cámara, a mano o desde un archivo.", puede("cargar") ? '<a class="ac-btn ac-btn-solid ac-btn-sm" href="#/cargar">Cargar cartas</a>' : "")
  }
  const anotar = (partes = []) => filtrar({ ver: f.ver === "hay" ? "" : f.ver, q: f.q, edicion: f.edicion, orden: f.orden, pagina: f.pagina > 1 ? f.pagina : "" }, partes)
  const aplicar = (c) => {
    Object.assign(f, { pagina: 1 }, c)
    anotar()
    traer()
  }
  /** Pone la fila nueva en la lista sin volver a pedirla entera. */
  const cambio = (fila) => {
    const i = r ? r.filas.findIndex((x) => x.clave === fila.clave) : -1
    if (i >= 0) {
      r.filas[i] = fila
      pintar()
    }
  }

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button, tr[data-clave]")
    if (!b) return
    const clave = b.closest("tr")?.dataset.clave
    if (b.dataset.vista !== undefined) aplicar({ ver: b.dataset.vista })
    else if (b.dataset.pagina) {
      aplicar({ pagina: +b.dataset.pagina })
      scrollTo({ top: 0 })
    } else if (b.matches("[data-movimientos]")) verMovimientos()
    else if (b.matches("[data-reintentar]")) traer()
    else if (b.matches("[data-mas1]")) {
      b.disabled = true
      try {
        const { fila } = await pedir("POST", `staff/productos/${encodeURIComponent(clave)}/mover`, { tipo: "entrada", cantidad: 1 })
        cambio(fila)
        aviso(`${fila.n}: ahora hay ${cuantas(fila.q, "copia", "copias")}.`, {
          accion: "Deshacer",
          hacer: () => pedir("POST", `staff/productos/${encodeURIComponent(clave)}/mover`, { tipo: "ajuste", cantidad: -1, motivo: "Se deshizo la entrada" }).then((x) => cambio(x.fila), fallo),
        })
      } catch (er) {
        fallo(er)
        b.disabled = false
      }
    } else if (clave && !e.target.closest("a")) abrir(clave)
  })
  $("#q", el).addEventListener("input", pausa((e) => aplicar({ q: e.target.value.trim() })))
  for (const id of ["edicion", "orden"]) $("#" + id, el).addEventListener("change", (e) => aplicar({ [id]: e.target.value }))

  async function abrir(clave) {
    if (ficha) ficha.cerrar()
    try {
      const fila = (r && r.filas.find((x) => x.clave === clave)) || (await pedir("GET", "staff/productos/" + encodeURIComponent(clave))).fila
      anotar([clave])
      ficha = verCarta(fila, {
        alCambiar: cambio,
        alCerrar() {
          ficha = null
          anotar()
        },
      })
    } catch (e) {
      anotar()
      fallo(e)
    }
  }
  traer()
  if (partes[0]) abrir(partes[0])
  return {
    cerrar: () => ficha && ficha.cerrar(),
    cambiar(d) {
      if (d.partes[0]) return void abrir(d.partes[0])
      if (ficha) ficha.cerrar()
      leer(d.filtros)
      for (const id of ["q", "edicion", "orden"]) $("#" + id, el).value = f[id]
      traer()
    },
  }
}

/* ------------------------------------------------------- una carta */

function verCarta(x, { alCambiar, alCerrar }) {
  let porCambio = true
  const base = `staff/productos/${encodeURIComponent(x.clave)}/`
  const d = ventana({
    titulo: esc(x.n), etiqueta: esc(x.es || x.sn), ancho: 560, lateral: true, alCerrar: () => porCambio && alCerrar(),
    cuerpo: `<div style="display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;align-items:start">${imagen(x.id, "normal", x.img).replace("<img ", '<img style="width:100%;border-radius:8px" ')}<dl class="st-datos" id="datos" style="grid-template-columns:1fr"></dl></div>
      <section class="st-bloque"><h3>Mover copias</h3><form id="mover">
        <div class="ac-seg" role="radiogroup" aria-label="Qué pasó">${[["entrada", "Entraron"], ["salida", "Salieron"], ["devolucion", "Devolución"]].map(([v, t], i) => `<button type="button" role="radio" data-tipo="${v}" aria-checked="${!i}" aria-pressed="${!i}">${t}</button>`).join("")}</div>
        <div class="st-campos-2">${campo("cantidad", "Cuántas copias", { valor: 1, tipo: "number", extra: 'min="1" max="9999" inputmode="numeric"', pre: "mover" })}${campo("motivo", "Motivo", { opcional: true, extra: 'maxlength="120" list="motivos"', pre: "mover" })}</div><datalist id="motivos"></datalist>${pieFormulario("Guardar")}</form>
        <p class="ac-campo-nota">Las ventas no se anotan aquí: salen solas con cada pedido.</p></section>
      <section class="st-bloque"><h3>Precio</h3><form id="precio">${campo("precio", "Precio fijo en pesos", { valor: x.fijo || "", opcional: true, nota: "Manda sobre el del mercado. Déjalo vacío para volver al automático.", extra: 'inputmode="numeric"', pre: "precio" })}${pieFormulario("Guardar precio")}</form></section>
      <section class="st-bloque"><h3>Últimos movimientos</h3><div id="movs">${cargando()}</div></section>`,
  })
  $("h2", d).focus()
  let tipo = "entrada"
  const MOTIVOS = { entrada: ["Compra a un cliente", "Cajas abiertas"], salida: ["Conteo de la caja", "Venta por fuera de la tienda", "Carta dañada", "Uso propio"], devolucion: ["La devolvió un cliente"] }
  const elegir = (t) => {
    tipo = t
    for (const b of $$("[data-tipo]", d)) {
      b.setAttribute("aria-checked", String(b.dataset.tipo === t))
      b.setAttribute("aria-pressed", String(b.dataset.tipo === t))
    }
    $("#motivos", d).innerHTML = MOTIVOS[t].map((m) => `<option value="${m}">`).join("")
    $("label[for=mover-motivo]", d).innerHTML = t === "salida" ? "Motivo" : "Motivo <i>(opcional)</i>"
  }
  const pintar = () => {
    $("#datos", d).innerHTML = `<div><dt>Copias</dt><dd style="font-size:22px">${numero(x.q)}</dd></div><div><dt>Precio de venta</dt><dd>${dinero(x.precio)}${x.fijo ? " · fijo" : x.sinPrecio ? " · mínimo por rareza" : ""}</dd></div><div><dt>Versión</dt><dd>${esc(version(x))}</dd></div><div><dt>Edición</dt><dd>${esc(x.sn)} · ${esc(x.cn)} · ${M.rarezas[x.r]}</dd></div>${x.ad ? `<div><dt>Entró el</dt><dd>${fecha(x.ad)}</dd></div>` : ""}`
  }
  const movimientos = async () => {
    try {
      const m = await pedir("GET", "staff/movimientos?clave=" + encodeURIComponent(x.clave))
      $("#movs", d).innerHTML = m.filas.length ? tablaMovimientos(m.filas, false) : '<p class="st-texto">Sin movimientos desde que se conectó la base de datos.</p>'
    } catch (e) {
      $("#movs", d).innerHTML = `<p class="st-texto">${esc(e.message)}</p>`
    }
  }
  const puso = (r) => {
    x = r.fila
    pintar()
    alCambiar(x)
    movimientos()
  }
  elegir("entrada")
  pintar()
  movimientos()
  d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tipo]")
    if (b) elegir(b.dataset.tipo)
  })
  const mover = $("#mover", d)
  formulario(mover, async (v) => {
    const n = Math.abs(parseInt(v.cantidad, 10)) || 0
    puso(await pedir("POST", base + "mover", { tipo: tipo === "salida" ? "ajuste" : tipo, cantidad: tipo === "salida" ? -n : n, motivo: v.motivo }))
    mover.elements.cantidad.value = 1
    mover.elements.motivo.value = ""
    aviso(`Ahora hay ${cuantas(x.q, "copia", "copias")}.`)
  })
  formulario($("#precio", d), async (v) => {
    puso(await pedir("POST", base + "precio", { precio: v.precio.replace(/[$.\s]/g, "") || null }))
    aviso(x.fijo ? `Precio fijo: ${dinero(x.precio)}.` : `Vuelve al precio automático: ${dinero(x.precio)}.`)
  })
  return {
    cerrar() {
      porCambio = false
      d.close()
    },
  }
}

/* ------------------------------------------------------- movimientos */

const signo = (n) => (n > 0 ? "+" : "−") + numero(Math.abs(n))
function tablaMovimientos(filas, conCarta = true) {
  return `<div class="st-tabla-grafica"><table class="st-tabla"><thead><tr><th scope="col">${conCarta ? "Carta" : "Qué pasó"}</th><th scope="col">Cuándo</th><th scope="col" class="der">Copias</th></tr></thead><tbody>${filas.map((m) => {
    const que = [m.numero ? `Pedido #${m.numero}` : "", m.motivo].filter(Boolean).join(" · ")
    return `<tr><td>${conCarta ? `<b>${esc(m.n)}</b><small>${esc(m.det)}${m.f === "n" ? "" : " · " + M.acabados[m.f]} · ${TIPOS[m.tipo]}${que ? " · " + esc(que) : ""}</small>` : `<b>${TIPOS[m.tipo]}</b>${que ? `<small>${esc(que)}</small>` : ""}`}</td><td>${fechaHora(m.fecha)}<small>${esc(m.quien || "")}</small></td><td class="der"><b>${signo(m.cantidad)}</b></td></tr>`
  }).join("")}</tbody></table></div>`
}
function verMovimientos() {
  const d = ventana({ titulo: "Movimientos", etiqueta: "Todo lo que cambió las copias", ancho: 680, cuerpo: cargando() }), cuerpo = $(".st-ventana-cuerpo", d)
  const traer = async (p) => {
    try {
      const r = await pedir("GET", "staff/movimientos?pagina=" + p)
      cuerpo.innerHTML = r.filas.length ? tablaMovimientos(r.filas).replace("st-tabla-grafica", "") + paginas(r.pagina, r.paginas) : vacio("Todavía no hay movimientos.", "Aquí quedan las cargas, las ventas y los ajustes: qué, cuánto, quién y cuándo.")
    } catch (e) {
      cuerpo.innerHTML = errorDe(e)
    }
  }
  d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pagina], [data-reintentar]")
    if (b) traer(+b.dataset.pagina || 1)
  })
  traer(1)
}
