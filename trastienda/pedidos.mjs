// Codex Hobby Center — los pedidos, como en TOP DECK: el precio y las copias salen de la base, nunca del
// carrito; las copias se apartan al hacer el pedido y vuelven si se cancela.

import { insertarVarias, SUBIR_VERSION } from "./esquema.mjs"
import { celular, correo, entero, esUuid, Fallo, linea, parrafo, plano, soloNumeros } from "./util.mjs"
import { ACABADOS, cargarPublicado, CFG, leerStock, partirClave } from "./catalogo.mjs"
import { anotarIntento, esStaff, frenar, huellaDe, tiendaAbierta } from "./cuentas.mjs"

export const ESTADOS = {
  pendiente: "Esperando pago", pagado: "Pagado", preparando: "En preparación", enviado: "Enviado", listo: "Listo para entregar", entregado: "Entregado", cancelado: "Cancelado",
}
/** Desde que se paga, un pedido cuenta como venta. */
export const VENDIDOS = ["pagado", "preparando", "enviado", "listo", "entregado"]
// a dónde puede pasar un pedido; el último paso se puede corregir devolviéndolo al anterior
function siguientes(p) {
  const sale = p.metodo === "envio" ? "enviado" : "listo"
  return {
    pendiente: ["pagado", "cancelado"],
    pagado: ["preparando", "cancelado", "pendiente"],
    preparando: [sale, "cancelado", "pagado"],
    enviado: ["entregado", "preparando"],
    listo: ["entregado", "cancelado", "preparando"],
    entregado: [sale],
    cancelado: [],
  }[p.estado]
}

/** El costo de la entrega según config.js; null = se confirma por mensaje. */
function costoEntrega(metodo, subtotal) {
  if (metodo !== "envio") return 0
  const e = (CFG.entrega && CFG.entrega.envio) || {}, gratis = Number(e.gratisDesde)
  if (gratis > 0 && subtotal >= gratis) return 0
  return e.costo == null || e.costo === "" || isNaN(Number(e.costo)) ? null : Math.round(Number(e.costo))
}

/* ------------------------------------------------------------- crear */

