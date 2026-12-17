// Codex Hobby Center — cuentas, sesiones y permisos. Clientes y staff usan las mismas cuentas: lo que
// cada quien puede hacer lo decide su rol, y se revisa aquí, en el servidor, en cada pedido.

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { ajuste } from "./esquema.mjs"
import { celular, correo as leerCorreo, Fallo, linea } from "./util.mjs"
import { cargarPublicado } from "./catalogo.mjs"

export const ROLES = {
  admin: { nombre: "Administración", puede: ["resumen", "pedidos", "clientes", "inventario", "cargar", "usuarios"] },
  ventas: { nombre: "Ventas", puede: ["resumen", "pedidos", "clientes", "inventario", "cargar"] },
  inventario: { nombre: "Inventario", puede: ["inventario", "cargar"] },
  cliente: { nombre: "Cliente", puede: [] },
}
export const esStaff = (u) => !!u && u.rol !== "cliente"
export const puede = (u, permiso) => !!u && ROLES[u.rol].puede.includes(permiso)

const HORA = 3600e3, DIA = 24 * HORA
// la sesión se renueva con el uso; la del staff dura menos porque abre datos de otras personas
const DURA = { cliente: 60 * DIA, staff: 12 * HORA }

/** Lo que el navegador puede saber de una cuenta. */
export function perfil(u) {
  return {
    id: u.id, nombre: u.nombre, correo: u.correo, celular: u.celular, rol: u.rol, rolNombre: ROLES[u.rol].nombre, puede: ROLES[u.rol].puede,
    entrega: { metodo: u.metodo, direccion: u.direccion, ciudad: u.ciudad },
  }
}

/* -------------------------------------------------------------- claves */

const derivar = promisify(scrypt)
const N = 15, R = 8, P = 3 // 2^15 vueltas con 32 MB: lo que recomienda OWASP para scrypt

export async function guardarClave(clave) {
  const sal = randomBytes(16)
  const h = await derivar(clave.normalize("NFKC"), sal, 32, { N: 2 ** N, r: R, p: P, maxmem: 2 ** 26 })
  return `scrypt$${N}$${R}$${P}$${sal.toString("base64url")}$${h.toString("base64url")}`
}
// cuando el correo no existe se compara contra esta, para que la respuesta tarde lo mismo
const NINGUNA = `scrypt$${N}$${R}$${P}$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(32).toString("base64url")}`
export async function compararClave(clave, guardada) {
  const [, n, r, p, sal, h] = (guardada || NINGUNA).split("$")
  const bien = Buffer.from(h, "base64url")
  const es = await derivar(String(clave).normalize("NFKC").slice(0, 400), Buffer.from(sal, "base64url"), bien.length, { N: 2 ** n, r: +r, p: +p, maxmem: 2 ** 27 })
  return timingSafeEqual(es, bien) && !!guardada
}

const FACILES = /^(?:(.)\1+|0?123456789?0?|1234567890?|987654321|password\d*|contrase[nñ]a\d*|clave\d*|qwerty\w*|asdf\w*|abc12345?\w?|iloveyou|teamo\d*|colombia\d*|magic\d*|codex\w*|admin\w*)$/i
export function revisarClave(clave, { correo = "", staff = false } = {}) {
  const min = staff ? 10 : 8
  if (typeof clave !== "string" || clave.length < min) throw new Fallo(400, "clave", `La clave debe tener al menos ${min} caracteres.`, { campo: "clave" })
  if (clave.length > 200) throw new Fallo(400, "clave", "La clave no puede pasar de 200 caracteres.", { campo: "clave" })
  const nombre = correo.split("@")[0]
  if (FACILES.test(clave) || (nombre.length >= 4 && clave.toLowerCase().includes(nombre)))
    throw new Fallo(400, "clave", "Esa clave es muy fácil de adivinar. Prueba con tres o cuatro palabras que no tengan relación.", { campo: "clave" })
}

/* ------------------------------------------------------------ sesiones */

