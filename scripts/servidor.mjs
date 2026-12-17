#!/usr/bin/env node
// Codex Hobby Center — servidor local, sin dependencias.
//
//   npm run dev                       sirve la carpeta del proyecto en http://localhost:8765
//   npm run preview                   arma dist/ y lo sirve: es lo mismo que publica Netlify
//   npm run dev -- --puerto 9000      otro puerto (también vale la variable PORT)
//   npm run dev -- --red              acepta conexiones de tu red local (para probar en el teléfono)
//   npm start                         sirve dist/ en la red; para hostings que corren Node
//
// Desde la carpeta del proyecto solo entrega lo que se publica (ver publico.mjs): los CSV del
// inventario y la caché nunca salen, ni siquiera en tu red.
//
// También atiende /api/ (cuentas, pedidos y panel de staff) con el mismo código que usa Netlify, en
// trastienda/. Los datos quedan en datos/tienda.db; otra ubicación: variable BD_ARCHIVO.

import http from "node:http"
import { randomBytes } from "node:crypto"
import { createReadStream, existsSync, statSync } from "node:fs"
import { networkInterfaces } from "node:os"
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { esPublico } from "./publico.mjs"

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..")

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
}

// ------------------------------------------------------------- opciones
let carpeta = RAIZ
let puerto = Number(process.env.PORT) || 8765
let red = false
const args = process.argv.slice(2)
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === "--puerto" || a === "--port" || a === "-p") puerto = Number(args[++i])
  else if (/^--(?:puerto|port)=/.test(a)) puerto = Number(a.split("=")[1])
  else if (a === "--red" || a === "--host") red = true
  else if (!a.startsWith("-")) carpeta = resolve(RAIZ, a)
  else {
    console.error(`Opción desconocida: ${a}`)
    process.exit(1)
  }
}
if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
  console.error("El puerto debe ser un número entre 1 y 65535.")
  process.exit(1)
}
if (!existsSync(join(carpeta, "index.html"))) {
  console.error(carpeta === join(RAIZ, "dist") ? "No existe dist/: primero corre «npm run build»." : `No hay index.html en ${carpeta}`)
  process.exit(1)
}
const soloPublico = carpeta === RAIZ

