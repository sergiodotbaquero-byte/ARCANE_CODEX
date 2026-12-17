// Codex Hobby Center — los pedidos: la lista, la ficha de cada uno y su paso de un estado al siguiente.

import { $, $$, CFG, ESTADOS, aviso, campo, cargando, columna, confirmar, copiar, cuantas, dinero, errorDe, esc, estado, fallo, fechaHora, formulario, icono, imagen, numero, paginas, pausa, pedir, pieFormulario, vacio, ventana, whatsapp } from "./ui.js"

const VISTAS = [["abiertos", "En curso"], ["pendiente", "Esperando pago"], ["preparar", "Por preparar"], ["enviado", "Enviados"], ["listo", "Listos"], ["entregado", "Entregados"], ["cancelado", "Cancelados"], ["", "Todos"]]
const SUMAN = { abiertos: ["pendiente", "pagado", "preparando", "enviado", "listo"], preparar: ["pagado", "preparando"] }

// lo que hace cada paso, dicho como una acción
const PASOS = { pagado: "Marcar como pagado", preparando: "Empezar a preparar", enviado: "Marcar como enviado", listo: "Ya está listo para entregar", entregado: "Marcar como entregado", cancelado: "Cancelar pedido" }
const ORDEN = ["pendiente", "pagado", "preparando", "enviado", "listo", "entregado"]

/** El total con el envío, o null si el envío todavía está por confirmar. */
const total = (p) => (p.costoEnvio == null ? null : p.subtotal + p.costoEnvio)

/** Un mensaje ya escrito para avisarle al cliente en qué va su pedido. */
function mensaje(p) {
  const hola = `Hola ${p.nombre.split(" ")[0]}, te escribimos de ${CFG.tienda}`, n = `tu pedido #${p.numero}`
  return {
    pendiente: `${hola} por ${n}. ${total(p) == null ? `Las cartas suman ${dinero(p.subtotal)} y ya te confirmamos el valor del envío.` : `El total es ${dinero(total(p))}${p.costoEnvio ? ", con el envío incluido" : ""}.`} ¿Cómo prefieres pagar?`,
    pagado: `${hola}. Recibimos el pago de ${n}, ¡gracias! Ya lo vamos a preparar.`,
    preparando: `${hola}. Estamos preparando ${n}. Te avisamos apenas salga.`,
    enviado: `${hola}. ¡${n[0].toUpperCase() + n.slice(1)} ya va en camino!${p.guia ? ` Guía: ${p.guia}.` : ""}`,
    listo: `${hola}. ${n[0].toUpperCase() + n.slice(1)} ya está listo. ¿Qué día y a qué hora te queda bien recibirlo?`,
    entregado: `${hola}. Gracias por tu compra. Si algo de ${n} no llegó como esperabas, escríbenos por aquí.`,
    cancelado: `${hola}. ${n[0].toUpperCase() + n.slice(1)} quedó cancelado. Si quieres retomarlo, escríbenos por aquí.`,
  }[p.estado]
}

