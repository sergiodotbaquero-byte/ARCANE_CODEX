// Codex Hobby Center — las gráficas del panel, dibujadas en SVG sin dependencias.
//
// Una línea para lo de ahora y otra punteada para el periodo anterior, un solo eje que empieza en cero y
// el valor exacto al pasar el puntero o con las flechas del teclado. Cada gráfica tiene su tabla.

import { $, corto, dinero, esc, icono, numero, reducido } from "./ui.js"

/** Divisiones redondas para el eje: de 0 a un poco más del máximo. */
export function divisiones(max, cuantas = 4) {
  if (!(max > 0)) return [0, 1]
  const bruto = max / cuantas, base = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((x) => x * base).find((x) => x >= bruto)
  const r = []
  for (let i = 0; i === 0 || r[i - 1] < max; i++) r.push(+(i * paso).toPrecision(12))
  return r
}

/** Una curva suave que pasa por todos los puntos y no inventa subidas ni bajadas (cúbica monótona). */
export function curva(p) {
  const n = p.length, f = (v) => +v.toFixed(2)
  if (n < 2) return n ? `M${f(p[0][0])},${f(p[0][1])}` : ""
  const dx = [], m = [], t = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1][0] - p[i][0]
    m[i] = (p[i + 1][1] - p[i][1]) / dx[i]
  }
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i])
  let d = `M${f(p[0][0])},${f(p[0][1])}`
  for (let i = 0; i < n - 1; i++) d += `C${f(p[i][0] + dx[i] / 3)},${f(p[i][1] + (t[i] * dx[i]) / 3)} ${f(p[i + 1][0] - dx[i] / 3)},${f(p[i + 1][1] - (t[i + 1] * dx[i]) / 3)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`
  return d
}

/** La línea pequeña de las cifras: solo muestra la forma, por eso no tiene ejes. */
export function chispita(valores) {
  const w = 76, h = 30, max = Math.max(...valores), min = Math.min(...valores)
  if (max === min) return `<svg class="st-chispa" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M2 ${h - 4}H${w - 2}" stroke="var(--ac-line-strong)" stroke-width="1.5" stroke-linecap="round"/></svg>`
  const p = valores.map((v, i) => [2 + (i / (valores.length - 1)) * (w - 6), h - 4 - ((v - min) / (max - min)) * (h - 8)]), d = curva(p), u = p.at(-1)
  return `<svg class="st-chispa" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true"><path d="${d}L${u[0]},${h}L2,${h}Z" fill="var(--ac-ink)" opacity=".1"/><path d="${d}" stroke="var(--ac-ink)" stroke-width="1.6" stroke-linecap="round"/><circle cx="${u[0]}" cy="${u[1]}" r="2.6" fill="var(--ac-ink)"/></svg>`
}

/** Barras de reparto. filas: [{ nombre, valor, resto? }]. El resto junto no lleva barra: aplastaría a las demás. */
export function barras(filas, forma = dinero) {
  const max = Math.max(1, ...filas.filter((f) => !f.resto).map((f) => f.valor)), total = filas.reduce((t, f) => t + f.valor, 0) || 1
  return `<ul class="st-barras">${filas.map((f) => `<li title="${esc(`${f.nombre}: ${forma(f.valor)}`)}"><span><span>${esc(f.nombre)}</span><b>${forma(f.valor)}<small>${Math.round((f.valor / total) * 100)} %</small></b></span>${f.resto ? "" : `<i style="--v:${(f.valor / max).toFixed(4)}"></i>`}</li>`).join("")}</ul>`
}

const ABAJO = 26, ARRIBA = 10

/**
 * La gráfica de ventas dentro de `caja`. puntos: [{ nombre, marca, ahora, antes, pedidos, antesNombre }].
 * Devuelve { poner(puntos), quitar() }: al cambiar de periodo se dibuja otra vez en el mismo sitio.
 */
