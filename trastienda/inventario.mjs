// Codex Hobby Center — el inventario que maneja el staff: buscar, mover existencias, poner precios a
// mano, cargar lotes de cartas y deshacerlos.

import { insertarVarias, SUBIR_VERSION } from "./esquema.mjs"
import { entero, esUuid, Fallo, linea, plano } from "./util.mjs"
import { ESTADOS_CARTA, hoyColombia, leerPublicado, leerStock, partirClave, trozos } from "./catalogo.mjs"
import { idiomaValido } from "./cartas.mjs"

const POR_PAGINA = 40

/** Cómo se ve una fila del inventario en el panel. */
function fila(x, sets) {
  const k = x.carta
  return {
    clave: x.clave, id: x.id, n: k.n, es: (k.es || [])[0] || "", s: k.s, sn: (sets[k.s] || {}).n || k.s.toUpperCase(), cn: k.cn, r: k.r, img: k.img || 0,
    f: x.f, cd: x.cd, lg: x.lg, q: x.q, precio: x.precio, fijo: x.pf, sinPrecio: x.u == null, ad: x.ad,
  }
}

const buscable = new WeakMap()
function textoDe(x) {
  let t = buscable.get(x.carta)
  if (!t) buscable.set(x.carta, (t = plano([x.carta.n, ...(x.carta.es || []), x.carta.s, x.carta.cn].join(" ")) + " "))
  return t
}

const ORDEN = {
  nombre: (a, b) => a.carta.n.localeCompare(b.carta.n) || a.clave.localeCompare(b.clave),
  precio: (a, b) => b.precio - a.precio || a.carta.n.localeCompare(b.carta.n),
  copias: (a, b) => b.q - a.q || b.precio - a.precio,
  nuevas: (a, b) => (b.ad || "").localeCompare(a.ad || "") || b.precio - a.precio,
  valor: (a, b) => b.precio * b.q - a.precio * a.q,
}

export async function listar(c) {
  const p = c.url.searchParams, stock = await leerStock(c.bd), { sets } = stock
  const palabras = plano(linea(p.get("q"), 80)).split(" ").filter(Boolean), edicion = linea(p.get("edicion"), 8), ver = p.get("ver") || "hay"
  let lista = stock.lista.filter(
    (x) =>
      (ver === "hay" ? x.q > 0 : ver === "agotadas" ? x.q === 0 : ver === "foil" ? x.q > 0 && x.f !== "n" : ver === "fijo" ? !!x.pf : ver === "sinprecio" ? x.q > 0 && x.u == null : true) &&
      (!edicion || x.carta.s === edicion) &&
      palabras.every((w) => textoDe(x).includes(w)),
  )
  lista.sort(ORDEN[p.get("orden")] || (palabras.length ? ORDEN.nombre : ORDEN.nuevas))
  const pagina = entero(p.get("pagina") || 1, 1, 1e5) || 1
  return {
    total: lista.length, copias: lista.reduce((n, x) => n + x.q, 0), valor: lista.reduce((n, x) => n + x.q * x.precio, 0),
    pagina, paginas: Math.max(1, Math.ceil(lista.length / POR_PAGINA)),
    filas: lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((x) => fila(x, sets)),
  }
}

export async function ediciones(c) {
  const stock = await leerStock(c.bd), { sets } = stock, n = new Map()
  for (const x of stock.lista) if (x.q > 0) n.set(x.carta.s, (n.get(x.carta.s) || 0) + x.q)
  return { ediciones: [...n].map(([s, copias]) => ({ s, n: (sets[s] || {}).n || s.toUpperCase(), y: (sets[s] || {}).y || "", copias })).sort((a, b) => b.y.localeCompare(a.y)) }
}

async function producto(c) {
  const clave = decodeURIComponent(c.params.clave)
  if (!partirClave(clave)) throw new Fallo(404, "no-existe", "Esa carta no está en el inventario.")
  const x = (await leerStock(c.bd)).porClave.get(clave)
  if (!x) throw new Fallo(404, "no-existe", "Esa carta no está en el inventario.")
  return x
}

export async function ver(c) {
  const x = await producto(c), { sets } = await leerStock(c.bd)
  return { fila: fila(x, sets) }
}

