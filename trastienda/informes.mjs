// Codex Hobby Center — las cifras del resumen del panel.
//
// Una venta es un pedido pagado, y cuenta el día en que se pagó, por el valor de las cartas (sin el
// envío). Los días son los de Colombia. Cada periodo se compara con el anterior del mismo largo.

import { leerPublicado, leerStock, hoyColombia } from "./catalogo.mjs"
import { VENDIDOS } from "./pedidos.mjs"

const DIA = 86400e3
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]

const aFecha = (dia) => new Date(dia + "T00:00:00Z")
const sumar = (dia, n) => new Date(+aFecha(dia) + n * DIA).toISOString().slice(0, 10)
const corto = (dia) => `${+dia.slice(8)} ${MESES[+dia.slice(5, 7) - 1]}`
const mes = (a, m) => `${a + Math.floor(m / 12)}-${String(((m % 12) + 12) % 12 + 1).padStart(2, "0")}-01`
/** El instante (UTC) en que empieza un día de Colombia. */
const empieza = (dia) => dia + "T05:00:00.000Z"

/** Los tramos de la gráfica y los del periodo anterior: [{ desde, hasta, nombre, marca }]. */
export function tramos(periodo, hoy) {
  if (periodo === "12m") {
    const a = +hoy.slice(0, 4), m = +hoy.slice(5, 7) - 1
    const de = (i) => {
      const desde = mes(a, m + i), hasta = mes(a, m + i + 1)
      return { desde, hasta, nombre: `${MESES[+desde.slice(5, 7) - 1]} ${desde.slice(0, 4)}`, marca: MESES[+desde.slice(5, 7) - 1] }
    }
    return { ahora: Array.from({ length: 12 }, (_, i) => de(i - 11)), antes: Array.from({ length: 12 }, (_, i) => de(i - 23)) }
  }
  const [n, largo] = periodo === "7d" ? [7, 1] : periodo === "90d" ? [13, 7] : [30, 1], fin = sumar(hoy, 1)
  const de = (i) => {
    const desde = sumar(fin, i * largo), hasta = sumar(desde, largo)
    return {
      desde, hasta, marca: corto(desde),
      nombre: largo === 7 ? `${corto(desde)} al ${corto(sumar(hasta, -1))}` : `${DIAS[aFecha(desde).getUTCDay()]} ${corto(desde)}`,
    }
  }
  return { ahora: Array.from({ length: n }, (_, i) => de(i - n)), antes: Array.from({ length: n }, (_, i) => de(i - 2 * n)) }
}

const suma = (lista, f) => lista.reduce((t, x) => t + f(x), 0)