export function graficaVentas(caja, { ahora = "Este periodo", antes = "Periodo anterior" } = {}) {
  caja.innerHTML = `<div class="st-grafica" tabindex="0" role="group" aria-roledescription="gráfica"><svg aria-hidden="true"></svg><div class="st-globo" hidden></div><span class="ac-sr" aria-live="polite"></span></div>`
  const g = $(".st-grafica", caja), svg = $("svg", g), globo = $(".st-globo", g), voz = $("[aria-live]", g)
  let puntos = [], escala = null, activo = -1, revelar = true, ALTO = 236

  function dibujar() {
    const ancho = g.clientWidth
    if (!ancho || !puntos.length) return
    ALTO = g.clientHeight
    const ejes = divisiones(Math.max(...puntos.map((p) => Math.max(p.ahora, p.antes)))), tope = ejes.at(-1)
    const izq = Math.max(...ejes.map((v) => corto(v).length)) * 6.3 + 14, der = 10
    const x = (i) => izq + (puntos.length > 1 ? i / (puntos.length - 1) : 0.5) * (ancho - izq - der), y = (v) => ALTO - ABAJO - (v / tope) * (ALTO - ABAJO - ARRIBA)
    escala = { x, y, izq, der, ancho }
    const cada = Math.ceil(puntos.length / Math.max(2, Math.floor((ancho - izq) / 62))), base = y(0)
    const linea = (k) => curva(puntos.map((p, i) => [x(i), y(p[k])])), de = linea("ahora")
    svg.setAttribute("viewBox", `0 0 ${ancho} ${ALTO}`)
    svg.innerHTML =
      ejes.map((v, i) => `<path class="reja${i ? "" : " base"}" d="M${izq} ${Math.round(y(v)) + 0.5}H${ancho - der}"/><text x="${izq - 10}" y="${y(v) + 4}" text-anchor="end">${corto(v)}</text>`).join("") +
      // las marcas se cuentan desde el último día, que es el que más interesa
      puntos.map((p, i) => ((puntos.length - 1 - i) % cada ? "" : `<text x="${x(i)}" y="${ALTO - 6}" text-anchor="${i === puntos.length - 1 ? "end" : i ? "middle" : "start"}">${esc(p.marca)}</text>`)).join("") +
      `<g${revelar && !reducido() ? " data-revela" : ""}><path class="area" d="${de}L${x(puntos.length - 1)},${base}L${x(0)},${base}Z"/><path class="antes" d="${linea("antes")}"/><path class="ahora" d="${de}"/></g><g class="encima"></g>`
    revelar = false
    if (activo >= 0) senalar(activo)
  }

  function senalar(i, hablar = false) {
    const p = puntos[i], encima = $(".encima", svg)
    activo = i
    if (!p) {
      encima.innerHTML = ""
      globo.hidden = true
      return
    }
    const { x, y, ancho } = escala, cx = x(i)
    encima.innerHTML = `<path class="cruz" d="M${cx} ${ARRIBA}V${ALTO - ABAJO}"/><circle class="punto" data-antes cx="${cx}" cy="${y(p.antes)}" r="4.5"/><circle class="punto" cx="${cx}" cy="${y(p.ahora)}" r="5"/>`
    // el texto va con textContent: los nombres vienen de los datos
    globo.innerHTML = "<b></b><p><i></i><span></span><strong></strong></p><p><i data-antes></i><span></span><strong></strong></p><p><span></span><strong></strong></p>"
    const [a, b, c] = globo.querySelectorAll("p")
    $("b", globo).textContent = p.nombre
    $("span", a).textContent = "Ventas"
    $("strong", a).textContent = dinero(p.ahora)
    $("span", b).textContent = p.antesNombre
    $("strong", b).textContent = dinero(p.antes)
    $("span", c).textContent = "Pedidos pagados"
    $("strong", c).textContent = numero(p.pedidos)
    globo.hidden = false
    const w = globo.offsetWidth, lado = cx + 16 + w > ancho ? cx - w - 16 : cx + 16
    globo.style.transform = `translate(${Math.max(0, lado)}px, ${Math.max(0, Math.min(ALTO - ABAJO - globo.offsetHeight, y(p.ahora) - globo.offsetHeight / 2))}px)`
    if (hablar) voz.textContent = `${p.nombre}: ${dinero(p.ahora)}. Antes, ${p.antesNombre}: ${dinero(p.antes)}.`
  }

  const cercano = (e) => {
    const r = g.getBoundingClientRect(), { izq, der, ancho } = escala
    return Math.max(0, Math.min(puntos.length - 1, Math.round(((e.clientX - r.left - izq) / (ancho - izq - der)) * (puntos.length - 1))))
  }
  g.addEventListener("pointermove", (e) => escala && senalar(cercano(e)))
  g.addEventListener("pointerdown", (e) => escala && senalar(cercano(e)))
  g.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && document.activeElement !== g && senalar(-1))
  g.addEventListener("blur", () => senalar(-1))
  g.addEventListener("keydown", (e) => {
    const n = puntos.length, ir = { ArrowLeft: Math.max(0, (activo < 0 ? n : activo) - 1), ArrowRight: Math.min(n - 1, activo + 1), Home: 0, End: n - 1 }[e.key]
    if (e.key === "Escape" && activo >= 0) return e.stopPropagation(), senalar(-1)
    if (ir === undefined) return
    e.preventDefault()
    senalar(ir, true)
  })
  const mira = new ResizeObserver(dibujar)
  mira.observe(g)
  return {
    poner(nuevos, titulo) {
      puntos = nuevos
      activo = -1
      globo.hidden = true
      revelar = true
      g.setAttribute("aria-label", `${titulo}. ${ahora} y ${antes.toLowerCase()}. Usa las flechas para recorrerla.`)
      dibujar()
    },
    quitar: () => mira.disconnect(),
  }
}

/** La misma información de la gráfica, en tabla. */
export function tablaVentas(puntos) {
  return `<div class="st-tabla-grafica" tabindex="0" role="region" aria-label="Ventas en tabla"><table class="st-tabla"><thead><tr><th scope="col">Cuándo</th><th scope="col" class="der">Ventas</th><th scope="col" class="der">Pedidos</th><th scope="col" class="der">Periodo anterior</th></tr></thead><tbody>${[...puntos].reverse().map((p) => `<tr><td>${esc(p.nombre)}</td><td class="der">${dinero(p.ahora)}</td><td class="der">${numero(p.pedidos)}</td><td class="der">${dinero(p.antes)}</td></tr>`).join("")}</tbody></table></div>`
}

/** Cambio frente a antes: flecha, porcentaje y si es buena o mala noticia. */
export function cambio(valor, antes, mejorSiBaja = false) {
  if (!antes) return valor ? `<span data-va="${mejorSiBaja ? "mal" : "bien"}">${icono("sube", 12)}nuevo</span>` : `<span>${icono("igual", 12)}igual</span>`
  const d = ((valor - antes) / antes) * 100
  if (Math.abs(d) < 0.5) return `<span>${icono("igual", 12)}igual</span>`
  const sube = d > 0
  if (d >= 900) return `<span data-va="${mejorSiBaja ? "mal" : "bien"}">${icono("sube", 12)}×${numero(Math.round(valor / antes))}</span>`
  return `<span data-va="${sube !== mejorSiBaja ? "bien" : "mal"}">${icono(sube ? "sube" : "baja", 12)}${sube ? "+" : "−"}${numero(Math.round(Math.abs(d)))} %</span>`
}