// ------------------------------------------------------------------ /api/
// para crear la primera cuenta desde otro equipo hace falta un código: si nadie lo definió, se inventa
// uno y sale en esta ventana cuando alguien abre el panel por primera vez
const codigo = process.env.CODIGO_INSTALACION ? "" : randomBytes(9).toString("hex")
if (codigo) process.env.CODIGO_INSTALACION = codigo
let codigoDicho = false
let api = null
async function atenderApi(pedido, respuesta) {
  const decir = (codigo, mensaje) => {
    respuesta.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" })
    respuesta.end(JSON.stringify({ error: "servidor", mensaje }))
  }
  try {
    process.env.BD_ARCHIVO ||= join(RAIZ, "datos", "tienda.db")
    api ||= await import("../trastienda/api.mjs")
    const partes = []
    let largo = 0
    for await (const parte of pedido) {
      largo += parte.length
      if (largo > 3 * 1024 * 1024) return decir(413, "Es demasiada información para un solo envío.")
      partes.push(parte)
    }
    const anfitrion = pedido.headers.host || "localhost", ip = pedido.socket.remoteAddress || ""
    const cuerpo = pedido.method === "GET" || pedido.method === "HEAD" ? undefined : Buffer.concat(partes)
    const r = await api.manejar(new Request(new URL(pedido.url, "http://" + anfitrion), { method: pedido.method, headers: pedido.headers, body: cuerpo }), {
      ip,
      // npm run dev abierto en este mismo equipo, sin nadie en el medio: no pide código de instalación
      deConfianza: soloPublico && /^(?:127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(ip) && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(anfitrion) && !pedido.headers["x-forwarded-for"],
    })
    const cabeceras = Object.fromEntries([...r.headers].filter(([k]) => k !== "set-cookie"))
    const galletas = r.headers.getSetCookie(), texto = Buffer.from(await r.arrayBuffer())
    respuesta.writeHead(r.status, galletas.length ? { ...cabeceras, "Set-Cookie": galletas } : cabeceras)
    respuesta.end(texto)
    if (codigo && !codigoDicho && /^\/api\/staff\/inicio\/?(?:\?|$)/.test(pedido.url) && JSON.parse(texto).pideCodigo) {
      codigoDicho = true
      console.log(`\nAlguien abrió el panel y todavía no hay cuentas. Código de instalación para crear la primera:\n\n  ${codigo}\n`)
    }
  } catch (e) {
    console.error("[api]", e)
    if (!respuesta.headersSent) decir(500, "Algo falló en el servidor local: " + e.message)
    else respuesta.destroy()
  }
}

// ------------------------------------------------------------- servidor
const servidor = http.createServer((pedido, respuesta) => {
  if (/^\/api(?:\/|$|\?)/.test(pedido.url)) return atenderApi(pedido, respuesta)
  const responder = (codigo, texto, extra = {}) => {
    respuesta.writeHead(codigo, { "Content-Type": "text/plain; charset=utf-8", ...extra })
    respuesta.end(pedido.method === "HEAD" ? undefined : texto)
  }
  if (pedido.method !== "GET" && pedido.method !== "HEAD") return responder(405, "Método no permitido", { Allow: "GET, HEAD" })

  let ruta
  try {
    ruta = decodeURIComponent(new URL(pedido.url, "http://localhost").pathname)
  } catch {
    return responder(400, "Dirección inválida")
  }
  if (ruta.endsWith("/")) ruta += "index.html"
  const archivo = resolve(carpeta, "." + ruta)
  const rel = relative(carpeta, archivo)
  if (!rel || rel.startsWith("..") || isAbsolute(rel) || (soloPublico && !esPublico(rel) && !esPublico(rel + "/index.html"))) return responder(404, "No encontrado")

  let info
  try {
    info = statSync(archivo)
  } catch {
    return responder(404, "No encontrado")
  }
  if (info.isDirectory() && existsSync(join(archivo, "index.html"))) return responder(301, "", { Location: encodeURI(ruta) + "/" })
  if (!info.isFile()) return responder(404, "No encontrado")

  // Igual que Netlify: el navegador guarda el archivo pero pregunta si cambió en cada visita
  const etiqueta = `W/"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`
  const cabeceras = {
    "Content-Type": TIPOS[extname(archivo).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache",
    ETag: etiqueta,
    "X-Content-Type-Options": "nosniff",
  }
  if (pedido.headers["if-none-match"] === etiqueta) {
    respuesta.writeHead(304, cabeceras)
    return respuesta.end()
  }
  respuesta.writeHead(200, { ...cabeceras, "Content-Length": info.size })
  if (pedido.method === "HEAD") return respuesta.end()
  createReadStream(archivo)
    .on("error", () => respuesta.destroy())
    .pipe(respuesta)
})

servidor.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.error(`El puerto ${puerto} está ocupado. Prueba con: npm run dev -- --puerto ${puerto + 1}`)
  else console.error(e.message)
  process.exit(1)
})

servidor.listen(puerto, red ? "0.0.0.0" : "127.0.0.1", () => {
  const que = soloPublico ? "carpeta del proyecto" : relative(RAIZ, carpeta) || carpeta
  console.log(`Codex Hobby Center (${que}) en http://localhost:${puerto}`)
  if (red) {
    for (const lista of Object.values(networkInterfaces())) {
      for (const d of lista || []) if (d.family === "IPv4" && !d.internal) console.log(`  en tu red: http://${d.address}:${puerto}`)
    }
  }
  console.log("Ctrl+C para detener.")
})
