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

import http from "node:http"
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

// ------------------------------------------------------------- servidor
const servidor = http.createServer((pedido, respuesta) => {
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
  if (!rel || rel.startsWith("..") || isAbsolute(rel) || (soloPublico && !esPublico(rel))) return responder(404, "No encontrado")

  let info
  try {
    info = statSync(archivo)
  } catch {
    return responder(404, "No encontrado")
  }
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