export async function crear(c) {
  const b = c.cuerpo
  if (!esUuid(b.intento)) throw new Fallo(400, "intento", "El pedido llegó incompleto. Vuelve a intentarlo.")
  // si la respuesta se perdió en el camino y la persona repite, el pedido ya existe: no se duplica
  const previo = await c.bd.una("SELECT * FROM pedidos WHERE id = ?", [b.intento])
  if (previo) return resumenNuevo(previo)
  if (!(await tiendaAbierta(c.bd))) throw new Fallo(503, "sin-instalar", "La tienda todavía no recibe pedidos por aquí. Escríbenos por el chat.")

  const cl = b.cliente || {}, en = b.entrega || {}
  const nombre = linea(cl.nombre, 60), cel = celular(cl.celular), mail = correo(cl.correo)
  if (!nombre) throw new Fallo(400, "nombre", "Escribe tu nombre.", { campo: "nombre" })
  if (!cel) throw new Fallo(400, "celular", "Escribe un celular de al menos 7 números.", { campo: "celular" })
  if (linea(cl.correo) && !mail) throw new Fallo(400, "correo", "Revisa el correo, o déjalo vacío.", { campo: "correo" })
  const personal = en.metodo === "personal"
  if (personal && CFG.entrega && CFG.entrega.personal === "") throw new Fallo(400, "metodo", "La entrega en persona no está disponible.")
  const direccion = personal ? "" : linea(en.direccion, 120), ciudad = personal ? "" : linea(en.ciudad, 60)
  if (!personal && !direccion) throw new Fallo(400, "direccion", "Escribe la dirección de entrega.", { campo: "direccion" })
  if (!personal && !ciudad) throw new Fallo(400, "ciudad", "Escribe la ciudad.", { campo: "ciudad" })

  const pedidas = new Map()
  for (const l of Array.isArray(b.lineas) ? b.lineas.slice(0, 400) : []) {
    const n = entero(l.n, 1, 999)
    if (!partirClave(l.k) || !n) throw new Fallo(400, "lineas", "Hay una carta que no reconocemos. Quítala del pedido y vuelve a intentarlo.")
    pedidas.set(l.k, (pedidas.get(l.k) || 0) + n)
  }
  if (!pedidas.size) throw new Fallo(400, "vacio", "Tu pedido está vacío: agrega cartas desde el catálogo.")
  if (pedidas.size > 200) throw new Fallo(400, "muchas", "El pedido tiene más de 200 cartas distintas. Escríbenos y lo armamos contigo.")

  // el staff registra las ventas de mostrador desde la misma tienda: a ellos no se les limita
  const q = [await huellaDe(c, "pedido", c.ip), await huellaDe(c, "celular", soloNumeros(cel))]
  if (!esStaff(c.usuario)) await frenar(c, [[q[0], 12, 3600], [q[1], 8, 3600]])

  let stock = await leerStock(c.bd)
  if ([...pedidas.keys()].some((k) => !stock.porClave.has(k))) {
    // una carta recién publicada que la base todavía no conoce
    await cargarPublicado(c.bd)
    stock = await leerStock(c.bd)
  }
  const faltan = [], lineas = []
  for (const [k, n] of pedidas) {
    const x = stock.porClave.get(k), quedan = x ? x.q : 0
    if (quedan < n) faltan.push({ k, quedan })
    else lineas.push({ x, n })
  }
  if (faltan.length) throw sinCopias(faltan, stock)
  const subtotal = lineas.reduce((t, l) => t + l.x.precio * l.n, 0), copias = lineas.reduce((t, l) => t + l.n, 0)
  if (b.subtotal != null && Number(b.subtotal) !== subtotal) {
    throw new Fallo(409, "precios", "Algunos precios cambiaron mientras armabas el pedido. Ya te mostramos los de ahora: revísalos y confirma.", {
      precios: lineas.map((l) => ({ k: l.x.clave, precio: l.x.precio })), subtotal,
    })
  }

  const ahora = new Date().toISOString(), id = b.intento, costo = costoEntrega(personal ? "personal" : "envio", subtotal)
  const canal = ["whatsapp", "copiado"].includes(b.canal) ? b.canal : ""
  try {
    await c.bd.escribir([
      ...lineas.map((l) => ({ sql: "UPDATE productos SET cantidad = cantidad - ?, actualizado = ? WHERE clave = ?", args: [l.n, ahora, l.x.clave] })),
      {
        sql: `INSERT INTO pedidos (id, numero, usuario, estado, nombre, celular, correo, metodo, direccion, ciudad, notas, costo_envio, subtotal, copias, canal, creado, actualizado)
              VALUES (?, (SELECT COALESCE(MAX(numero), 1000) + 1 FROM pedidos), ?, 'pendiente', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [id, c.usuario && !esStaff(c.usuario) ? c.usuario.id : null, nombre, cel, mail, personal ? "personal" : "envio", direccion, ciudad, parrafo(b.notas, 300), costo, subtotal, copias, canal, ahora, ahora],
      },
      ...insertarVarias("lineas", ["pedido", "orden", "clave", "nombre", "detalle", "cantidad", "precio"], lineas.map((l, i) => [id, i, l.x.clave, l.x.carta.n, detalle(l.x), l.n, l.x.precio])),
      ...insertarVarias("movimientos", ["clave", "tipo", "cantidad", "usuario", "pedido", "fecha"], lineas.map((l) => [l.x.clave, "venta", -l.n, c.usuario ? c.usuario.id : null, id, ahora])),
      { sql: "INSERT INTO historia (pedido, estado, usuario, fecha) VALUES (?, 'pendiente', ?, ?)", args: [id, c.usuario ? c.usuario.id : null, ahora] },
      ...(esStaff(c.usuario) ? [] : anotarIntento(q)),
      SUBIR_VERSION,
    ])
  } catch (e) {
    if (!e.restriccion) throw e
    const ya = await c.bd.una("SELECT * FROM pedidos WHERE id = ?", [id])
    if (ya) return resumenNuevo(ya)
    // alguien más se llevó una copia hace un instante
    stock = await leerStock(c.bd)
    throw sinCopias([...pedidas].map(([k, n]) => ({ k, n, quedan: (stock.porClave.get(k) || {}).q || 0 })).filter((f) => f.quedan < f.n).map(({ k, quedan }) => ({ k, quedan })), stock)
  }
  return resumenNuevo(await c.bd.una("SELECT * FROM pedidos WHERE id = ?", [id]))
}

function sinCopias(faltan, stock) {
  const n = faltan.slice(0, 3).map((f) => "«" + (stock.porClave.get(f.k) ? stock.porClave.get(f.k).carta.n : "una carta") + "»").join(", ")
  return new Fallo(409, "copias", faltan.length ? `Ya no quedan las copias que pediste de ${n}${faltan.length > 3 ? ` y ${faltan.length - 3} más` : ""}. Ajustamos tu pedido: revísalo y confirma.` : "El inventario cambió mientras enviabas el pedido. Vuelve a intentarlo.", { faltan })
}
function detalle(x) {
  return `${x.carta.s.toUpperCase()} #${x.carta.cn} · ${ACABADOS[x.f]} · ${x.cd} · ${x.lg.toUpperCase()}`
}
function resumenNuevo(p) {
  return { id: p.id, numero: p.numero, estado: p.estado, subtotal: p.subtotal, costoEnvio: p.costo_envio, conCuenta: !!p.usuario }
}

/* -------------------------------------------------------------- leer */

function publico(p) {
  return {
    id: p.id, numero: p.numero, estado: p.estado, creado: p.creado, pagado: p.pagado, metodo: p.metodo, direccion: p.direccion, ciudad: p.ciudad, notas: p.notas,
    costoEnvio: p.costo_envio, subtotal: p.subtotal, copias: p.copias, guia: p.guia,
  }
}
async function conLineas(bd, pedidos, arma) {
  if (!pedidos.length) return []
  const ids = pedidos.map((p) => p.id), en = ids.map(() => "?").join(", ")
  const [lineas, historia] = await bd.varias([
    { sql: `SELECT * FROM lineas WHERE pedido IN (${en}) ORDER BY pedido, orden`, args: ids },
    { sql: `SELECT h.*, u.nombre AS quien, u.rol FROM historia h LEFT JOIN usuarios u ON u.id = h.usuario WHERE h.pedido IN (${en}) ORDER BY h.id`, args: ids },
  ])
  const stock = await leerStock(bd)
  return pedidos.map((p) => ({
    ...arma(p),
    lineas: lineas.filter((l) => l.pedido === p.id).map((l) => {
      const x = stock.porClave.get(l.clave)
      return { k: l.clave, n: l.cantidad, precio: l.precio, nombre: l.nombre, det: l.detalle, img: x ? x.carta.img || 0 : 1 }
    }),
    historia: historia.filter((h) => h.pedido === p.id),
  }))
}

/** Los pedidos de quien entró con su cuenta. */
export async function mios(c) {
  const filas = await c.bd.todas("SELECT * FROM pedidos WHERE usuario = ? ORDER BY creado DESC LIMIT 50", [c.usuario.id])
  const pedidos = await conLineas(c.bd, filas, publico)
  return { pedidos: pedidos.map((p) => ({ ...p, historia: p.historia.map((h) => ({ estado: h.estado, fecha: h.fecha })) })) }
}

/**
 * Quien compró sin cuenta y la crea desde el recibo se queda con ese pedido. Se reconoce por el id, que
 * es largo, al azar y solo lo conoce el equipo desde donde se hizo.
 */
export async function reclamar(c) {
  if (esStaff(c.usuario) || !esUuid(c.cuerpo.id)) throw new Fallo(404, "no-existe", "No encontramos ese pedido.")
  const [r] = await c.bd.escribir([{ sql: "UPDATE pedidos SET usuario = ? WHERE id = ? AND usuario IS NULL AND creado > ?", args: [c.usuario.id, c.cuerpo.id, new Date(Date.now() - 7 * 86400e3).toISOString()] }])
  if (!r.cambios) throw new Fallo(404, "no-existe", "No encontramos ese pedido.")
  return { ok: true }
}

export async function cancelarMio(c) {
  const p = await c.bd.una("SELECT * FROM pedidos WHERE id = ? AND usuario = ?", [c.params.id, c.usuario.id])
  if (!p) throw new Fallo(404, "no-existe", "No encontramos ese pedido.")
  if (p.estado !== "pendiente") throw new Fallo(409, "estado", "Este pedido ya está en marcha. Escríbenos si necesitas cambiarlo.")
  await pasar(c, p, "cancelado", "Lo canceló el cliente")
  return mios(c)
}

/* ------------------------------------------------------------- staff */

const PAGINA = 12
const ORDEN = { fecha: "creado", total: "subtotal", copias: "copias", numero: "numero" }
export async function listar(c) {
  const p = c.url.searchParams, estado = p.get("estado") || "", donde = [], args = []
  if (estado === "abiertos") donde.push("estado IN ('pendiente', 'pagado', 'preparando', 'enviado', 'listo')")
  else if (estado === "preparar") donde.push("estado IN ('pagado', 'preparando')")
  else if (ESTADOS[estado]) donde.push("estado = ?") && args.push(estado)
  const q = linea(p.get("q"), 60).replace(/^#/, "")
  if (q) {
    const como = "%" + q.replace(/[\\%_]/g, "\\$&") + "%", numeros = soloNumeros(q)
    donde.push(`(CAST(numero AS TEXT) = ? OR nombre LIKE ? ESCAPE '\\' OR correo LIKE ? ESCAPE '\\'${numeros.length >= 4 ? " OR REPLACE(REPLACE(REPLACE(celular, ' ', ''), '-', ''), '+', '') LIKE ?" : ""}
      OR id IN (SELECT pedido FROM lineas WHERE nombre LIKE ? ESCAPE '\\'))`)
    args.push(q, como, como, ...(numeros.length >= 4 ? ["%" + numeros + "%"] : []), como)
  }
  const filtro = donde.length ? "WHERE " + donde.join(" AND ") : "", pagina = entero(p.get("pagina") || 1, 1, 1e5) || 1
  const orden = `${ORDEN[p.get("orden")] || "creado"} ${p.get("sentido") === "asc" ? "ASC" : "DESC"}`
  const [filas, cuenta, porEstado] = await c.bd.varias([
    { sql: `SELECT * FROM pedidos ${filtro} ORDER BY ${orden}, numero DESC LIMIT ${PAGINA} OFFSET ?`, args: [...args, (pagina - 1) * PAGINA] },
    { sql: `SELECT COUNT(*) AS n, COALESCE(SUM(subtotal), 0) AS total FROM pedidos ${filtro}`, args },
    { sql: "SELECT estado, COUNT(*) AS n FROM pedidos GROUP BY estado" },
  ])
  return {
    pedidos: await conLineas(c.bd, filas, completo), total: cuenta[0].n, suma: cuenta[0].total, pagina, paginas: Math.max(1, Math.ceil(cuenta[0].n / PAGINA)),
    porEstado: Object.fromEntries(porEstado.map((f) => [f.estado, f.n])),
  }
}
function completo(p) {
  return { ...publico(p), nombre: p.nombre, celular: p.celular, correo: p.correo, canal: p.canal, cliente: p.usuario ? "u:" + p.usuario : "t:" + soloNumeros(p.celular), conCuenta: !!p.usuario, siguientes: siguientes(p) }
}
export async function uno(bd, id) {
  const p = await bd.una("SELECT * FROM pedidos WHERE id = ?", [id])
  if (!p) throw new Fallo(404, "no-existe", "No encontramos ese pedido.")
  return (await conLineas(bd, [p], completo))[0]
}
export async function ver(c) {
  return { pedido: await uno(c.bd, c.params.id) }
}

/** Cambia el pedido de estado y, si se cancela, devuelve las copias al inventario. */
async function pasar(c, p, estado, nota = "", guia = p.guia) {
  const ahora = new Date().toISOString(), cambios = [
    // si alguien más lo movió mientras tanto, el estado queda vacío, la tabla no lo acepta y no cambia nada
    {
      sql: "UPDATE pedidos SET estado = CASE WHEN estado = ? THEN ? END, pagado = ?, guia = ?, actualizado = ? WHERE id = ?",
      args: [p.estado, estado, VENDIDOS.includes(estado) ? p.pagado || ahora : null, guia, ahora, p.id],
    },
    { sql: "INSERT INTO historia (pedido, estado, nota, usuario, fecha) VALUES (?, ?, ?, ?, ?)", args: [p.id, estado, nota, c.usuario.id, ahora] },
  ]
  if (estado === "cancelado") {
    const lineas = await c.bd.todas("SELECT clave, SUM(cantidad) AS n FROM lineas WHERE pedido = ? GROUP BY clave", [p.id])
    cambios.push(
      ...lineas.map((l) => ({ sql: "UPDATE productos SET cantidad = cantidad + ?, actualizado = ? WHERE clave = ?", args: [l.n, ahora, l.clave] })),
      ...insertarVarias("movimientos", ["clave", "tipo", "cantidad", "motivo", "usuario", "pedido", "fecha"], lineas.map((l) => [l.clave, "devolucion", l.n, "Pedido cancelado", c.usuario.id, p.id, ahora])),
      SUBIR_VERSION,
    )
  }
  try {
    await c.bd.escribir(cambios)
  } catch (e) {
    if (e.restriccion) throw new Fallo(409, "cambio", "Alguien más acaba de cambiar este pedido. Ya te mostramos cómo quedó.")
    throw e
  }
}

export async function cambiar(c) {
  const p = await c.bd.una("SELECT * FROM pedidos WHERE id = ?", [c.params.id]), b = c.cuerpo
  if (!p) throw new Fallo(404, "no-existe", "No encontramos ese pedido.")
  if (b.estado) {
    if (b.desde && b.desde !== p.estado) throw new Fallo(409, "cambio", "Alguien más acaba de cambiar este pedido. Ya te mostramos cómo quedó.")
    if (!siguientes(p).includes(b.estado)) throw new Fallo(409, "estado", `Un pedido «${ESTADOS[p.estado]}» no puede pasar a «${ESTADOS[b.estado] || b.estado}».`)
    await pasar(c, p, b.estado, linea(b.nota, 160), b.guia == null ? p.guia : linea(b.guia, 80))
  } else {
    const costo = b.costoEnvio === undefined ? p.costo_envio : b.costoEnvio === null || b.costoEnvio === "" ? null : entero(b.costoEnvio, 0, 10000000)
    if (costo === null && b.costoEnvio) throw new Fallo(400, "costo", "Escribe el costo del envío en pesos, sin centavos.", { campo: "costoEnvio" })
    await c.bd.escribir([{ sql: "UPDATE pedidos SET costo_envio = ?, guia = ?, actualizado = ? WHERE id = ?", args: [costo, b.guia === undefined ? p.guia : linea(b.guia, 80), new Date().toISOString(), p.id] }])
  }
  return { pedido: await uno(c.bd, p.id) }
}

/* ------------------------------------------- clientes: el CRM de la tienda */

/** Todos los que tienen cuenta o han pedido algo, con lo que han comprado. */
async function todosLosClientes(bd) {
  const [cuentas, ventas, fichas] = await bd.varias([
    { sql: "SELECT id, nombre, correo, celular, ciudad, creado, ultimo_ingreso, activo FROM usuarios WHERE rol = 'cliente'" },
    { sql: "SELECT usuario, nombre, celular, correo, ciudad, estado, subtotal, copias, creado FROM pedidos ORDER BY creado" },
    { sql: "SELECT cliente, notas, etiquetas FROM fichas" },
  ])
  const gente = new Map(), notas = new Map(fichas.map((f) => [f.cliente, f]))
  const nuevo = (id, d) => ({ id, pedidos: 0, vendidos: 0, comprado: 0, copias: 0, abiertos: 0, cancelados: 0, primero: null, ultimo: null, ...d })
  for (const u of cuentas) gente.set("u:" + u.id, nuevo("u:" + u.id, { cuenta: true, activo: !!u.activo, nombre: u.nombre, correo: u.correo, celular: u.celular, ciudad: u.ciudad, desde: u.creado, ingreso: u.ultimo_ingreso }))
  for (const p of ventas) {
    const id = p.usuario ? "u:" + p.usuario : "t:" + soloNumeros(p.celular)
    if (!gente.has(id)) gente.set(id, nuevo(id, { cuenta: false, activo: true, desde: p.creado }))
    const g = gente.get(id)
    // sin cuenta, los datos son los del pedido más reciente
    if (!g.cuenta) Object.assign(g, { nombre: p.nombre, celular: p.celular, correo: p.correo || g.correo || "", ciudad: p.ciudad || g.ciudad || "" })
    else if (!g.ciudad) g.ciudad = p.ciudad
    g.pedidos++
    g.primero ||= p.creado
    g.ultimo = p.creado
    if (VENDIDOS.includes(p.estado)) {
      g.vendidos++
      g.comprado += p.subtotal
      g.copias += p.copias
    }
    if (p.estado === "cancelado") g.cancelados++
    else if (p.estado !== "entregado") g.abiertos++
  }
  for (const g of gente.values()) {
    const f = notas.get(g.id)
    g.notas = f ? f.notas : ""
    g.etiquetas = f && f.etiquetas ? f.etiquetas.split(",") : []
  }
  return [...gente.values()]
}

const ORDEN_CLIENTES = {
  ultimo: (a, b) => (b.ultimo || b.desde).localeCompare(a.ultimo || a.desde),
  comprado: (a, b) => b.comprado - a.comprado,
  pedidos: (a, b) => b.pedidos - a.pedidos || b.comprado - a.comprado,
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, "es"),
}
export async function clientes(c) {
  const p = c.url.searchParams, todos = await todosLosClientes(c.bd), ver = p.get("ver") || ""
  const q = plano(linea(p.get("q"), 60)), n = soloNumeros(q)
  const lista = todos
    .filter((g) => (ver === "cuenta" ? g.cuenta : ver === "invitados" ? !g.cuenta : ver === "abiertos" ? g.abiertos > 0 : true))
    .filter((g) => !q || plano([g.nombre, g.correo, g.ciudad, g.etiquetas.join(" ")].join(" ")).includes(q) || (n.length >= 4 && soloNumeros(g.celular).includes(n)))
    .sort(ORDEN_CLIENTES[p.get("orden")] || ORDEN_CLIENTES.ultimo)
  const pagina = entero(p.get("pagina") || 1, 1, 1e5) || 1
  return {
    total: lista.length, pagina, paginas: Math.max(1, Math.ceil(lista.length / 15)), clientes: lista.slice((pagina - 1) * 15, pagina * 15),
    resumen: { todos: todos.length, cuenta: todos.filter((g) => g.cuenta).length, repiten: todos.filter((g) => g.pedidos - g.cancelados > 1).length, abiertos: todos.filter((g) => g.abiertos > 0).length },
  }
}

export async function cliente(c) {
  const id = decodeURIComponent(c.params.id), g = (await todosLosClientes(c.bd)).find((x) => x.id === id)
  if (!g) throw new Fallo(404, "no-existe", "No encontramos a ese cliente.")
  const filas = g.cuenta
    ? await c.bd.todas("SELECT * FROM pedidos WHERE usuario = ? ORDER BY creado DESC LIMIT 40", [id.slice(2)])
    : (await c.bd.todas("SELECT * FROM pedidos WHERE usuario IS NULL ORDER BY creado DESC")).filter((p) => "t:" + soloNumeros(p.celular) === id).slice(0, 40)
  return { cliente: g, pedidos: await conLineas(c.bd, filas, completo) }
}

export async function anotarCliente(c) {
  const id = decodeURIComponent(c.params.id)
  if (!(await todosLosClientes(c.bd)).some((x) => x.id === id)) throw new Fallo(404, "no-existe", "No encontramos a ese cliente.")
  const etiquetas = [...new Set((Array.isArray(c.cuerpo.etiquetas) ? c.cuerpo.etiquetas : []).map((e) => linea(e, 24).replace(/,/g, "")).filter(Boolean))].slice(0, 8)
  await c.bd.escribir([{
    sql: "INSERT INTO fichas (cliente, notas, etiquetas, usuario, actualizado) VALUES (?, ?, ?, ?, ?) ON CONFLICT (cliente) DO UPDATE SET notas = excluded.notas, etiquetas = excluded.etiquetas, usuario = excluded.usuario, actualizado = excluded.actualizado",
    args: [id, parrafo(c.cuerpo.notas, 2000), etiquetas.join(","), c.usuario.id, new Date().toISOString()],
  }])
  return cliente(c)
}
