// Codex Hobby Center — la puerta de entrada del servidor: recibe cada pedido a /api/…, revisa de dónde
// viene y quién lo hace, y lo lleva a la función que lo atiende.
//
// Es la misma en los dos sitios: en Netlify la llama netlify/functions/api.mjs y en tu equipo
// scripts/servidor.mjs. Las dos le pasan un Request y reciben un Response.

import { join } from "node:path"
import { abrirBD, ErrorBD } from "./bd.mjs"
import { prepararTablas } from "./esquema.mjs"
import { Fallo } from "./util.mjs"
import { cambiosPublicos, cargarPublicado } from "./catalogo.mjs"
import * as cuentas from "./cuentas.mjs"
import * as pedidos from "./pedidos.mjs"
import * as inventario from "./inventario.mjs"
import * as cartas from "./cartas.mjs"
import * as informes from "./informes.mjs"
import * as equipo from "./equipo.mjs"

// [método, ruta, quién puede, función]. «nadie en especial» es "", con cuenta "cuenta", y lo demás son
// los permisos de los roles (cuentas.mjs).
const RUTAS = [
  ["GET", "catalogo", "", catalogo],
  ["POST", "pedidos", "", pedidos.crear],

  ["GET", "cuenta", "", cuentas.yo],
  ["POST", "cuenta/crear", "", cuentas.crear],
  ["POST", "cuenta/entrar", "", cuentas.entrar],
  ["POST", "cuenta/salir", "", cuentas.salir],
  ["POST", "cuenta/enlace/ver", "", cuentas.verEnlace],
  ["POST", "cuenta/enlace", "", cuentas.usarEnlace],
  ["PATCH", "cuenta", "cuenta", cuentas.editar],
  ["POST", "cuenta/clave", "cuenta", cuentas.cambiarClave],
  ["POST", "cuenta/borrar", "cuenta", cuentas.borrarCuenta],
  ["GET", "cuenta/pedidos", "cuenta", pedidos.mios],
  ["POST", "cuenta/pedidos/reclamar", "cuenta", pedidos.reclamar],
  ["POST", "cuenta/pedidos/:id/cancelar", "cuenta", pedidos.cancelarMio],

  ["GET", "staff/inicio", "", cuentas.inicioStaff],
  ["POST", "staff/instalar", "", cuentas.instalar],
  ["GET", "staff/contadores", "pedidos", informes.contadores],
  ["GET", "staff/resumen", "resumen", informes.resumen],
  ["GET", "staff/pedidos", "pedidos", pedidos.listar],
  ["GET", "staff/pedidos/:id", "pedidos", pedidos.ver],
  ["PATCH", "staff/pedidos/:id", "pedidos", pedidos.cambiar],
  ["GET", "staff/clientes", "clientes", pedidos.clientes],
  ["GET", "staff/clientes/:id", "clientes", pedidos.cliente],
  ["PATCH", "staff/clientes/:id", "clientes", pedidos.anotarCliente],
  ["GET", "staff/inventario", "inventario", inventario.listar],
  ["GET", "staff/inventario.csv", "inventario", inventario.exportar],
  ["GET", "staff/ediciones", "inventario", inventario.ediciones],
  ["GET", "staff/productos/:clave", "inventario", inventario.ver],
  ["POST", "staff/productos/:clave/mover", "inventario", inventario.mover],
  ["POST", "staff/productos/:clave/precio", "inventario", inventario.fijarPrecio],
  ["GET", "staff/movimientos", "inventario", inventario.movimientos],
  ["POST", "staff/precios", "inventario", (c) => cartas.refrescarPrecios(c.bd, { maximo: 450, horas: 1 })],
  ["POST", "staff/cartas/identificar", "cargar", cartas.identificar],
  ["POST", "staff/cartas/espanol", "cargar", cartas.espanol],
  ["GET", "staff/lotes", "cargar", inventario.lotes],
  ["POST", "staff/lotes", "cargar", inventario.guardarLote],
  ["POST", "staff/lotes/:id/deshacer", "cargar", inventario.deshacerLote],
  ["GET", "staff/usuarios", "usuarios", equipo.listar],
  ["POST", "staff/usuarios", "usuarios", equipo.invitar],
  ["PATCH", "staff/usuarios/:id", "usuarios", equipo.cambiar],
  ["POST", "staff/usuarios/:id/enlace", "usuarios", equipo.enlaceClave],
].map(([metodo, ruta, permiso, funcion]) => ({
  metodo, permiso, funcion,
  patron: new RegExp("^" + ruta.replace(/[.]/g, "\\.").replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$"),
}))

/* ---------------------------------------------------------- la base */

let abierta = null
/** Abre la base una sola vez y deja sus tablas al día. */
export async function laBase(entorno = process.env, { enNube = false } = {}) {
  if (!entorno.TURSO_DATABASE_URL && enNube) throw new Fallo(503, "sin-base", "La base de datos todavía no está conectada.")
  abierta ||= abrirBD({
    url: entorno.TURSO_DATABASE_URL, token: entorno.TURSO_AUTH_TOKEN,
    archivo: entorno.BD_ARCHIVO || join(process.cwd(), "datos", "tienda.db"),
  }).then(async (bd) => {
    await prepararTablas(bd)
    return bd
  })
  try {
    return await abierta
  } catch (e) {
    abierta = null
    throw e
  }
}

/* -------------------------------------------------------- el catálogo */

/**
 * Lo que cambió desde la última publicación. Es público y lo pide cada visita, así que la red de Netlify
 * guarda una copia: la función (y la base) trabajan como mucho una vez por minuto.
 */
async function catalogo(c) {
  c.cabeceras["Cache-Control"] = "public, max-age=0, must-revalidate"
  if (c.enNube) c.cabeceras["Netlify-CDN-Cache-Control"] = "public, durable, s-maxage=60, stale-while-revalidate=600"
  // sin cuentas abiertas se dice qué falta: la tienda lo explica al tocar «Entrar» (cuenta.js)
  if (!(await cuentas.tiendaAbierta(c.bd))) return { activa: false, falta: "cuenta" }
  const r = await cambiosPublicos(c.bd), etiqueta = `W/"${r.version}-${r.base}"`
  c.cabeceras.ETag = etiqueta
  if (c.pedido.headers.get("if-none-match") === etiqueta) return new Response(null, { status: 304, headers: c.cabeceras })
  return r
}

/* --------------------------------------------------------- la puerta */

const LIMITE = 2 * 1024 * 1024

// Solo la propia página puede cambiar cosas: otra página abierta en el mismo navegador no puede usar la
// sesión de nadie. Los navegadores siempre dicen de dónde viene el pedido.
function deLaCasa(pedido, url) {
  const sitio = pedido.headers.get("sec-fetch-site"), origen = pedido.headers.get("origin")
  if (sitio && sitio !== "same-origin") return false
  if (!origen) return true
  try {
    const h = new URL(origen).host
    return h === url.host || h === pedido.headers.get("host")
  } catch {
    return false
  }
}

async function leerCuerpo(pedido) {
  if (!/^application\/json\b/i.test(pedido.headers.get("content-type") || "")) throw new Fallo(415, "formato", "El pedido no llegó en el formato esperado.")
  if (Number(pedido.headers.get("content-length")) > LIMITE) throw new Fallo(413, "grande", "Es demasiada información para un solo envío.")
  const t = await pedido.text()
  if (t.length > LIMITE) throw new Fallo(413, "grande", "Es demasiada información para un solo envío.")
  try {
    const j = JSON.parse(t || "{}")
    if (j && typeof j === "object" && !Array.isArray(j)) return j
  } catch {}
  throw new Fallo(400, "formato", "El pedido no llegó en el formato esperado.")
}

/**
 * contexto: { ip, bd, entorno, enNube, deConfianza }. deConfianza solo es verdad en npm run dev y desde
 * el mismo equipo.
 */
export async function manejar(pedido, contexto = {}) {
  const url = new URL(pedido.url)
  const c = {
    pedido, url, ip: contexto.ip || "desconocida", entorno: contexto.entorno || process.env, enNube: !!contexto.enNube, deConfianza: !!contexto.deConfianza,
    segura: url.protocol === "https:" || pedido.headers.get("x-forwarded-proto") === "https",
    cabeceras: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, galletas: [], cuerpo: {}, usuario: null,
  }
  const responder = (cuerpo, estado = 200) => {
    const esTexto = typeof cuerpo === "string"
    const r = cuerpo instanceof Response ? cuerpo : new Response(esTexto ? cuerpo : JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json; charset=utf-8", ...c.cabeceras } })
    for (const g of c.galletas) r.headers.append("Set-Cookie", g)
    return r
  }
  try {
    const ruta = url.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "")
    const posibles = RUTAS.map((r) => ({ r, m: r.patron.exec(ruta) })).filter((x) => x.m)
    if (!posibles.length) throw new Fallo(404, "ruta", "Esa dirección no existe.")
    const hallada = posibles.find((x) => x.r.metodo === pedido.method)
    if (!hallada) throw new Fallo(405, "metodo", "Esa acción no existe.")
    const { funcion, permiso } = hallada.r
    c.params = { ...hallada.m.groups }

    if (pedido.method !== "GET") {
      if (!deLaCasa(pedido, url)) throw new Fallo(403, "origen", "El pedido no viene de esta página.")
      c.cuerpo = await leerCuerpo(pedido)
    }
    c.bd = contexto.bd || (await laBase(c.entorno, c))
    // el catálogo es igual para todos: no mira la sesión, para que la copia de la red sirva a cualquiera
    if (funcion !== catalogo) c.usuario = await cuentas.leerSesion(c)
    if (permiso && !c.usuario) throw new Fallo(401, "entrar", "Tu sesión se cerró. Vuelve a entrar.")
    if (permiso && permiso !== "cuenta" && !cuentas.puede(c.usuario, permiso)) throw new Fallo(403, "permiso", "Tu rol no tiene permiso para esto.")
    // lo que trae una publicación nueva entra a la base la primera vez que alguien del staff la usa
    if (permiso && permiso !== "cuenta") await cargarPublicado(c.bd, c.usuario.id)
    return responder(await funcion(c))
  } catch (e) {
    c.cabeceras["Cache-Control"] = "no-store"
    delete c.cabeceras["Netlify-CDN-Cache-Control"]
    if (e instanceof Fallo) {
      // sin base conectada la tienda funciona igual que siempre: la red recuerda la respuesta un rato
      if (e.codigo === "sin-base" && /\/catalogo$/.test(url.pathname)) {
        c.cabeceras["Netlify-CDN-Cache-Control"] = "public, durable, s-maxage=300"
        return responder({ activa: false, falta: "base" })
      }
      return responder({ error: e.codigo, mensaje: e.message, ...e.datos }, e.estado)
    }
    // la dirección o la llave de la base están mal copiadas: en el panel se dice cuál, para poder arreglarlo
    if (e instanceof ErrorBD && e.conexion && /^\/api\/staff\//.test(url.pathname)) return responder({ error: "base", mensaje: e.message }, 503)
    console.error(`[api] ${pedido.method} ${url.pathname}:`, e)
    return responder({ error: "interno", mensaje: "Algo falló de nuestro lado. Intenta de nuevo en un momento." }, 500)
  }
}

/* ----------------------------------------------------- tareas del día */

/**
 * Lo que corre una vez al día: precios del mercado para las cartas que subió el staff, nombres en español
 * que falten y limpieza de sesiones y enlaces vencidos. Además mantiene despierta la base: en el plan
 * gratis, Turso archiva las que pasan 10 días sin uso.
 */
export async function tareasDelDia(bd, { hasta = Date.now() + 22000 } = {}) {
  const ahora = new Date().toISOString(), r = {}
  await cargarPublicado(bd)
  await bd.escribir([
    { sql: "DELETE FROM sesiones WHERE vence <= ?", args: [ahora] },
    { sql: "DELETE FROM enlaces WHERE vence <= ?", args: [ahora] },
    { sql: "DELETE FROM intentos WHERE cuando < ?", args: [Date.now() - 86400e3] },
  ])
  r.precios = await cartas.refrescarPrecios(bd)
  const faltan = await bd.todas("SELECT DISTINCT oraculo FROM cartas WHERE espanol = '' AND oraculo IS NOT NULL LIMIT 180")
  r.espanol = 0
  for (let i = 0; i < faltan.length && Date.now() < hasta; i += 18) r.espanol += (await cartas.buscarEspanol(bd, faltan.slice(i, i + 18).map((f) => f.oraculo))).listas
  return r
}