// las ventas no se anotan aquí: salen de los pedidos, que son los que cuentan en el resumen
const MOTIVOS = { entrada: 1, devolucion: 1, ajuste: 0 }
/** Mueve existencias a mano. La cantidad va con signo: un ajuste puede sumar o restar. */
export async function mover(c) {
  const x = await producto(c), tipo = c.cuerpo.tipo, cantidad = entero(c.cuerpo.cantidad, -9999, 9999), motivo = linea(c.cuerpo.motivo, 120)
  if (!(tipo in MOTIVOS)) throw new Fallo(400, "tipo", "Elige qué pasó con las copias.")
  if (!cantidad || Math.sign(cantidad) === -MOTIVOS[tipo]) throw new Fallo(400, "cantidad", "Escribe cuántas copias.", { campo: "cantidad" })
  if (tipo === "ajuste" && !motivo) throw new Fallo(400, "motivo", "Cuenta por qué ajustas las copias: queda en el registro.", { campo: "motivo" })
  const ahora = new Date().toISOString()
  try {
    await c.bd.escribir([
      { sql: "UPDATE productos SET cantidad = cantidad + ?, actualizado = ? WHERE clave = ?", args: [cantidad, ahora, x.clave] },
      { sql: "INSERT INTO movimientos (clave, tipo, cantidad, motivo, usuario, fecha) VALUES (?, ?, ?, ?, ?, ?)", args: [x.clave, tipo, cantidad, motivo, c.usuario.id, ahora] },
      SUBIR_VERSION,
    ])
  } catch (e) {
    if (e.restriccion) throw new Fallo(409, "copias", `No alcanza: quedan ${x.q} ${x.q === 1 ? "copia" : "copias"}.`, { campo: "cantidad" })
    throw e
  }
  const s = await leerStock(c.bd)
  return { fila: fila(s.porClave.get(x.clave), s.sets) }
}

/** Pone (o quita, con null) un precio a mano. Manda sobre el del mercado. */
export async function fijarPrecio(c) {
  const x = await producto(c), precio = c.cuerpo.precio == null || c.cuerpo.precio === "" ? null : entero(c.cuerpo.precio, 100, 100000000)
  if (precio === null && c.cuerpo.precio != null && c.cuerpo.precio !== "") throw new Fallo(400, "precio", "Escribe el precio en pesos, sin centavos (mínimo $ 100).", { campo: "precio" })
  await c.bd.escribir([{ sql: "UPDATE productos SET precio_fijo = ?, actualizado = ? WHERE clave = ?", args: [precio, new Date().toISOString(), x.clave] }, SUBIR_VERSION])
  const s = await leerStock(c.bd)
  return { fila: fila(s.porClave.get(x.clave), s.sets) }
}

export async function movimientos(c) {
  const p = c.url.searchParams, pagina = entero(p.get("pagina") || 1, 1, 1e5) || 1, clave = p.get("clave") || ""
  const donde = clave ? "WHERE m.clave = ?" : "", args = clave ? [clave] : []
  const [filas, cuenta] = await c.bd.varias([
    {
      sql: `SELECT m.id, m.clave, m.tipo, m.cantidad, m.motivo, m.fecha, m.pedido, m.lote, u.nombre AS quien, p.numero
            FROM movimientos m LEFT JOIN usuarios u ON u.id = m.usuario LEFT JOIN pedidos p ON p.id = m.pedido ${donde} ORDER BY m.id DESC LIMIT 25 OFFSET ?`,
      args: [...args, (pagina - 1) * 25],
    },
    { sql: `SELECT COUNT(*) AS n FROM movimientos m ${donde}`, args },
  ])
  const stock = await leerStock(c.bd)
  return {
    pagina, paginas: Math.max(1, Math.ceil(cuenta[0].n / 25)), total: cuenta[0].n,
    filas: filas.map((f) => {
      const x = stock.porClave.get(f.clave)
      return { ...f, n: x ? x.carta.n : "Carta retirada", det: x ? `${x.carta.s.toUpperCase()} ${x.carta.cn}` : "", f: x ? x.f : "n", cd: x ? x.cd : "", lg: x ? x.lg : "" }
    }),
  }
}

/* --------------------------------------------------------------- lotes */

const ORIGENES = ["archivo", "manual", "escaneo"]
/**
 * Sube un lote de cartas ya identificadas: o entran todas o no entra ninguna. Las copias se suman a las
 * que haya. Repetir el mismo lote (el mismo id) no lo carga dos veces.
 */
