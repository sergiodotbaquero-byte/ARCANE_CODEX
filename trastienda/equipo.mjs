// Codex Hobby Center — usuarios y roles: quién trabaja en la tienda y qué puede hacer. Solo administración.

import { correo as leerCorreo, celular, esUuid, Fallo, linea, plano } from "./util.mjs"
import { crearEnlace, ROLES } from "./cuentas.mjs"

const DIAS_INVITACION = 7, DIAS_CLAVE = 2

function ver(u) {
  return { id: u.id, nombre: u.nombre, correo: u.correo, celular: u.celular, rol: u.rol, rolNombre: ROLES[u.rol].nombre, activo: !!u.activo, entro: u.ultimo_ingreso, creado: u.creado, pendiente: !u.clave }
}

export async function listar(c) {
  const q = plano(linea(c.url.searchParams.get("q"), 60)), ver_ = c.url.searchParams.get("ver") || "staff"
  const todos = await c.bd.todas("SELECT * FROM usuarios ORDER BY CASE rol WHEN 'admin' THEN 0 WHEN 'ventas' THEN 1 WHEN 'inventario' THEN 2 ELSE 3 END, nombre")
  const lista = todos.filter((u) => (ver_ === "staff" ? u.rol !== "cliente" : ver_ === "clientes" ? u.rol === "cliente" : true) && (!q || plano(u.nombre + " " + u.correo).includes(q)))
  return {
    usuarios: lista.slice(0, 100).map(ver), total: lista.length,
    roles: Object.entries(ROLES).map(([id, r]) => ({ id, nombre: r.nombre, puede: r.puede })),
    cuenta: { staff: todos.filter((u) => u.rol !== "cliente").length, clientes: todos.filter((u) => u.rol === "cliente").length },
  }
}

/** Invita a alguien al staff. Devuelve un enlace de un solo uso para que elija su clave. */
export async function invitar(c) {
  const b = c.cuerpo, nombre = linea(b.nombre, 60), correo = leerCorreo(b.correo)
  if (nombre.length < 2) throw new Fallo(400, "nombre", "Escribe el nombre de la persona.", { campo: "nombre" })
  if (!correo) throw new Fallo(400, "correo", "Revisa el correo: debe verse como nombre@ejemplo.com.", { campo: "correo" })
  if (!ROLES[b.rol] || b.rol === "cliente") throw new Fallo(400, "rol", "Elige qué rol va a tener.", { campo: "rol" })
  const id = crypto.randomUUID()
  try {
    await c.bd.escribir([{ sql: "INSERT INTO usuarios (id, correo, nombre, celular, rol, creado) VALUES (?, ?, ?, ?, ?, ?)", args: [id, correo, nombre, celular(b.celular), b.rol, new Date().toISOString()] }])
  } catch (e) {
    if (e.restriccion) throw new Fallo(409, "existe", "Ya hay una cuenta con ese correo. Búscala en la lista y cámbiale el rol.", { campo: "correo" })
    throw e
  }
  return { enlace: await crearEnlace(c.bd, id, DIAS_INVITACION, c.usuario.id), dias: DIAS_INVITACION, usuario: ver(await uno(c, id)) }
}

async function uno(c, id) {
  const u = esUuid(id) && (await c.bd.una("SELECT * FROM usuarios WHERE id = ?", [id]))
  if (!u) throw new Fallo(404, "no-existe", "No encontramos esa cuenta.")
  return u
}

/** Cambia el rol o desactiva una cuenta. Siempre queda al menos una persona en administración. */
export async function cambiar(c) {
  const u = await uno(c, c.params.id), b = c.cuerpo
  const rol = b.rol === undefined ? u.rol : b.rol, activo = b.activo === undefined ? u.activo : b.activo ? 1 : 0
  if (!ROLES[rol]) throw new Fallo(400, "rol", "Ese rol no existe.")
  if (rol === u.rol && activo === u.activo) return { usuario: ver(u) }
  const [r] = await c.bd.escribir([
    {
      sql: `UPDATE usuarios SET rol = ?, activo = ? WHERE id = ? AND ((? = 'admin' AND ? = 1) OR rol <> 'admin'
            OR (SELECT COUNT(*) FROM usuarios o WHERE o.rol = 'admin' AND o.activo = 1 AND o.clave IS NOT NULL AND o.id <> ?) > 0)`,
      args: [rol, activo, u.id, rol, activo, u.id],
    },
    // los permisos nuevos valen desde ya: la persona vuelve a entrar
    { sql: "DELETE FROM sesiones WHERE usuario = ? AND usuario <> ?", args: [u.id, c.usuario.id] },
  ])
  if (!r.cambios) throw new Fallo(409, "ultimo", "Es la única cuenta de administración activa. Nombra primero a otra persona.")
  return { usuario: ver(await uno(c, u.id)) }
}

/** Un enlace de un solo uso para que alguien elija una clave nueva. Se le manda por mensaje. */
export async function enlaceClave(c) {
  const u = await uno(c, c.params.id)
  if (!u.activo) throw new Fallo(409, "inactiva", "Esa cuenta está desactivada. Actívala primero.")
  return { enlace: await crearEnlace(c.bd, u.id, u.clave ? DIAS_CLAVE : DIAS_INVITACION, c.usuario.id), dias: u.clave ? DIAS_CLAVE : DIAS_INVITACION, staff: u.rol !== "cliente" }
}