export function montar(el, { filtros, partes, filtrar, contar, puede }) {
  const f = { estado: "abiertos", q: "", orden: "fecha", sentido: "desc", pagina: 1 }
  let r = null, ficha = null, vuelta = 0
  const leer = (q) => {
    const todas = q.size && !q.has("estado")
    f.estado = VISTAS.some((v) => v[0] === q.get("estado")) ? q.get("estado") : todas ? "" : "abiertos"
    f.q = q.get("q") || ""
    f.orden = q.get("orden") || "fecha"
    f.sentido = q.get("sentido") || "desc"
    f.pagina = +q.get("pagina") || 1
  }
  leer(filtros)
  el.innerHTML = `<header class="st-titulo"><div><h1>Pedidos</h1><p>Las copias se apartan cuando alguien hace el pedido y vuelven al inventario si se cancela.</p></div></header>
    <div class="st-filtros"><div class="st-pestanas" role="group" aria-label="Estado">${VISTAS.map(([id, t]) => `<button type="button" data-vista="${id}">${t}<small></small></button>`).join("")}</div>
    <input class="ac-field" type="search" id="q" placeholder="Número, cliente, celular o carta" aria-label="Buscar pedidos" value="${esc(f.q)}"></div>
    <div id="lista" style="display:flex;flex-direction:column;gap:14px">${cargando("Buscando pedidos…")}</div>`
  const lista = $("#lista", el)

  async function traer() {
    const mio = ++vuelta, q = new URLSearchParams(Object.entries(f).filter(([, v]) => v))
    lista.style.opacity = r ? ".55" : ""
    try {
      const nuevo = await pedir("GET", "staff/pedidos?" + q)
      if (mio !== vuelta) return
      r = nuevo
      pintar()
    } catch (e) {
      if (mio === vuelta) lista.innerHTML = errorDe(e)
    }
    lista.style.opacity = ""
  }
  function pintar() {
    for (const b of $$("[data-vista]", el)) {
      const id = b.dataset.vista, n = (SUMAN[id] || (id ? [id] : Object.keys(ESTADOS))).reduce((t, e) => t + (r.porEstado[e] || 0), 0)
      b.setAttribute("aria-pressed", String(id === f.estado))
      $("small", b).textContent = n || ""
    }
    const th = (id, t, clase) => columna(id, t, f.orden, f.sentido, clase)
    lista.innerHTML = r.pedidos.length
      ? `<div class="st-tabla-caja"><table class="st-tabla st-plegable"><thead><tr>${th("fecha", "Pedido")}<th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Entrega</th>${th("copias", "Cartas", "der")}${th("total", "Total", "der")}</tr></thead><tbody>
        ${r.pedidos.map((p) => `<tr data-pedido="${p.id}"><td><a href="#/pedidos/${p.id}"><b>#${p.numero}</b></a><small>${fechaHora(p.creado)}</small></td><td class="ancho">${esc(p.nombre)}<small>${esc(p.celular)}</small></td><td>${estado(p.estado)}</td><td>${p.metodo === "envio" ? `Envío${p.ciudad ? ` · ${esc(p.ciudad)}` : ""}` : "En persona"}</td><td class="der" data-t="Cartas">${numero(p.copias)}</td><td class="der"><b>${dinero(p.subtotal)}</b>${p.metodo === "envio" && p.costoEnvio == null ? "<small>envío por confirmar</small>" : p.costoEnvio ? `<small>+ envío ${dinero(p.costoEnvio)}</small>` : ""}</td></tr>`).join("")}</tbody></table></div>
        <div class="st-pie-lista"><span>${cuantas(r.total, "pedido", "pedidos")} por ${dinero(r.suma)}</span>${paginas(r.pagina, r.paginas)}</div>`
      : f.q || f.estado !== "abiertos"
        ? vacio("No hay pedidos así.", "Prueba con otro estado o con otra búsqueda.")
        : vacio("Todo está al día.", "No hay pedidos en curso. Cuando llegue uno, lo verás aquí y en el menú.")
    for (const tr of $$("tr[data-pedido]", lista)) tr.dataset.abrir = ""
  }
  const aplicar = (cambios) => {
    Object.assign(f, { pagina: 1 }, cambios)
    anotar()
    traer()
  }
  const anotar = (partes = []) => filtrar({ estado: f.estado, q: f.q, orden: f.orden === "fecha" ? "" : f.orden, sentido: f.sentido === "desc" ? "" : f.sentido, pagina: f.pagina > 1 ? f.pagina : "" }, partes)

  el.addEventListener("click", (e) => {
    const b = e.target.closest("button, tr[data-pedido]")
    if (!b) return
    if (b.dataset.vista !== undefined) aplicar({ estado: b.dataset.vista })
    else if (b.dataset.pagina) aplicar({ pagina: +b.dataset.pagina })
    else if (b.dataset.orden) aplicar({ orden: b.dataset.orden, sentido: f.orden === b.dataset.orden && f.sentido === "desc" ? "asc" : "desc" })
    else if (b.matches("[data-reintentar]")) traer()
    else if (b.dataset.pedido && !e.target.closest("a")) abrir(b.dataset.pedido)
  })
  $("#q", el).addEventListener("input", pausa((e) => aplicar({ q: e.target.value.trim(), ...(e.target.value.trim() && f.estado === "abiertos" ? { estado: "" } : {}) })))

  /* ------------------------------------------------------------ la ficha */

  async function abrir(id) {
    let p = r && r.pedidos.find((x) => x.id === id)
    if (ficha) ficha.cerrar()
    try {
      p ||= (await pedir("GET", "staff/pedidos/" + encodeURIComponent(id))).pedido
    } catch (e) {
      anotar()
      return fallo(e)
    }
    anotar([id])
    ficha = verPedido(p, {
      puede,
      alCambiar: () => (traer(), contar()),
      alCerrar() {
        ficha = null
        anotar()
      },
    })
  }

  traer()
  if (partes[0]) abrir(partes[0])
  return {
    novedad: traer,
    cerrar: () => ficha && ficha.cerrar(),
    cambiar(d) {
      if (d.partes[0]) return void abrir(d.partes[0])
      if (ficha) ficha.cerrar()
      leer(d.filtros)
      $("#q", el).value = f.q
      traer()
    },
  }
}

/** La ficha de un pedido a un lado de la pantalla. */
function verPedido(p, { alCambiar = () => {}, alCerrar = () => {}, puede = () => true } = {}) {
  // qué cartas ya se sacaron de la caja: se queda en este equipo mientras se arma el pedido
  const guarda = "st-armado-" + p.id
  let armadas = new Set()
  try { armadas = new Set(JSON.parse(localStorage.getItem(guarda)) || []) } catch {}
  let editando = false, porCambio = true
  const d = ventana({ titulo: "", ancho: 560, lateral: true, alCerrar: () => porCambio && alCerrar() })
  const cuerpo = $(".st-ventana-cuerpo", d)

  function pintar() {
    const van = p.siguientes.filter((e) => e !== "cancelado" && ORDEN.indexOf(e) > ORDEN.indexOf(p.estado)), atras = p.siguientes.find((e) => e !== "cancelado" && ORDEN.indexOf(e) < ORDEN.indexOf(p.estado))
    const alistar = ["pagado", "preparando"].includes(p.estado), envio = p.metodo === "envio", t = total(p)
    $("#ventanaTitulo", d).innerHTML = `Pedido #${p.numero}`
    cuerpo.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">${estado(p.estado)}<small style="color:var(--ac-muted)">${fechaHora(p.creado)} · ${cuantas(p.copias, "carta", "cartas")}</small></div>
      ${van.length || p.siguientes.includes("cancelado") ? `<div class="st-acciones" style="justify-content:flex-start">${van.map((e) => `<button type="button" class="ac-btn ac-btn-solid ac-btn-sm" data-pasar="${e}">${icono({ pagado: "visto", preparando: "inventario", enviado: "camion", listo: "punto", entregado: "visto" }[e], 15)}${PASOS[e]}</button>`).join("")}${p.siguientes.includes("cancelado") ? `<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-pasar="cancelado">${PASOS.cancelado}</button>` : ""}</div>` : ""}

      <section class="st-bloque"><h3>Cliente</h3>
        <dl class="st-datos"><div><dt>Nombre</dt><dd>${esc(p.nombre)}</dd></div><div><dt>Celular</dt><dd>${esc(p.celular)}</dd></div>${p.correo ? `<div><dt>Correo</dt><dd><a href="mailto:${esc(p.correo)}">${esc(p.correo)}</a></dd></div>` : ""}<div><dt>Entrega</dt><dd>${envio ? `${esc(p.direccion)}, ${esc(p.ciudad)}` : "En persona"}</dd></div>${p.notas ? `<div style="grid-column:1/-1"><dt>Dejó escrito</dt><dd style="white-space:pre-line">${esc(p.notas)}</dd></div>` : ""}</dl>
        <div class="st-acciones" style="justify-content:flex-start"><a class="ac-btn ac-btn-line ac-btn-sm" href="${esc(whatsapp(p.celular, mensaje(p)))}" target="_blank" rel="noopener">${icono("chat", 15)}Avisarle por WhatsApp</a><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-copiar-mensaje>${icono("copiar", 15)}Copiar el mensaje</button>${puede("clientes") ? `<a class="ac-btn ac-btn-line ac-btn-sm" href="#/clientes/${encodeURIComponent(p.cliente)}">${icono("clientes", 15)}Su historial</a>` : ""}</div></section>

      <section class="st-bloque"><h3>${alistar ? `Cartas por sacar · ${numero(armadas.size)} de ${numero(p.lineas.length)}` : "Cartas"}</h3>
        <ul class="st-lineas">${p.lineas.map((l) => `<li>${alistar ? `<label><input type="checkbox" data-linea="${esc(l.k)}"${armadas.has(l.k) ? " checked" : ""}>` : "<label>"}${imagen(l.k.split("|")[0], "small", l.img).replace("<img ", '<img width="38" style="border-radius:3px" ')}<span><b>${l.n} × ${esc(l.nombre)}</b><small>${esc(l.det)}</small></span></label><span>${dinero(l.precio * l.n)}</span></li>`).join("")}</ul>
        <dl class="st-cuentas"><div><dt>Cartas</dt><dd>${dinero(p.subtotal)}</dd></div>${envio ? `<div><dt>Envío</dt><dd>${p.costoEnvio == null ? "Por confirmar" : p.costoEnvio ? dinero(p.costoEnvio) : "Gratis"}</dd></div>` : ""}<div><dt>Total</dt><dd>${t == null ? `${dinero(p.subtotal)} + envío` : dinero(t)}</dd></div></dl>
        ${envio && p.estado !== "cancelado" ? (editando ? `<form data-envio class="st-campos-2">${campo("costoEnvio", "Costo del envío", { valor: p.costoEnvio ?? "", nota: "En pesos. Déjalo vacío si falta confirmarlo.", extra: 'inputmode="numeric"', pre: "envio" })}${campo("guia", "Guía o transportadora", { valor: p.guia, opcional: true, extra: 'maxlength="80"', pre: "envio" })}<div style="grid-column:1/-1">${pieFormulario("Guardar", '<button type="button" class="ac-btn ac-btn-line" data-no-editar>Cancelar</button>')}</div></form>` : `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px"><span style="color:var(--ac-muted)">${p.guia ? `Guía: <b style="color:var(--ac-ink)">${esc(p.guia)}</b>` : "Sin número de guía"}</span><button type="button" class="ac-linkbtn" data-editar>Cambiar envío o guía</button></div>`) : ""}</section>

      <section class="st-bloque"><h3>Historia</h3><ol class="st-historia">${[...p.historia].reverse().map((h) => `<li><b>${ESTADOS[h.estado]}</b><small>${fechaHora(h.fecha)}${h.quien ? ` · ${esc(h.quien)}${h.rol === "cliente" ? " (cliente)" : ""}` : ""}${h.nota ? ` · ${esc(h.nota)}` : ""}</small></li>`).join("")}</ol>
        ${atras ? `<button type="button" class="ac-linkbtn" style="align-self:flex-start" data-pasar="${atras}" data-atras>Corregir: devolver a «${ESTADOS[atras]}»</button>` : ""}</section>`
    const f = $("form[data-envio]", d)
    if (f) {
      f.elements.costoEnvio.focus()
      formulario(f, async (v) => {
        p = (await pedir("PATCH", "staff/pedidos/" + p.id, { costoEnvio: v.costoEnvio === "" ? null : v.costoEnvio.replace(/[$.\s]/g, ""), guia: v.guia })).pedido
        editando = false
        pintar()
        alCambiar()
      })
    }
  }

  async function pasar(a, nota = "", guia) {
    try {
      p = (await pedir("PATCH", "staff/pedidos/" + p.id, { estado: a, desde: p.estado, nota, guia })).pedido
      if (["enviado", "listo", "entregado", "cancelado"].includes(a)) {
        armadas.clear()
        try { localStorage.removeItem(guarda) } catch {}
      }
      pintar()
      cuerpo.scrollTop = 0
      aviso(`Pedido #${p.numero}: ${ESTADOS[p.estado].toLowerCase()}.${a === "cancelado" ? " Las copias volvieron al inventario." : ""}`)
      alCambiar()
    } catch (e) {
      if (e.codigo === "cambio") {
        p = (await pedir("GET", "staff/pedidos/" + p.id)).pedido
        pintar()
        alCambiar()
      }
      throw e
    }
  }

  d.addEventListener("click", async (e) => {
    const b = e.target.closest("button, a[href^='#/']")
    if (!b) return
    if (b.matches("a")) return cerrar()
    if (b.matches("[data-copiar-mensaje]")) return copiar(mensaje(p), "Mensaje copiado.")
    if (b.matches("[data-editar], [data-no-editar]")) {
      editando = b.matches("[data-editar]")
      return pintar()
    }
    const a = b.dataset.pasar
    if (!a) return
    if (a === "cancelado") {
      const v = ventana({ titulo: "¿Cancelar el pedido?", etiqueta: `Pedido #${p.numero}`, ancho: 460, cuerpo: `<form><p class="st-texto">${cuantas(p.copias, "carta vuelve", "cartas vuelven")} al inventario y el pedido queda cerrado. Esto no se puede deshacer.</p>${campo("nota", "Motivo", { opcional: true, nota: "Lo ve solo el equipo.", extra: 'maxlength="160"', pre: "cancelar" })}${pieFormulario("Cancelar el pedido", '<button type="button" class="ac-btn ac-btn-line" data-cerrar>Volver</button>')}</form>` })
      return formulario($("form", v), async (x) => (await pasar(a, x.nota), v.close()))
    }
    if (a === "enviado" && !b.matches("[data-atras]")) {
      const v = ventana({ titulo: "Marcar como enviado", etiqueta: `Pedido #${p.numero}`, ancho: 460, cuerpo: `<form>${campo("guia", "Guía o transportadora", { valor: p.guia, opcional: true, nota: "Sale en el mensaje para el cliente y en su cuenta.", extra: 'maxlength="80"', pre: "enviar" })}${pieFormulario("Marcar como enviado", '<button type="button" class="ac-btn ac-btn-line" data-cerrar>Volver</button>')}</form>` })
      return formulario($("form", v), async (x) => (await pasar(a, "", x.guia), v.close()))
    }
    if (b.matches("[data-atras]") && !(await confirmar({ titulo: "¿Devolver el pedido un paso?", texto: `Vuelve a «${ESTADOS[a]}».${a === "pendiente" ? " Deja de contar como venta." : ""}`, si: "Sí, devolver" }))) return
    b.disabled = true
    pasar(a).catch((er) => {
      fallo(er)
      b.disabled = false
    })
  })
  d.addEventListener("change", (e) => {
    const k = e.target.dataset.linea
    if (!k) return
    e.target.checked ? armadas.add(k) : armadas.delete(k)
    try { localStorage.setItem(guarda, JSON.stringify([...armadas])) } catch {}
    $$(".st-bloque h3", d)[1].textContent = `Cartas por sacar · ${numero(armadas.size)} de ${numero(p.lineas.length)}`
  })
  // cuando se va a otro pedido o a otra página, la dirección ya es la nueva: no hay que tocarla
  function cerrar() {
    porCambio = false
    d.close()
  }
  pintar()
  return { cerrar }
}
