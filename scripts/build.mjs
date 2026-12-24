#!/usr/bin/env node
// Codex Hobby Center — arma la versión publicable en dist/ (npm run build). Es lo que corre Netlify.
//
// Copia la página tal cual (index.html, el panel de staff/, assets/, data/*.js, manifiesto y service
// worker), sin los CSV, la caché ni los scripts. Después revisa que exista todo lo que enlazan las
// páginas y el manifiesto, y le pone al service worker una versión y la lista de archivos para usar sin
// conexión. No transforma ni minifica nada: la página publicada es la misma que abres en local.

import { createHash } from "node:crypto"
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, posix } from "node:path"
import { fileURLToPath } from "node:url"
import { esPanel, listarPublicos } from "./publico.mjs"

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..")
const SALIDA = join(RAIZ, "dist")

function fallar(mensaje) {
  console.error(`\n✗ ${mensaje}\n`)
  process.exit(1)
}

const archivos = listarPublicos(RAIZ)

if (!archivos.includes("index.html")) fallar("Falta index.html en la carpeta del proyecto.")
if (!archivos.includes("data/inventario.js")) {
  fallar("Falta data/inventario.js. Genéralo con «npm run inventario» y súbelo al repositorio.")
}
// el catálogo viaja en varios archivos que tienen que ser del mismo día (npm run catalogo los escribe juntos)
const fechaDe = (rel, campo) => (existsSync(join(RAIZ, rel)) && (new RegExp(`"${campo}":"([^"]+)"`).exec(readFileSync(join(RAIZ, rel), "utf8").slice(0, 400)) || [])[1]) || null
const inventario = readFileSync(join(RAIZ, "data/inventario.js"), "utf8").slice(0, 400)
if (inventario.includes('"textos":true')) {
  for (const rel of ["data/textos.js", "data/servidor/oraculos.json"]) {
    if (fechaDe(rel, "inventario") !== fechaDe("data/inventario.js", "generado")) fallar(`${rel} no es del mismo catálogo que data/inventario.js. Ejecuta «npm run catalogo» y sube juntos todos los cambios de data/.`)
  }
}
const privados = archivos.filter((a) => /\.(?:csv|tsv|xlsx?|py|db|env)$/i.test(a))
if (privados.length) fallar(`Estos archivos no deben publicarse; sácalos de assets/:\n  ${privados.join("\n  ")}`)

// ------------------------------------------------------------------ copiar
rmSync(SALIDA, { recursive: true, force: true })
const huella = createHash("sha256")
let bytes = 0
for (const rel of archivos) {
  const origen = join(RAIZ, rel)
  const destino = join(SALIDA, rel)
  mkdirSync(dirname(destino), { recursive: true })
  copyFileSync(origen, destino)
  bytes += statSync(origen).size
  huella.update(rel + "\0").update(readFileSync(origen))
}

// ------------------------------------------------- revisar enlaces locales
const faltan = new Set()
const revisar = (url, desde = "index.html") => {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return // https:, data:, mailto:, #ancla
  const ruta = posix.join(url.startsWith("/") ? "" : posix.dirname(desde), decodeURI(url.split(/[?#]/)[0])).replace(/^\/+|^\.\/?/, "")
  if (ruta && !existsSync(join(SALIDA, ruta))) faltan.add(`${ruta} (en ${desde})`)
}
for (const pagina of archivos.filter((a) => a.endsWith(".html"))) {
  for (const [, url] of readFileSync(join(SALIDA, pagina), "utf8").matchAll(/\s(?:src|href)="([^"]+)"/g)) revisar(url, pagina)
}
// los módulos del panel se llaman entre sí
for (const modulo of archivos.filter((a) => a.startsWith("assets/js/staff/"))) {
  for (const [, url] of readFileSync(join(SALIDA, modulo), "utf8").matchAll(/(?:\bfrom|\bimport|new URL\()\s*\(?"(\.[^"]+)"/g)) revisar(url, modulo)
}

if (archivos.includes("manifest.webmanifest")) {
  let manifiesto
  try {
    manifiesto = JSON.parse(readFileSync(join(SALIDA, "manifest.webmanifest"), "utf8"))
  } catch (e) {
    fallar(`manifest.webmanifest no es JSON válido: ${e.message}`)
  }
  const iconos = [...(manifiesto.icons || []), ...(manifiesto.shortcuts || []).flatMap((s) => s.icons || [])]
  for (const icono of iconos) revisar(icono.src)
}
if (faltan.size) fallar(`Las páginas o el manifiesto enlazan archivos que no existen:\n  ${[...faltan].join("\n  ")}`)

// ------------------------------------------------------- service worker
const version = huella.digest("hex").slice(0, 12)
if (archivos.includes("sw.js")) {
  const rutaSw = join(SALIDA, "sw.js")
  // "./" es index.html: así la copia sin conexión responde en la dirección de la tienda
  const lista = ["./", ...archivos.filter((a) => a !== "index.html" && a !== "sw.js" && !esPanel(a))]
  const sw = readFileSync(rutaSw, "utf8")
    .replace(/^var VERSION = "[^"]*"/m, `var VERSION = "${version}"`)
    .replace(/^var ARCHIVOS = null/m, `var ARCHIVOS = ${JSON.stringify(lista)}`)
  if (!sw.includes(`var VERSION = "${version}"`) || !sw.includes("var ARCHIVOS = [")) {
    fallar('No encontré «var VERSION = "…"» y «var ARCHIVOS = null» al comienzo de una línea de sw.js.')
  }
  writeFileSync(rutaSw, sw)
}

const mb = (bytes / 1048576).toFixed(1)
console.log(`✓ dist/ listo: ${archivos.length} archivos, ${mb} MB · versión ${version}`)
