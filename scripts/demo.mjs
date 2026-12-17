#!/usr/bin/env node
// Codex Hobby Center — el panel con datos de ejemplo, para mirarlo y practicar sin tocar la tienda.
//
//   npm run demo                      abre la tienda y el panel con ventas y clientes inventados
//   npm run demo -- --nuevo           vuelve a crear los datos desde cero
//   npm run demo -- --puerto 9000     otro puerto
//
// Usa su propia base, datos/demo.db. Nunca se conecta a Turso ni toca datos/tienda.db.

import { existsSync, rmSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const ARCHIVO = join(RAIZ, "datos", "demo.db")

// cuentas inventadas, solo para esta base de ejemplo
export const CLAVE = "dragon taza lunes"
export const EQUIPO = [
  ["admin@ejemplo.com", "Valentina Rojas", "admin"],
  ["ventas@ejemplo.com", "Tomás Quintero", "ventas"],
  ["inventario@ejemplo.com", "Laura Mejía", "inventario"],
]

const NOMBRES = "Andrés Camila Julián Daniela Mateo Sara Nicolás Paula Esteban Luisa Felipe Mariana Sebastián Juana Ricardo Elena Óscar Natalia Iván Carolina Simón Adriana Hugo Verónica Emilio Lucía Samuel Antonia".split(" ")
const APELLIDOS = "Gómez Cárdenas Ospina Ríos Salazar Peña Vargas Londoño Castaño Pardo Zuluaga Duarte Arango Benítez Mora Cifuentes Giraldo Herrera Lozano Nieto".split(" ")
const CIUDADES = ["Pereira", "Pereira", "Dosquebradas", "Manizales", "Armenia", "Medellín", "Bogotá", "Cali"]
const ETIQUETAS = ["frecuente", "busca foils", "Commander", "Standard", "entrega en persona", "mayorista"]
const NOTAS = ["Prefiere recibir los sábados por la tarde.", "Arma mazos de Commander verdes; avisarle cuando entren criaturas grandes.", "Paga siempre el mismo día.", "Le interesan las versiones foil, aunque cuesten más.", "Compra para un grupo de amigos: pide varias copias de cada carta."]

// siempre los mismos datos: así dos personas que abran el ejemplo ven lo mismo
let semilla = 20261216
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1))
const uno = (lista) => lista[Math.floor(azar() * lista.length)]
const uuid = () => {
  const h = Array.from({ length: 32 }, () => Math.floor(azar() * 16).toString(16))
  h[12] = "4"
  h[16] = "a"
  return h.join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")
}