export async function guardarLote(c) {
  const b = c.cuerpo, filas = Array.isArray(b.filas) ? b.filas : []
  if (!esUuid(b.id) || !ORIGENES.includes(b.origen)) throw new Fallo(400, "lote", "La carga llegó incompleta. Vuelve a intentarlo.")
  if (!filas.length) throw new Fallo(400, "vacio", "No hay cartas para subir.")
  if (filas.length > 5000) throw new Fallo(400, "muchas", "Son demasiadas filas para una sola carga: divide el archivo en partes de 5.000.")
  const previo = await c.bd.una("SELECT filas, copias FROM lotes WHERE id = ?", [b.id])
  if (previo) return { id: b.id, ...previo, repetido: true }

  const hoy = hoyColombia(), ids = [...new Set(filas.map((f) => f.id).filter(esUuid))]
  const conocidas = new Set()
  for (const g of trozos(ids, 400)) for (const f of await c.bd.todas(`SELECT id FROM cartas WHERE id IN (${g.map(() => "?").join(", ")})`, g)) conocidas.add(f.id)
  const juntas = new Map(), malas = []
  filas.forEach((f, i) => {
    const n = entero(f.n, 1, 999), ad = /^20\d\d-[01]\d-[0-3]\d$/.test(f.ad || "") && f.ad <= hoy ? f.ad : hoy
    if (!conocidas.has(f.id) || !["n", "f", "e"].includes(f.f) || !ESTADOS_CARTA.includes(f.cd) || !idiomaValido(f.lg) || !n) return malas.push(i + 1)
    const clave = `${f.id}|${f.f}|${f.cd}|${f.lg}`, y = juntas.get(clave)
    if (y) {
      y.n += n
      if (ad > y.ad) y.ad = ad
    } else juntas.set(clave, { clave, ...f, n, ad })
  })
  if (malas.length) throw new Fallo(400, "filas", `Hay filas que no se pueden subir: ${malas.slice(0, 8).join(", ")}${malas.length > 8 ? "…" : ""}. No se subió nada.`, { filas: malas })

  const ahora = new Date().toISOString(), lista = [...juntas.values()], copias = lista.reduce((n, f) => n + f.n, 0)
  const nombre = linea(b.nombre, 120) || { archivo: "Archivo", manual: "A mano", escaneo: "Escaneo" }[b.origen]
  try {
    await c.bd.escribir([
      { sql: "INSERT INTO lotes (id, origen, nombre, huella, filas, copias, usuario, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", args: [b.id, b.origen, nombre, linea(b.huella, 80), lista.length, copias, c.usuario.id, ahora] },
      ...insertarVarias(
        "productos", ["clave", "carta", "acabado", "estado", "idioma", "cantidad", "agregado", "actualizado"],
        lista.map((f) => [f.clave, f.id, f.f, f.cd, f.lg, f.n, f.ad, ahora]),
        `ON CONFLICT (clave) DO UPDATE SET cantidad = productos.cantidad + excluded.cantidad, actualizado = excluded.actualizado,
         agregado = CASE WHEN excluded.agregado > COALESCE(productos.agregado, '') THEN excluded.agregado ELSE productos.agregado END`,
      ),
      ...insertarVarias("movimientos", ["clave", "tipo", "cantidad", "motivo", "usuario", "lote", "fecha"], lista.map((f) => [f.clave, "entrada", f.n, nombre, c.usuario.id, b.id, ahora])),
      SUBIR_VERSION,
    ])
  } catch (e) {
    const ya = e.restriccion && (await c.bd.una("SELECT filas, copias FROM lotes WHERE id = ?", [b.id]))
    if (ya) return { id: b.id, ...ya, repetido: true }
    throw e
  }
  return { id: b.id, filas: lista.length, copias }
}

export async function lotes(c) {
  const huella = c.url.searchParams.get("huella")
  const filas = await c.bd.todas(
    `SELECT l.id, l.origen, l.nombre, l.filas, l.copias, l.fecha, l.deshecho, u.nombre AS quien FROM lotes l LEFT JOIN usuarios u ON u.id = l.usuario
     ${huella ? "WHERE l.huella = ? AND l.deshecho = ''" : ""} ORDER BY l.fecha DESC LIMIT 30`,
    huella ? [huella] : [],
  )
  // en otra base esa carga no aparece, pero sus cartas pueden venir dentro del catálogo publicado
  const ya = huella && !filas.length && leerPublicado().cargados.find((x) => huella.startsWith(x.h))
  if (ya) filas.push({ id: "", origen: "inicial", nombre: "Catálogo publicado", filas: ya.n, copias: ya.n, fecha: ya.d, deshecho: "", quien: null })
  return { lotes: filas }
}