const huella = (t) => createHash("sha256").update(t).digest("hex")
const nombreGalleta = (c) => (c.segura ? "__Host-chc" : "chc")
function ponerGalleta(c, token, dura) {
  c.galletas.push(`${nombreGalleta(c)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(dura / 1000)}${c.segura ? "; Secure" : ""}`)
}
function leerGalleta(c) {
  const todas = c.pedido.headers.get("cookie") || ""
  for (const parte of todas.split(";")) {
    const i = parte.indexOf("=")
    if (parte.slice(0, i).trim() === nombreGalleta(c)) return parte.slice(i + 1).trim()
  }
  return ""
}
const dura = (rol) => (rol === "cliente" ? DURA.cliente : DURA.staff)

// «Chrome en Windows»: para que la persona reconozca sus sesiones
function equipo(agente = "") {
  const nav = /Edg/.test(agente) ? "Edge" : /OPR|Opera/.test(agente) ? "Opera" : /Firefox/.test(agente) ? "Firefox" : /Chrome|CriOS/.test(agente) ? "Chrome" : /Safari/.test(agente) ? "Safari" : "Navegador"
  const so = /iPhone/.test(agente) ? "iPhone" : /iPad/.test(agente) ? "iPad" : /Android/.test(agente) ? "Android" : /Windows/.test(agente) ? "Windows" : /Mac OS/.test(agente) ? "Mac" : /Linux/.test(agente) ? "Linux" : ""
  return so ? `${nav} en ${so}` : nav
}

export async function abrirSesion(c, u) {
  const token = randomBytes(32).toString("base64url"), ahora = new Date()
  await c.bd.escribir([
    { sql: "DELETE FROM sesiones WHERE usuario = ? AND vence <= ?", args: [u.id, ahora.toISOString()] },
    {
      sql: "INSERT INTO sesiones (id, usuario, creada, vence, equipo) VALUES (?, ?, ?, ?, ?)",
      args: [huella(token), u.id, ahora.toISOString(), new Date(+ahora + dura(u.rol)).toISOString(), equipo(c.pedido.headers.get("user-agent") || "")],
    },
    { sql: "UPDATE usuarios SET ultimo_ingreso = ? WHERE id = ?", args: [ahora.toISOString(), u.id] },
  ])
  ponerGalleta(c, token, dura(u.rol))
}

/** Quién está pidiendo: la cuenta de la sesión, o null. */
export async function leerSesion(c) {
  const token = leerGalleta(c)
  if (!token) return null
  const id = huella(token), ahora = Date.now()
  const u = await c.bd.una("SELECT u.*, s.id AS sesion, s.vence AS sesion_vence FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.id = ?", [id])
  if (!u || !u.activo || Date.parse(u.sesion_vence) <= ahora) {
    ponerGalleta(c, "", 0)
    return null
  }
  if (Date.parse(u.sesion_vence) - ahora < dura(u.rol) / 2) {
    await c.bd.escribir([{ sql: "UPDATE sesiones SET vence = ? WHERE id = ?", args: [new Date(ahora + dura(u.rol)).toISOString(), id] }])
    ponerGalleta(c, token, dura(u.rol))
  }
  return u
}

/* -------------------------------------------------------------- frenos */

let sales = new WeakMap()
/** Una huella de algo que no conviene guardar tal cual (una dirección IP, un correo que falló). */
export async function huellaDe(c, que, valor) {
  let sal = sales.get(c.bd)
  if (!sal) {
    await c.bd.escribir([{ sql: "INSERT INTO ajustes (clave, valor) VALUES ('sal', ?) ON CONFLICT (clave) DO NOTHING", args: [randomBytes(24).toString("base64url")] }])
    sales.set(c.bd, (sal = await ajuste(c.bd, "sal")))
  }
  return que + ":" + huella(sal + valor).slice(0, 32)
}
/** reglas: [[huella, máximo, segundos]…]. Si alguna se pasó, no deja seguir. */
export async function frenar(c, reglas) {
  const ahora = Date.now()
  const r = await c.bd.varias(reglas.map(([q, , s]) => ({ sql: "SELECT COUNT(*) AS n FROM intentos WHERE quien = ? AND cuando > ?", args: [q, ahora - s * 1000] })))
  if (r.some((f, i) => f[0].n >= reglas[i][1])) throw new Fallo(429, "muchos-intentos", "Van demasiados intentos seguidos. Espera unos minutos y vuelve a probar.")
}
export function anotarIntento(quienes) {
  return quienes.map((q) => ({ sql: "INSERT INTO intentos (quien, cuando) VALUES (?, ?)", args: [q, Date.now()] }))
}

