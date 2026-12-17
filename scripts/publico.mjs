// Codex Hobby Center — qué archivos forman la página publicada.
//
// Lo usan el build (dist/) y el servidor local. Todo lo que no está en esta lista se queda en
// tu equipo: los CSV del inventario (traen precios de compra), data/cache/, la base de datos local
// (datos/), el código del servidor (trastienda/), scripts/, README…

import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

/** Archivos sueltos de la raíz que se publican. */
export const ARCHIVOS = ["index.html", "manifest.webmanifest", "staff/index.html", "sw.js"]

/** Carpetas que se publican completas. */
export const CARPETAS = ["assets"]

/** El panel del staff: se publica, pero no hace parte de la tienda ni de su copia sin conexión. */
export const esPanel = (rel) => /^(?:staff\/|assets\/js\/staff\/|assets\/css\/staff\.css$|data\/huellas\/)/.test(rel)

/** De data/ solo los .js y .json de primer nivel y las firmas del escáner (la caché de Scryfall no). */
const DATOS = /^data\/(?:[^/]+\.(?:js|json)|huellas\/(?:\d{3}\.bin|modelo\.bin|indice\.json))$/

/** ¿Se publica este archivo? `rel` es la ruta relativa a la raíz del proyecto (con / o \). */
export function esPublico(rel) {
  rel = String(rel).replace(/\\/g, "/").replace(/^\.?\/+/, "")
  if (rel.split("/").some((parte) => parte === "" || parte === ".." || parte.startsWith("."))) return false
  return ARCHIVOS.includes(rel) || DATOS.test(rel) || CARPETAS.some((c) => rel.startsWith(c + "/"))
}

/** Lista ordenada de los archivos publicables que existen en `raiz` (rutas con /). */
export function listarPublicos(raiz) {
  const lista = []
  const recorrer = (rel) => {
    for (const nombre of readdirSync(join(raiz, rel))) {
      if (nombre.startsWith(".")) continue
      const r = `${rel}/${nombre}`
      if (statSync(join(raiz, r)).isDirectory()) recorrer(r)
      else if (esPublico(r)) lista.push(r)
    }
  }
  for (const a of ARCHIVOS) if (existsSync(join(raiz, a))) lista.push(a)
  for (const c of CARPETAS) if (existsSync(join(raiz, c))) recorrer(c)
  for (const c of ["data", "data/huellas"]) {
    if (!existsSync(join(raiz, c))) continue
    for (const nombre of readdirSync(join(raiz, c))) {
      const r = `${c}/${nombre}`
      if (esPublico(r) && statSync(join(raiz, r)).isFile()) lista.push(r)
    }
  }
  return lista.sort()
}