/** Llena una base vacía con un año de ventas inventadas. */
export async function llenar(bd, ahora = Date.now()) {
  const { prepararTablas, guardarAjuste, insertarVarias, SUBIR_VERSION } = await import("../trastienda/esquema.mjs")
  const { cargarPublicado, leerStock } = await import("../trastienda/catalogo.mjs")
  const { guardarClave } = await import("../trastienda/cuentas.mjs")
  const DIA = 86400e3, iso = (t) => new Date(t).toISOString(), clave = await guardarClave(CLAVE)
  await prepararTablas(bd)

  const equipo = EQUIPO.map(([correo, nombre, rol]) => ({ id: uuid(), correo, nombre, rol }))
  const gente = Array.from({ length: 46 }, (_, i) => {
    const nombre = `${NOMBRES[(i * 5) % NOMBRES.length]} ${APELLIDOS[(i * 7) % APELLIDOS.length]}`, cuenta = azar() < 0.6
    const alias = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(" ", ".")
    return { id: cuenta ? uuid() : null, nombre, correo: cuenta || azar() < 0.4 ? `${alias}${i}@ejemplo.com` : "", celular: `300 000 ${String(1000 + i * 37).slice(-4)}`, ciudad: uno(CIUDADES), peso: azar() ** 3 * 9 + 0.4, desde: ahora - entre(20, 400) * DIA }
  })
  const usuarios = [...equipo.map((u) => [u.id, u.correo, u.nombre, "", clave, u.rol, iso(ahora - 410 * DIA), iso(ahora - entre(1, 40) * 3600e3)]), ...gente.filter((g) => g.id).map((g) => [g.id, g.correo, g.nombre, g.celular, clave, "cliente", iso(g.desde), iso(ahora - entre(1, 60) * DIA)])]
  await bd.escribir([...insertarVarias("usuarios", ["id", "correo", "nombre", "celular", "clave", "rol", "creado", "ultimo_ingreso"], usuarios), guardarAjuste("demo", "si")])
  await cargarPublicado(bd, equipo[0].id)

  const cartas = (await leerStock(bd)).lista.filter((x) => x.q > 0).sort((a, b) => a.clave.localeCompare(b.clave))
  const caras = cartas.filter((x) => x.precio >= 8000), total = gente.reduce((t, g) => t + g.peso, 0)
  const quien = () => {
    let r = azar() * total
    return gente.find((g) => (r -= g.peso) <= 0) || gente[0]
  }
  const pedidos = [], lineas = [], historia = [], movimientos = [], ventas = equipo[1].id
  for (let dia = 400; dia >= 0; dia--) {
    const fecha = new Date(ahora - dia * DIA), semana = [1.5, 0.6, 0.6, 0.8, 1, 1.5, 1.9][fecha.getUTCDay()]
    let n = 0
    for (let r = semana * (0.5 + (400 - dia) / 330); azar() < r / (1 + n * 0.8) && n < 6; ) n++
    if (dia < 2) n = Math.max(n, 3)
    for (let k = 0; k < n; k++) {
      const g = quien(), id = uuid(), creado = Math.min(ahora - entre(4, 50) * 60e3, Math.floor((ahora - dia * DIA) / DIA) * DIA + entre(13 * 60, 27 * 60) * 60e3), metodo = azar() < 0.55 ? "envio" : "personal"
      const suyas = new Map()
      for (let j = entre(1, 9); j > 0; j--) suyas.set(uno(azar() < 0.22 ? caras : cartas), azar() < 0.25 ? entre(2, 4) : 1)
      const vieja = dia > 9, estado = azar() < 0.07 ? "cancelado" : vieja ? "entregado" : dia > 3 ? (metodo === "envio" ? uno(["enviado", "entregado"]) : uno(["listo", "entregado"])) : dia > 1 ? uno(["pagado", "preparando", "pendiente"]) : uno(["pendiente", "pagado", "pendiente"])
      const pasos = { pendiente: [], cancelado: ["cancelado"], pagado: ["pagado"], preparando: ["pagado", "preparando"], enviado: ["pagado", "preparando", "enviado"], listo: ["pagado", "preparando", "listo"], entregado: ["pagado", "preparando", metodo === "envio" ? "enviado" : "listo", "entregado"] }[estado]
      let cuando = creado, pagado = null
      historia.push([id, "pendiente", "", g.id, iso(creado)])
      for (const p of pasos) {
        cuando = Math.min(ahora, cuando + entre(1, p === "entregado" ? 60 : 14) * 3600e3)
        if (p === "pagado") pagado = cuando
        historia.push([id, p, "", ventas, iso(cuando)])
      }
      let orden = 0, subtotal = 0, copias = 0
      for (const [x, q] of suyas) {
        lineas.push([id, orden++, x.clave, x.carta.n, `${x.carta.s.toUpperCase()} #${x.carta.cn} · ${x.f === "n" ? "Normal" : "Foil"} · ${x.cd} · ${x.lg.toUpperCase()}`, q, x.precio])
        movimientos.push([x.clave, "venta", -q, "", g.id, id, iso(creado)])
        if (estado === "cancelado") movimientos.push([x.clave, "devolucion", q, "Pedido cancelado", ventas, id, iso(cuando)])
        subtotal += x.precio * q
        copias += q
      }
      pedidos.push([id, 0, g.id, estado, g.nombre, g.celular, g.correo, metodo, metodo === "envio" ? `Calle ${entre(4, 90)} # ${entre(1, 40)}-${entre(10, 99)}` : "", metodo === "envio" ? g.ciudad : "", azar() < 0.12 ? "¿Me pueden mandar una foto antes?" : "", metodo === "envio" ? (estado === "pendiente" ? null : 12000) : 0, subtotal, copias, azar() < 0.7 ? "whatsapp" : "copiado", ["enviado", "entregado"].includes(estado) && metodo === "envio" ? `EJEMPLO-${entre(10000, 99999)}` : "", iso(creado), pagado && iso(pagado), iso(cuando)])
    }
  }
  const fichas = gente.filter((g) => g.peso > 2.4).map((g) => [g.id ? "u:" + g.id : "t:" + g.celular.replace(/\D/g, ""), uno(NOTAS), [...new Set([uno(ETIQUETAS), uno(ETIQUETAS)])].join(","), ventas, iso(ahora)])
  movimientos.sort((a, b) => a[6].localeCompare(b[6]))
  // los números van en el orden en que llegaron los pedidos, como en la tienda
  pedidos.sort((a, b) => a[16].localeCompare(b[16])).forEach((p, i) => (p[1] = 1001 + i))
  await bd.escribir([
    ...insertarVarias("pedidos", ["id", "numero", "usuario", "estado", "nombre", "celular", "correo", "metodo", "direccion", "ciudad", "notas", "costo_envio", "subtotal", "copias", "canal", "guia", "creado", "pagado", "actualizado"], pedidos, "", 40),
    ...insertarVarias("lineas", ["pedido", "orden", "clave", "nombre", "detalle", "cantidad", "precio"], lineas),
    ...insertarVarias("historia", ["pedido", "estado", "nota", "usuario", "fecha"], historia),
    ...insertarVarias("movimientos", ["clave", "tipo", "cantidad", "motivo", "usuario", "pedido", "fecha"], movimientos),
    ...insertarVarias("fichas", ["cliente", "notas", "etiquetas", "usuario", "actualizado"], fichas),
    SUBIR_VERSION,
  ])
  return { pedidos: pedidos.length, clientes: gente.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // pase lo que pase con las variables de este equipo, el ejemplo no se conecta a la base de verdad
  for (const v of ["TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN"]) delete process.env[v]
  process.env.BD_ARCHIVO = ARCHIVO
  if (process.argv.includes("--nuevo")) {
    for (const f of [ARCHIVO, ARCHIVO + "-journal"]) rmSync(f, { force: true })
    process.argv = process.argv.filter((a) => a !== "--nuevo")
  }
  if (!existsSync(ARCHIVO)) {
    console.log("Creando un año de ventas de ejemplo…")
    const { abrirBD } = await import("../trastienda/bd.mjs")
    const bd = await abrirBD({ archivo: ARCHIVO }), r = await llenar(bd)
    bd.cerrar?.()
    console.log(`Listo: ${r.pedidos} pedidos y ${r.clientes} clientes inventados.`)
  }
  console.log(`\nEl panel está en /staff/. Cuentas de ejemplo (todas con la clave «${CLAVE}»):`)
  for (const [correo, nombre, rol] of EQUIPO) console.log(`  ${correo.padEnd(24)} ${nombre} (${rol})`)
  console.log("")
  await import("./servidor.mjs")
}