/* ------------------------------------------------------ crear y entrar */

const estaInstalada = async (bd) => !!(await bd.una("SELECT 1 AS si FROM usuarios WHERE rol = 'admin' AND clave IS NOT NULL LIMIT 1"))
/** La tienda usa la base desde que existe la cuenta de administración: antes, nadie vería los pedidos. */
export const tiendaAbierta = async (bd) => !!(await bd.una("SELECT 1 AS si FROM ajustes WHERE clave = 'base' AND EXISTS (SELECT 1 FROM usuarios WHERE rol = 'admin' AND clave IS NOT NULL)"))

function datosPersona(b, { celularObligatorio = false } = {}) {
  const nombre = linea(b.nombre, 60), correo = leerCorreo(b.correo), cel = celular(b.celular)
  if (nombre.length < 2) throw new Fallo(400, "nombre", "Escribe tu nombre.", { campo: "nombre" })
  if (!correo) throw new Fallo(400, "correo", "Revisa el correo: debe verse como nombre@ejemplo.com.", { campo: "correo" })
  if (!cel && (celularObligatorio || linea(b.celular))) throw new Fallo(400, "celular", "Escribe un celular de al menos 7 números.", { campo: "celular" })
  return { nombre, correo, celular: cel }
}

export async function crear(c) {
  if (!(await tiendaAbierta(c.bd))) throw new Fallo(503, "sin-instalar", "Las cuentas todavía no están abiertas.")
  const d = datosPersona(c.cuerpo, { celularObligatorio: true })
  if (c.cuerpo.acepta !== true) throw new Fallo(400, "acepta", "Para crear la cuenta necesitamos que autorices el uso de tus datos.", { campo: "acepta" })
  revisarClave(c.cuerpo.clave, { correo: d.correo })
  const ip = await huellaDe(c, "crear", c.ip)
  await frenar(c, [[ip, 10, 3600]])
  const u = { id: crypto.randomUUID(), ...d, rol: "cliente", metodo: "", direccion: "", ciudad: "" }
  const clave = await guardarClave(c.cuerpo.clave)
  try {
    await c.bd.escribir([
      ...anotarIntento([ip]),
      { sql: "INSERT INTO usuarios (id, correo, nombre, celular, clave, rol, creado) VALUES (?, ?, ?, ?, ?, 'cliente', ?)", args: [u.id, u.correo, u.nombre, u.celular, clave, new Date().toISOString()] },
    ])
  } catch (e) {
    if (e.restriccion) throw new Fallo(409, "existe", "Ya hay una cuenta con ese correo. Entra con tu clave o pídenos un enlace para cambiarla.", { campo: "correo" })
    throw e
  }
  await abrirSesion(c, u)
  return { usuario: perfil(u) }
}

export async function entrar(c) {
  const correo = leerCorreo(c.cuerpo.correo), clave = String(c.cuerpo.clave || "")
  if (!correo || !clave) throw new Fallo(400, "datos", "Escribe tu correo y tu clave.")
  const q = await Promise.all([huellaDe(c, "entrar", correo + "|" + c.ip), huellaDe(c, "correo", correo), huellaDe(c, "ip", c.ip)])
  await frenar(c, [[q[0], 8, 900], [q[1], 40, 900], [q[2], 60, 900]])
  const u = await c.bd.una("SELECT * FROM usuarios WHERE correo = ?", [correo])
  if (!(await compararClave(clave, u && u.clave))) {
    await c.bd.escribir(anotarIntento(q))
    throw new Fallo(401, "datos", "El correo o la clave no coinciden.")
  }
  if (!u.activo) throw new Fallo(403, "inactiva", "Esta cuenta está desactivada. Escríbele a la tienda.")
  await c.bd.escribir([{ sql: "DELETE FROM intentos WHERE quien = ?", args: [q[0]] }])
  await abrirSesion(c, u)
  return { usuario: perfil(u) }
}