/** Saca del inventario lo que entró con un lote. Si de algo ya no quedan copias, no toca nada. */
export async function deshacerLote(c) {
  const l = await c.bd.una("SELECT * FROM lotes WHERE id = ?", [c.params.id])
  if (!l || l.origen === "inicial") throw new Fallo(404, "no-existe", "Esa carga no se puede deshacer.")
  if (l.deshecho) throw new Fallo(409, "deshecho", "Esa carga ya se había deshecho.")
  const entro = await c.bd.todas("SELECT clave, SUM(cantidad) AS n FROM movimientos WHERE lote = ? AND tipo = 'entrada' GROUP BY clave", [l.id])
  const stock = await leerStock(c.bd)
  const faltan = entro.filter((f) => ((stock.porClave.get(f.clave) || {}).q || 0) < f.n)
  if (faltan.length) {
    const nombres = faltan.slice(0, 3).map((f) => (stock.porClave.get(f.clave) ? stock.porClave.get(f.clave).carta.n : "una carta"))
    throw new Fallo(409, "vendidas", `No se puede deshacer completa: ya salieron copias de ${nombres.join(", ")}${faltan.length > 3 ? ` y ${faltan.length - 3} más` : ""}. Ajusta esas cartas a mano.`)
  }
  const ahora = new Date().toISOString()
  try {
    await c.bd.escribir([
      // si dos personas lo deshacen a la vez, la segunda encuentra el lote marcado y no cambia nada
      { sql: "UPDATE lotes SET deshecho = CASE WHEN deshecho = '' THEN ? END WHERE id = ?", args: [ahora, l.id] },
      ...entro.map((f) => ({ sql: "UPDATE productos SET cantidad = cantidad - ?, actualizado = ? WHERE clave = ?", args: [f.n, ahora, f.clave] })),
      ...insertarVarias("movimientos", ["clave", "tipo", "cantidad", "motivo", "usuario", "lote", "fecha"], entro.map((f) => [f.clave, "ajuste", -f.n, `Se deshizo la carga «${l.nombre}»`, c.usuario.id, l.id, ahora])),
      SUBIR_VERSION,
    ])
  } catch (e) {
    if (e.restriccion) throw new Fallo(409, "cambio", "El inventario cambió mientras tanto. Vuelve a intentarlo.")
    throw e
  }
  return { filas: entro.length, copias: entro.reduce((n, f) => n + f.n, 0) }
}

/* ------------------------------------------------------------ exportar */

// una celda que empieza por = + - @ se ejecutaría como fórmula al abrir el archivo en Excel
const celda = (v) => {
  let t = String(v ?? "")
  if (/^[=+\-@\t\r]/.test(t) && isNaN(Number(t))) t = "'" + t
  return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t
}
const RAREZA = { c: "common", u: "uncommon", r: "rare", m: "mythic", s: "special" }
const CONDICION = { NM: "near_mint", LP: "excellent", MP: "good", HP: "played", DMG: "poor" }
/** El inventario en un CSV que ManaBox y este mismo panel saben leer. No lleva precios de compra. */
export async function exportar(c) {
  const stock = await leerStock(c.bd), { sets } = stock
  const filas = stock.lista.filter((x) => x.q > 0).sort(ORDEN.nombre).map((x) => [
    x.carta.n, x.carta.s.toUpperCase(), (sets[x.carta.s] || {}).n || "", x.carta.cn, x.f === "n" ? "normal" : x.f === "f" ? "foil" : "etched", RAREZA[x.carta.r], x.q, x.id,
    CONDICION[x.cd], x.lg, x.ad || "", x.precio,
  ])
  const cabeza = ["Name", "Set code", "Set name", "Collector number", "Foil", "Rarity", "Quantity", "Scryfall ID", "Condition", "Language", "Added", "Precio COP"]
  c.cabeceras["Content-Type"] = "text/csv; charset=utf-8"
  c.cabeceras["Content-Disposition"] = `attachment; filename="inventario-codex-${hoyColombia()}.csv"`
  return "﻿" + [cabeza, ...filas].map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n"
}
