// Codex Hobby Center — el resumen: cómo van las ventas y qué hay por atender ahora mismo.

import { $, $$, M, cargando, cuantas, dinero, errorDe, esc, estado, fecha, fechaHora, imagen, numero, pedir, vacio } from "./ui.js"
import { barras, cambio, chispita, graficaVentas, tablaVentas } from "./graficas.js"

const PERIODOS = [
  ["7d", "7 d", "Últimos 7 días", "los 7 anteriores"], ["30d", "30 d", "Últimos 30 días", "los 30 anteriores"],
  ["90d", "90 d", "Últimas 13 semanas", "las 13 anteriores"], ["12m", "12 m", "Últimos 12 meses", "los 12 anteriores"],
]
const REPARTOS = { edicion: "Edición", rareza: "Rareza", acabado: "Acabado" }
const FORMAS = { dinero, numero, porcentaje: (v) => `${numero(Math.round(v * 10) / 10)} %` }

export function montar(el, { filtros, filtrar }) {
  let periodo = PERIODOS.some((p) => p[0] === filtros.get("periodo")) ? filtros.get("periodo") : "30d", reparto = "edicion", enTabla = false, datos = null, grafica = null, vuelta = 0
  el.innerHTML = `<header class="st-titulo"><div><h1>Resumen</h1><p id="subtitulo"></p></div>
    <div class="st-rango" role="radiogroup" aria-label="Periodo" style="--n:${PERIODOS.length}">${PERIODOS.map(([id, corto, largo]) => `<button type="button" role="radio" data-periodo="${id}" aria-label="${largo}">${corto}</button>`).join("")}</div></header>
    <div id="contenido">${cargando("Sumando las ventas…")}</div>`
  const contenido = $("#contenido", el)
  contenido.style.cssText = "display:flex;flex-direction:column;gap:18px;transition:opacity .15s"

  function marcar() {
    const k = PERIODOS.findIndex((p) => p[0] === periodo)
    $(".st-rango", el).style.setProperty("--k", k)
    for (const b of $$("[data-periodo]", el)) {
      const si = b.dataset.periodo === periodo
      b.setAttribute("aria-checked", String(si))
      b.tabIndex = si ? 0 : -1
    }
    $("#subtitulo", el).textContent = `${PERIODOS[k][2]}, ${periodo === "90d" ? "comparadas" : "comparados"} con ${PERIODOS[k][3]}.`
  }
  async function traer() {
    const mio = ++vuelta
    marcar()
    // mientras llegan las cifras nuevas se queda lo que había, más tenue
    if (datos) contenido.style.opacity = ".55"
    try {
      const [r, pedidos] = await Promise.all([pedir("GET", "staff/resumen?periodo=" + periodo), pedir("GET", "staff/pedidos")])
      if (mio !== vuelta) return
      datos = { ...r, pedidos: pedidos.pedidos.slice(0, 7), totalPedidos: pedidos.total }
      pintar()
    } catch (e) {
      if (mio === vuelta) contenido.innerHTML = errorDe(e)
    }
    contenido.style.opacity = ""
  }

  function pintar() {
    const a = datos.ahoraMismo, inv = datos.inventario
    grafica?.quitar()
    contenido.innerHTML = `
      <div class="st-ahora" role="group" aria-label="Ahora mismo">
        <span class="st-dato">Hoy <b>${dinero(a.hoy.total)}</b> en ${cuantas(a.hoy.pedidos, "venta", "ventas")}</span>
        ${a.porPreparar ? `<a href="#/pedidos?estado=preparar" data-urge><b>${numero(a.porPreparar)}</b> por preparar</a>` : ""}
        ${a.esperandoPago ? `<a href="#/pedidos?estado=pendiente"><b>${numero(a.esperandoPago)}</b> esperando pago${a.vencidos ? ` · ${numero(a.vencidos)} hace más de 3 días` : ""}</a>` : ""}
        ${a.enviados ? `<a href="#/pedidos?estado=enviado"><b>${numero(a.enviados)}</b> ${a.enviados === 1 ? "enviado" : "enviados"}</a>` : ""}
        ${a.listos ? `<a href="#/pedidos?estado=listo"><b>${numero(a.listos)}</b> ${a.listos === 1 ? "listo" : "listos"} para entregar</a>` : ""}
        ${!a.porPreparar && !a.esperandoPago && !a.enviados && !a.listos ? '<span class="st-dato">No hay pedidos en curso</span>' : ""}
        <a href="#/clientes"><b>${numero(a.clientes)}</b> ${a.clientes === 1 ? "cuenta de cliente" : "cuentas de clientes"}</a>
      </div>
      <section class="st-cifras" aria-label="Cifras del periodo">${datos.tarjetas.map((t) => `<article class="st-tarjeta st-cifra"><h2>${t.nombre}</h2><div class="st-cifra-abajo"><div><p class="st-valor">${FORMAS[t.forma](t.valor)}</p><p class="st-cambio">${cambio(t.valor, t.antes, t.mejorSiBaja)}<span>antes ${FORMAS[t.forma](t.antes)}</span></p></div>${chispita(t.linea)}</div></article>`).join("")}</section>
      <div class="st-dos">
        <section class="st-tarjeta st-llena" aria-labelledby="hVentas"><div class="st-tarjeta-cab"><div><h2 id="hVentas">Ventas</h2><p>Un pedido cuenta el día que lo marcas como pagado, sin el envío.</p></div>
          <div class="ac-seg ac-seg-mini" role="group" aria-label="Cómo verlo"><button type="button" data-ver="grafica">Gráfica</button><button type="button" data-ver="tabla">Tabla</button></div></div>
          <div id="ventas"></div></section>
        <section class="st-tarjeta" aria-labelledby="hReparto"><div class="st-tarjeta-cab"><h2 id="hReparto">En qué se vende</h2>
          <div class="ac-seg ac-seg-mini" role="group" aria-label="Repartir por">${Object.entries(REPARTOS).map(([id, n]) => `<button type="button" data-reparto="${id}">${n}</button>`).join("")}</div></div><div id="reparto"></div></section>
      </div>
      <div class="st-dos st-iguales">
        <section class="st-tarjeta" aria-labelledby="hTop"><div class="st-tarjeta-cab"><div><h2 id="hTop">Las cartas más vendidas</h2><p>En este periodo, y cuántas copias quedan.</p></div></div>
          ${datos.vendidas.length ? `<ol class="st-top">${datos.vendidas.map((x) => `<li><a class="st-carta" href="#/inventario?ver=todo&q=${encodeURIComponent(x.n)}">${imagen(x.id, "small", x.img)}<span><b>${esc(x.n)}</b><small>${esc(x.s.toUpperCase())} ${esc(x.cn)} · ${x.quedan ? `quedan ${numero(x.quedan)}` : "agotada"}</small></span></a><span>${cuantas(x.copias, "copia", "copias")}<small>${dinero(x.valor)}</small></span></li>`).join("")}</ol>` : vacio("Todavía no hay ventas aquí.", "Cuando marques pedidos como pagados, aparecen las cartas que más salen.")}</section>
        <section class="st-tarjeta" aria-labelledby="hInv"><div class="st-tarjeta-cab"><div><h2 id="hInv">Lo que hay en la tienda</h2><p>Valor del inventario a precio de venta, por rareza. Precios del ${fecha(inv.precios)}.</p></div></div>
          <dl class="st-datos" style="margin-bottom:18px"><div><dt>Cartas</dt><dd>${numero(a.copias)}</dd></div><div><dt>Valor</dt><dd>${dinero(a.valor)}</dd></div><div><dt>Sin precio de mercado</dt><dd>${inv.sinPrecio ? `<a href="#/inventario?ver=sinprecio">${numero(inv.sinPrecio)}</a>` : "0"}</dd></div></dl>
          ${barras(["m", "r", "u", "c", "s"].filter((r) => inv.porRareza[r]).map((r) => ({ nombre: `${M.rarezas[r]} · ${cuantas(inv.porRareza[r].copias, "copia", "copias")}`, valor: inv.porRareza[r].valor })))}</section>
      </div>
      <section aria-labelledby="hPed"><div class="st-tarjeta-cab"><h2 id="hPed" style="font-size:15px;font-weight:700">Últimos pedidos</h2>${datos.totalPedidos > datos.pedidos.length ? '<a class="ac-linkbtn" href="#/pedidos">Ver todos</a>' : ""}</div>
        <div class="st-tabla-caja">${datos.pedidos.length ? `<table class="st-tabla st-plegable"><thead><tr><th scope="col">Pedido</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col" class="der">Cartas</th><th scope="col" class="der">Total</th></tr></thead><tbody>${datos.pedidos.map((p) => `<tr data-abrir="#/pedidos/${p.id}"><td><a href="#/pedidos/${p.id}"><b>#${p.numero}</b></a><small>${fechaHora(p.creado)}</small></td><td>${esc(p.nombre)}</td><td>${estado(p.estado)}</td><td class="der" data-t="Cartas">${numero(p.copias)}</td><td class="der"><b>${dinero(p.subtotal)}</b></td></tr>`).join("")}</tbody></table>` : vacio("Aún no llega el primer pedido.", "Los pedidos que se hagan en la tienda aparecen aquí al instante.")}</div></section>`
    pintarVentas()
    pintarReparto()
  }

  function pintarVentas() {
    const caja = $("#ventas", el), hay = datos.puntos.some((p) => p.ahora || p.antes)
    for (const b of $$("[data-ver]", el)) b.setAttribute("aria-pressed", String((b.dataset.ver === "tabla") === enTabla))
    grafica?.quitar()
    grafica = null
    if (!hay) return void (caja.innerHTML = vacio("Sin ventas en estos días.", "Prueba con un periodo más largo."))
    if (enTabla) return void (caja.innerHTML = tablaVentas(datos.puntos))
    caja.innerHTML = `<p class="st-leyenda"><span><i></i>Este periodo</span><span><i data-antes></i>Periodo anterior</span></p><div></div>`
    grafica = graficaVentas(caja.lastElementChild)
    grafica.poner(datos.puntos, "Ventas: " + PERIODOS.find((p) => p[0] === periodo)[2].toLowerCase())
  }
  function pintarReparto() {
    for (const b of $$("[data-reparto]", el)) b.setAttribute("aria-pressed", String(b.dataset.reparto === reparto))
    const filas = datos.reparto[reparto].map((f) => ({ valor: f.valor, resto: !f.k, nombre: reparto === "rareza" ? M.rarezas[f.k] : reparto === "acabado" ? { n: "Normal", f: "Foil" }[f.k] : f.nombre }))
    $("#reparto", el).innerHTML = filas.length ? barras(filas) : vacio("Sin ventas en estos días.")
  }

  el.addEventListener("click", (e) => {
    const b = e.target.closest("button, tr[data-abrir]")
    if (!b) return
    if (b.dataset.periodo) cambiarPeriodo(b.dataset.periodo)
    else if (b.dataset.ver) {
      enTabla = b.dataset.ver === "tabla"
      pintarVentas()
    } else if (b.dataset.reparto) {
      reparto = b.dataset.reparto
      pintarReparto()
    } else if (b.matches("[data-reintentar]")) traer()
    else if (b.dataset.abrir && !e.target.closest("a")) location.hash = b.dataset.abrir
  })
  function cambiarPeriodo(p) {
    if (p === periodo) return
    periodo = p
    filtrar({ periodo: p === "30d" ? "" : p })
    traer()
  }
  $(".st-rango", el).addEventListener("keydown", (e) => {
    const n = PERIODOS.length, k = PERIODOS.findIndex((p) => p[0] === periodo)
    const ir = { ArrowRight: (k + 1) % n, ArrowDown: (k + 1) % n, ArrowLeft: (k + n - 1) % n, ArrowUp: (k + n - 1) % n, Home: 0, End: n - 1 }[e.key]
    if (ir === undefined) return
    e.preventDefault()
    cambiarPeriodo(PERIODOS[ir][0])
    $(`[data-periodo="${periodo}"]`, el).focus()
  })
  traer()
  return { novedad: traer, cerrar: () => grafica?.quitar() }
}