export async function salir(c) {
  const token = leerGalleta(c)
  if (token) await c.bd.escribir([{ sql: "DELETE FROM sesiones WHERE id = ?", args: [huella(token)] }])
  ponerGalleta(c, "", 0)
  return { ok: true }
}

/* ----------------------------------------------------------- mi cuenta */

export async function yo(c) {
  return { usuario: c.usuario ? perfil(c.usuario) : null }
}

export async function editar(c) {
  const b = c.cuerpo, d = datosPersona({ ...b, correo: c.usuario.correo }, { celularObligatorio: c.usuario.rol === "cliente" })
  const metodo = ["envio", "personal"].includes(b.metodo) ? b.metodo : ""
  const direccion = linea(b.direccion, 120), ciudad = linea(b.ciudad, 60)
  await c.bd.escribir([{ sql: "UPDATE usuarios SET nombre = ?, celular = ?, metodo = ?, direccion = ?, ciudad = ? WHERE id = ?", args: [d.nombre, d.celular, metodo, direccion, ciudad, c.usuario.id] }])
  return { usuario: perfil({ ...c.usuario, ...d, metodo, direccion, ciudad }) }
}

async function pedirClave(c, clave) {
  const q = await huellaDe(c, "clave", c.usuario.id)
  await frenar(c, [[q, 8, 900]])
  if (await compararClave(clave, c.usuario.clave)) return
  await c.bd.escribir(anotarIntento([q]))
  throw new Fallo(400, "actual", "Esa no es tu clave de ahora.", { campo: "actual" })
}

export async function cambiarClave(c) {
  await pedirClave(c, c.cuerpo.actual)
  revisarClave(c.cuerpo.clave, { correo: c.usuario.correo, staff: esStaff(c.usuario) })
  await c.bd.escribir([
    { sql: "UPDATE usuarios SET clave = ? WHERE id = ?", args: [await guardarClave(c.cuerpo.clave), c.usuario.id] },
    // quien haya entrado con la clave vieja queda por fuera
    { sql: "DELETE FROM sesiones WHERE usuario = ? AND id <> ?", args: [c.usuario.id, c.usuario.sesion] },
    { sql: "DELETE FROM enlaces WHERE usuario = ?", args: [c.usuario.id] },
  ])
  return { ok: true }
}

export async function borrarCuenta(c) {
  if (esStaff(c.usuario)) throw new Fallo(400, "staff", "Las cuentas del staff las retira alguien de administración, en Usuarios y roles.")
  await pedirClave(c, c.cuerpo.actual)
  const abiertos = await c.bd.una("SELECT COUNT(*) AS n FROM pedidos WHERE usuario = ? AND estado NOT IN ('entregado', 'cancelado')", [c.usuario.id])
  if (abiertos.n) throw new Fallo(409, "pedidos", "Tienes pedidos en curso. Cuando los recibas o los canceles podrás borrar la cuenta.")
  const id = c.usuario.id
  await c.bd.escribir([
    // las ventas se conservan como registro de la tienda, ya sin cuenta
    { sql: "UPDATE pedidos SET usuario = NULL WHERE usuario = ?", args: [id] },
    ...["DELETE FROM sesiones WHERE usuario = ?", "DELETE FROM enlaces WHERE usuario = ?", "DELETE FROM usuarios WHERE id = ?"].map((sql) => ({ sql, args: [id] })),
    { sql: "DELETE FROM fichas WHERE cliente = ?", args: ["u:" + id] },
  ])
  ponerGalleta(c, "", 0)
  return { ok: true }
}

/* ---------------------------------------- enlaces para elegir la clave */

