// Codex Hobby Center — los clientes: el CRM de la tienda. Junta a quienes tienen cuenta y a quienes han
// pedido sin ella (se reconocen por el celular), con lo que han comprado, notas y etiquetas.

import { $, $$, aviso, cargando, cuantas, dinero, errorDe, esc, estado, fallo, fecha, fechaHora, formulario, hace, icono, numero, paginas, pausa, pedir, pieFormulario, vacio, ventana, whatsapp } from "./ui.js"

const VISTAS = [["", "Todos", "todos"], ["cuenta", "Con cuenta", "cuenta"], ["invitados", "Sin cuenta"], ["abiertos", "Con pedidos abiertos", "abiertos"]]
const ORDENES = [["ultimo", "Los más recientes"], ["comprado", "Los que más han comprado"], ["pedidos", "Los que más piden"], ["nombre", "Por nombre"]]
const SUGERIDAS = ["frecuente", "mayorista", "busca foils", "Commander", "Standard", "entrega en persona"]

export function montar(el, { filtros, partes, filtrar }) {
  const f = { ver: "", q: "", orden: "ultimo", pagina: 1 }
  let r = null, ficha = null, vuelta = 0
  const leer = (q) => Object.assign(f, { ver: q.get("ver") || "", q: q.get("q") || "", orden: q.get("orden") || "ultimo", pagina: +q.get("pagina") || 1 })
  leer(filtros)
  el.innerHTML = `<header class="st-titulo"><div><h1>Clientes</h1><p>Todas las personas que han pedido algo o tienen cuenta. Toca a alguien para ver su historial, escribirle o dejar una nota para el equipo.</p></div></header>
    <div class="st-filtros"><div class="st-pestanas" role="group" aria-label="Qué clientes">${VISTAS.map(([id, t]) => `<button type="button" data-vista="${id}">${t}<small></small></button>`).join("")}</div>
      <input class="ac-field" type="search" id="q" placeholder="Nombre, correo, celular o etiqueta" aria-label="Buscar clientes" value="${esc(f.q)}">
      <span class="ac-select"><select id="orden" aria-label="Orden">${ORDENES.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></span></div>
    <div id="lista" style="display:flex;flex-direction:column;gap:14px">${cargando("Buscando clientes…")}</div>`
  const lista = $("#lista", el)

  async function traer() {
    const mio = ++vuelta
    lista.style.opacity = r ? ".55" : ""
    $("#orden", el).value = f.orden
    try {
      const nuevo = await pedir("GET", "staff/clientes?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v)))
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
      const [id, , k] = VISTAS.find((v) => v[0] === b.dataset.vista)
      b.setAttribute("aria-pressed", String(id === f.ver))
      $("small", b).textContent = (k ? r.resumen[k] : r.resumen.todos - r.resumen.cuenta) || ""
    }
    lista.innerHTML = r.clientes.length
      ? `<div class="st-tabla-caja"><table class="st-tabla st-plegable"><thead><tr><th scope="col">Cliente</th><th scope="col">Etiquetas</th><th scope="col">Último pedido</th><th scope="col" class="der">Pedidos</th><th scope="col" class="der">Ha comprado</th></tr></thead><tbody>
        ${r.clientes.map((c) => `<tr data-cliente="${esc(c.id)}" data-abrir><td><a href="#/clientes/${encodeURIComponent(c.id)}"><b>${esc(c.nombre)}</b></a><small>${esc([c.celular, c.correo].filter(Boolean).join(" · ") || "Sin datos de contacto")}</small></td><td class="ancho"><span class="st-etiquetas">${c.cuenta ? '<span class="st-marca-chica">Con cuenta</span>' : ""}${c.etiquetas.map((t) => `<span class="st-marca-chica">${esc(t)}</span>`).join("")}${!c.activo ? '<span class="st-marca-chica">Desactivada</span>' : ""}</span></td><td data-t="Último pedido:">${c.ultimo ? hace(c.ultimo) : "Ninguno"}</td><td class="der" data-t="Pedidos">${numero(c.pedidos)}</td><td class="der"><b>${dinero(c.comprado)}</b></td></tr>`).join("")}</tbody></table></div>
        <div class="st-pie-lista"><span>${cuantas(r.total, "persona", "personas")}${r.resumen.repiten ? ` · ${cuantas(r.resumen.repiten, "ha vuelto", "han vuelto")} a comprar` : ""}</span>${paginas(r.pagina, r.paginas)}</div>`
      : f.q || f.ver
        ? vacio("Nadie coincide.", "Prueba con otro nombre o quita los filtros.")
        : vacio("Todavía no hay clientes.", "Aparecen solos cuando alguien hace un pedido o crea su cuenta en la tienda.")
  }
  const anotar = (partes = []) => filtrar({ ver: f.ver, q: f.q, orden: f.orden === "ultimo" ? "" : f.orden, pagina: f.pagina > 1 ? f.pagina : "" }, partes)
  const aplicar = (c) => {
    Object.assign(f, { pagina: 1 }, c)
    anotar()
    traer()
  }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button, tr[data-cliente]")
    if (!b) return
    if (b.dataset.vista !== undefined) aplicar({ ver: b.dataset.vista })
    else if (b.dataset.pagina) aplicar({ pagina: +b.dataset.pagina })
    else if (b.matches("[data-reintentar]")) traer()
    else if (b.dataset.cliente && !e.target.closest("a")) abrir(b.dataset.cliente)
  })
  $("#q", el).addEventListener("input", pausa((e) => aplicar({ q: e.target.value.trim() })))
  $("#orden", el).addEventListener("change", (e) => aplicar({ orden: e.target.value }))

  async function abrir(id) {
    if (ficha) ficha.cerrar()
    try {
      const datos = await pedir("GET", "staff/clientes/" + encodeURIComponent(id))
      anotar([id])
      ficha = verCliente(datos, {
        alCambiar: traer,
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
      $("#q", el).value = f.q
      traer()
    },
  }
}

function verCliente({ cliente: c, pedidos }, { alCambiar, alCerrar }) {
  let porCambio = true, etiquetas = [...c.etiquetas]
  const d = ventana({
    titulo: esc(c.nombre), etiqueta: c.cuenta ? `Cliente con cuenta desde ${fecha(c.desde)}` : "Compra sin cuenta", ancho: 560, lateral: true, alCerrar: () => porCambio && alCerrar(),
    cuerpo: `<div class="st-acciones" style="justify-content:flex-start">${c.celular ? `<a class="ac-btn ac-btn-solid ac-btn-sm" href="${esc(whatsapp(c.celular))}" target="_blank" rel="noopener">${icono("chat", 15)}Escribirle por WhatsApp</a>` : ""}${c.correo ? `<a class="ac-btn ac-btn-line ac-btn-sm" href="mailto:${esc(c.correo)}">Enviarle un correo</a>` : ""}</div>
      <dl class="st-datos"><div><dt>Ha comprado</dt><dd>${dinero(c.comprado)}</dd></div><div><dt>Cartas</dt><dd>${numero(c.copias)}</dd></div><div><dt>Pedidos</dt><dd>${numero(c.pedidos)}${c.cancelados ? ` (${cuantas(c.cancelados, "cancelado", "cancelados")})` : ""}</dd></div><div><dt>Compra promedio</dt><dd>${c.vendidos ? dinero(Math.round(c.comprado / c.vendidos)) : "—"}</dd></div>
        ${c.celular ? `<div><dt>Celular</dt><dd>${esc(c.celular)}</dd></div>` : ""}${c.correo ? `<div><dt>Correo</dt><dd>${esc(c.correo)}</dd></div>` : ""}${c.ciudad ? `<div><dt>Ciudad</dt><dd>${esc(c.ciudad)}</dd></div>` : ""}${c.cuenta ? `<div><dt>Entró a su cuenta</dt><dd>${hace(c.ingreso)}</dd></div>` : ""}</dl>
      <section class="st-bloque"><h3>Notas del equipo</h3><form>
        <div class="ac-campo"><label for="nuevaEtiqueta">Etiquetas</label><div class="st-etiquetas" id="etiquetas"></div><input class="ac-field" id="nuevaEtiqueta" maxlength="24" list="sugeridas" placeholder="Escribe una y presiona Enter" autocomplete="off"><datalist id="sugeridas">${SUGERIDAS.map((s) => `<option value="${s}">`).join("")}</datalist></div>
        <div class="ac-campo"><label for="notas">Notas</label><textarea class="ac-field ac-area" id="notas" name="notas" rows="4" maxlength="2000" placeholder="Qué mazos juega, qué cartas busca, cómo prefiere recibir…">${esc(c.notas)}</textarea><small class="ac-campo-nota">Solo las ve el equipo.</small></div>
        ${pieFormulario("Guardar")}</form></section>
      <section class="st-bloque"><h3>Pedidos</h3>${pedidos.length ? `<ul class="st-top">${pedidos.map((p) => `<li><a class="st-carta" href="#/pedidos/${p.id}"><span><b>#${p.numero} · ${cuantas(p.copias, "carta", "cartas")}</b><small>${fechaHora(p.creado)} · ${esc(p.lineas.slice(0, 2).map((l) => l.nombre).join(", "))}${p.lineas.length > 2 ? ` y ${p.lineas.length - 2} más` : ""}</small></span></a><span>${dinero(p.subtotal)}<small>${estado(p.estado)}</small></span></li>`).join("")}</ul>` : '<p class="st-texto">Todavía no ha pedido nada.</p>'}</section>`,
  })
  // al abrir una ficha interesa verla, no escribir de una vez en las etiquetas
  $("h2", d).focus()
  const caja = $("#etiquetas", d), nueva = $("#nuevaEtiqueta", d)
  const pintar = () => (caja.innerHTML = etiquetas.map((t, i) => `<button type="button" class="st-marca-chica" data-quitar="${i}" aria-label="Quitar ${esc(t)}">${esc(t)}${icono("cerrar", 11)}</button>`).join(""))
  const sumar = () => {
    const t = nueva.value.replace(/,/g, "").trim()
    if (t && !etiquetas.some((x) => x.toLowerCase() === t.toLowerCase()) && etiquetas.length < 8) etiquetas.push(t)
    nueva.value = ""
    pintar()
  }
  pintar()
  nueva.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== ",") return
    e.preventDefault()
    sumar()
  })
  caja.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quitar]")
    if (!b) return
    etiquetas.splice(+b.dataset.quitar, 1)
    pintar()
    nueva.focus()
  })
  formulario($("form", d), async (v) => {
    sumar()
    const r = await pedir("PATCH", "staff/clientes/" + encodeURIComponent(c.id), { notas: v.notas, etiquetas })
    etiquetas = r.cliente.etiquetas
    pintar()
    aviso("Notas guardadas.")
    alCambiar()
  })
  // cuando se va a otra ficha o a otra página, la dirección ya es la nueva: no hay que tocarla
  const cerrar = () => {
    porCambio = false
    d.close()
  }
  d.addEventListener("click", (e) => e.target.closest("a[href^='#/']") && cerrar())
  return { cerrar }
}
