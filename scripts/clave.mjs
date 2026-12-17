#!/usr/bin/env node
// Codex Hobby Center — para cuando alguien de administración olvidó su clave y nadie más puede ayudarle.
//
//   npm run clave -- tu-correo@ejemplo.com
//
// Crea un enlace de un solo uso para elegir una clave nueva. Trabaja sobre la base de este equipo
// (datos/tienda.db) o, si las variables TURSO_DATABASE_URL y TURSO_AUTH_TOKEN están puestas, sobre la de
// la página publicada. Solo lo puede usar quien tiene el proyecto y esas variables.

import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { laBase } from "../trastienda/api.mjs"
import { crearEnlace, ROLES } from "../trastienda/cuentas.mjs"

const correo = String(process.argv[2] || "").trim().toLowerCase()
if (!correo.includes("@")) {
  console.error("Escribe el correo de la cuenta: npm run clave -- tu-correo@ejemplo.com")
  process.exit(1)
}
process.env.BD_ARCHIVO ||= join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "datos", "tienda.db")
const bd = await laBase(), u = await bd.una("SELECT * FROM usuarios WHERE correo = ?", [correo])
if (!u) {
  const admins = await bd.todas("SELECT correo FROM usuarios WHERE rol = 'admin' AND activo = 1")
  console.error(`No hay ninguna cuenta con ese correo.${admins.length ? ` Las de administración son: ${admins.map((a) => a.correo).join(", ")}` : " Todavía no hay cuentas: abre /staff/ y crea la primera."}`)
  process.exit(1)
}
if (!u.activo) await bd.escribir([{ sql: "UPDATE usuarios SET activo = 1 WHERE id = ?", args: [u.id] }])
const enlace = await crearEnlace(bd, u.id, 2, u.id)
console.log(`Cuenta de ${u.nombre} (${ROLES[u.rol].nombre})${u.activo ? "" : ", que estaba desactivada y quedó activa"}.`)
console.log(`Abre esta dirección en la página donde entras siempre y elige tu clave nueva. Sirve una vez y vence en 2 días:\n`)
console.log(`  /${u.rol === "cliente" ? "" : "staff/"}#enlace=${enlace}\n`)
process.exit(0)