/** Crea un enlace de un solo uso. El anterior deja de servir. Devuelve el código, que no queda guardado. */
export async function crearEnlace(bd, usuario, dias, quien) {
  const token = randomBytes(32).toString("base64url"), ahora = Date.now()
  await bd.escribir([
    { sql: "DELETE FROM enlaces WHERE usuario = ?", args: [usuario] },
    { sql: "INSERT INTO enlaces (id, usuario, creado, vence, creado_por) VALUES (?, ?, ?, ?, ?)", args: [huella(token), usuario, new Date(ahora).toISOString(), new Date(ahora + dias * DIA).toISOString(), quien] },
  ])
  return token
}
async function duenoDelEnlace(c) {
  const u = await c.bd.una("SELECT u.*, e.vence AS enlace_vence FROM enlaces e JOIN usuarios u ON u.id = e.usuario WHERE e.id = ?", [huella(String(c.cuerpo.enlace || ""))])
  if (!u || !u.activo || Date.parse(u.enlace_vence) <= Date.now()) throw new Fallo(410, "enlace", "Este enlace ya se usó o se venció. Pídele otro a la tienda.")
  return u
}
export async function verEnlace(c) {
  const u = await duenoDelEnlace(c)
  return { nombre: u.nombre, correo: u.correo, staff: esStaff(u), nueva: !u.clave }
}
export async function usarEnlace(c) {
  const u = await duenoDelEnlace(c)
  revisarClave(c.cuerpo.clave, { correo: u.correo, staff: esStaff(u) })
  await c.bd.escribir([
    { sql: "UPDATE usuarios SET clave = ? WHERE id = ?", args: [await guardarClave(c.cuerpo.clave), u.id] },
    { sql: "DELETE FROM enlaces WHERE usuario = ?", args: [u.id] },
    { sql: "DELETE FROM sesiones WHERE usuario = ?", args: [u.id] },
  ])
  await abrirSesion(c, u)
  return { usuario: perfil(u) }
}

/* --------------------------------------------------- la primera cuenta */

/** Qué falta para usar el panel: se consulta antes de entrar. */
export async function inicioStaff(c) {
  const instalada = await estaInstalada(c.bd)
  return {
    instalada, demo: (await ajuste(c.bd, "demo")) === "si", usuario: c.usuario ? perfil(c.usuario) : null,
    ...(instalada ? {} : { pideCodigo: !c.deConfianza, hayCodigo: c.deConfianza || !!c.entorno.CODIGO_INSTALACION }),
  }
}

/**
 * Crea la primera cuenta de administración. Solo funciona mientras no haya ninguna y con el código de
 * instalación (variable CODIGO_INSTALACION): así nadie se adelanta cuando la página ya está publicada.
 * En tu propio equipo, con npm run dev, no hace falta el código.
 */
export async function instalar(c) {
  if (await estaInstalada(c.bd)) throw new Fallo(409, "instalada", "La tienda ya tiene una cuenta de administración. Entra con ella.")
  if (!c.deConfianza) {
    const bueno = String(c.entorno.CODIGO_INSTALACION || "")
    if (bueno.length < 12) throw new Fallo(503, "sin-codigo", "Falta la variable CODIGO_INSTALACION, de 12 caracteres o más, donde está publicada la página.")
    const ip = await huellaDe(c, "instalar", c.ip)
    await frenar(c, [[ip, 10, 3600]])
    if (!timingSafeEqual(Buffer.from(huella(bueno)), Buffer.from(huella(String(c.cuerpo.codigo || "").trim())))) {
      await c.bd.escribir(anotarIntento([ip]))
      throw new Fallo(403, "codigo", "Ese no es el código de instalación.", { campo: "codigo" })
    }
  }
  const d = datosPersona(c.cuerpo)
  revisarClave(c.cuerpo.clave, { correo: d.correo, staff: true })
  const u = { id: crypto.randomUUID(), ...d, rol: "admin", metodo: "", direccion: "", ciudad: "" }
  const [r] = await c.bd.escribir([{
    sql: "INSERT INTO usuarios (id, correo, nombre, celular, clave, rol, creado) SELECT ?, ?, ?, ?, ?, 'admin', ? WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE rol = 'admin')",
    args: [u.id, u.correo, u.nombre, u.celular, await guardarClave(c.cuerpo.clave), new Date().toISOString()],
  }])
  if (!r.cambios) throw new Fallo(409, "instalada", "La tienda ya tiene una cuenta de administración. Entra con ella.")
  await cargarPublicado(c.bd, u.id)
  await abrirSesion(c, u)
  return { usuario: perfil(u) }
}