export async function resumen(c) {
  const p = c.url.searchParams.get("periodo"), periodo = ["7d", "30d", "90d", "12m"].includes(p) ? p : "30d"
  const hoy = hoyColombia(), t = tramos(periodo, hoy), inicio = empieza(t.antes[0].desde), mitad = empieza(t.ahora[0].desde)
  const [pedidos, lineas, estados, cuentas, viejos, porHoy] = await c.bd.varias([
    { sql: "SELECT estado, subtotal, copias, creado, pagado FROM pedidos WHERE creado >= ? OR pagado >= ?", args: [inicio, inicio] },
    { sql: `SELECT l.clave, l.nombre, l.cantidad, l.precio FROM lineas l JOIN pedidos p ON p.id = l.pedido WHERE p.pagado >= ? AND p.estado IN (${VENDIDOS.map(() => "?").join(", ")})`, args: [mitad, ...VENDIDOS] },
    { sql: "SELECT estado, COUNT(*) AS n FROM pedidos GROUP BY estado" },
    { sql: "SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'cliente'" },
    { sql: "SELECT COUNT(*) AS n FROM pedidos WHERE estado = 'pendiente' AND creado < ?", args: [new Date(Date.now() - 3 * DIA).toISOString()] },
    { sql: `SELECT COUNT(*) AS n, COALESCE(SUM(subtotal), 0) AS total FROM pedidos WHERE pagado >= ? AND estado IN (${VENDIDOS.map(() => "?").join(", ")})`, args: [empieza(hoy), ...VENDIDOS] },
  ])

  const ventas = pedidos.filter((x) => x.pagado && VENDIDOS.includes(x.estado))
  const entre = (lista, campo, d) => lista.filter((x) => x[campo] >= empieza(d.desde) && x[campo] < empieza(d.hasta))
  const medir = (ds) => ds.map((d) => {
    const v = entre(ventas, "pagado", d), hechos = entre(pedidos, "creado", d)
    return { ventas: suma(v, (x) => x.subtotal), pedidos: v.length, copias: suma(v, (x) => x.copias), hechos: hechos.length, cancelados: hechos.filter((x) => x.estado === "cancelado").length }
  })
  const ahora = medir(t.ahora), antes = medir(t.antes)
  const total = (m) => {
    const v = suma(m, (x) => x.ventas), n = suma(m, (x) => x.pedidos), h = suma(m, (x) => x.hechos)
    return { ventas: v, pedidos: n, ticket: n ? Math.round(v / n) : 0, cancelados: h ? (suma(m, (x) => x.cancelados) / h) * 100 : 0 }
  }
  const A = total(ahora), B = total(antes)
  const linea = (f) => ahora.map(f)

  const stock = await leerStock(c.bd), { sets } = stock
  const vendidas = new Map(), grupos = { edicion: new Map(), rareza: new Map(), acabado: new Map() }
  const sumarA = (mapa, k, nombre, v, n) => {
    const y = mapa.get(k) || { k, nombre, valor: 0, copias: 0 }
    y.valor += v
    y.copias += n
    mapa.set(k, y)
  }
  for (const l of lineas) {
    const x = stock.porClave.get(l.clave), id = l.clave.split("|")[0], v = l.precio * l.cantidad
    const y = vendidas.get(id) || { id, n: l.nombre, s: x ? x.carta.s : "", cn: x ? x.carta.cn : "", img: x ? x.carta.img || 0 : 1, copias: 0, valor: 0 }
    y.copias += l.cantidad
    y.valor += v
    vendidas.set(id, y)
    const s = x ? x.carta.s : ""
    sumarA(grupos.edicion, s, s ? (sets[s] || {}).n || s.toUpperCase() : "Otras", v, l.cantidad)
    sumarA(grupos.rareza, x ? x.carta.r : "c", "", v, l.cantidad)
    sumarA(grupos.acabado, x && x.f !== "n" ? "f" : "n", "", v, l.cantidad)
  }
  // las seis que más venden y el resto junto
  const mayores = (mapa) => {
    const l = [...mapa.values()].sort((a, b) => b.valor - a.valor), cola = l.slice(6)
    return cola.length > 1 ? [...l.slice(0, 6), { k: "", nombre: `Otras ${cola.length}`, valor: suma(cola, (x) => x.valor), copias: suma(cola, (x) => x.copias) }] : l
  }
  const quedan = new Map(), hay = stock.lista.filter((x) => x.q > 0), porRareza = {}
  for (const x of hay) {
    quedan.set(x.id, (quedan.get(x.id) || 0) + x.q)
    const r = (porRareza[x.carta.r] ||= { copias: 0, valor: 0 })
    r.copias += x.q
    r.valor += x.q * x.precio
  }
  const cuenta = Object.fromEntries(estados.map((f) => [f.estado, f.n])), de = (...e) => suma(e, (k) => cuenta[k] || 0)

  return {
    periodo, desde: t.ahora[0].desde, hasta: hoy,
    ahoraMismo: {
      hoy: { pedidos: porHoy[0].n, total: porHoy[0].total }, esperandoPago: de("pendiente"), vencidos: viejos[0].n, porPreparar: de("pagado", "preparando"), enviados: de("enviado"), listos: de("listo"),
      copias: suma(hay, (x) => x.q), valor: suma(hay, (x) => x.q * x.precio), clientes: cuentas[0].n,
    },
    tarjetas: [
      { id: "ventas", nombre: "Ventas", valor: A.ventas, antes: B.ventas, forma: "dinero", linea: linea((x) => x.ventas) },
      { id: "pedidos", nombre: "Pedidos pagados", valor: A.pedidos, antes: B.pedidos, forma: "numero", linea: linea((x) => x.pedidos) },
      { id: "ticket", nombre: "Compra promedio", valor: A.ticket, antes: B.ticket, forma: "dinero", linea: linea((x) => (x.pedidos ? x.ventas / x.pedidos : 0)) },
      { id: "cancelados", nombre: "Pedidos cancelados", valor: A.cancelados, antes: B.cancelados, forma: "porcentaje", mejorSiBaja: true, linea: linea((x) => (x.hechos ? (x.cancelados / x.hechos) * 100 : 0)) },
    ],
    puntos: t.ahora.map((d, i) => ({ nombre: d.nombre, marca: d.marca, ahora: ahora[i].ventas, antes: antes[i].ventas, pedidos: ahora[i].pedidos, antesNombre: t.antes[i].nombre })),
    reparto: { edicion: mayores(grupos.edicion), rareza: mayores(grupos.rareza), acabado: mayores(grupos.acabado) },
    vendidas: [...vendidas.values()].sort((a, b) => b.copias - a.copias || b.valor - a.valor).slice(0, 6).map((x) => ({ ...x, quedan: quedan.get(x.id) || 0 })),
    inventario: {
      porRareza, sinPrecio: hay.filter((x) => x.u == null).length, precios: leerPublicado().fechaPrecios,
      valiosas: [...hay].sort((a, b) => b.precio - a.precio).slice(0, 6).map((x) => ({ clave: x.clave, id: x.id, n: x.carta.n, s: x.carta.s, cn: x.carta.cn, img: x.carta.img || 0, f: x.f, precio: x.precio, q: x.q })),
    },
  }
}

/** Los avisos de la barra lateral: cuánto hay por atender y de qué día son los precios. */
export async function contadores(c) {
  const f = await c.bd.todas("SELECT estado, COUNT(*) AS n, MAX(creado) AS ultimo FROM pedidos WHERE estado IN ('pendiente', 'pagado', 'preparando') GROUP BY estado")
  const { fechaPrecios, tasa } = leerPublicado()
  return { porAtender: suma(f, (x) => x.n), ultimo: f.reduce((m, x) => (x.ultimo > m ? x.ultimo : m), ""), precios: fechaPrecios, trm: tasa.valor }
}
