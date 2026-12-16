#!/usr/bin/env node
// Codex Hobby Center — genera los íconos de la app (npm run iconos) con el sello de la marca
// (SHAPE_IDENTITY/assets/codex-isotipo.svg): anillo astrolabio, puntos cardinales, nodos, el
// códice abierto y la estrella de cuatro puntas, en pergamino y zafiro sobre azul noche.
//
// Sin dependencias: cada píxel se muestrea 5×5 veces para suavizar los bordes y el PNG se
// escribe con zlib. Para cambiar los colores edita la PALETA y vuelve a correrlo.

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { deflateSync } from "node:zlib"

const PALETA = { noche: "#0B1D3A", zafiro: "#163A63", pergamino: "#E7DCCF" }

const CARPETA = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "icons")

// [archivo, tamaño en px, fondo, tamaño del sello como fracción del ícono]
// «redondo»: cuadrado de esquinas redondas (computador). «lleno»: todo el cuadro. Android recorta
// los «maskable» en círculo: ahí el sello ocupa el 65 %, como pide el manual para los avatares.
const ICONOS = [
  ["icono-192.png", 192, "redondo", 0.84],
  ["icono-512.png", 512, "redondo", 0.84],
  ["icono-maskable-192.png", 192, "lleno", 0.67],
  ["icono-maskable-512.png", 512, "lleno", 0.67],
  ["icono-180.png", 180, "lleno", 0.78],
]
const MUESTRAS = 5 // por lado: 25 muestras por píxel

// ------------------------------------------------------------ geometría (caja de 512)
const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const NOCHE = color(PALETA.noche), ZAFIRO = color(PALETA.zafiro), PERGAMINO = color(PALETA.pergamino)

// Los mismos trazados que SELLO en assets/js/magia.js
const SELLO = {
  cardinales: "M256 42V82M256 430V470M42 256H82M430 256H470",
  nodos: [[117.4, 117.4], [394.6, 117.4], [394.6, 394.6], [117.4, 394.6]],
  tapas: "M124 232L138 220L146 338L244 352L256 364L268 352L366 338L374 220L388 232L380 350L272 366L256 382L240 366L132 350ZM256 360L268 378L256 396L244 378Z",
  paginas: "M252 240C228 216 178 214 148 222L154 328C186 322 228 326 252 346ZM260 240C284 216 334 214 364 222L358 328C326 322 284 326 260 346Z",
  renglones: "M170 250C194 246 222 248 236 258M172 274C196 270 222 272 236 282M174 298C198 294 222 296 236 306M342 250C318 246 290 248 276 258M340 274C316 270 290 272 276 282M338 298C314 294 290 296 276 306",
  estrella: "M256 106Q264 148 300 156Q264 164 256 206Q248 164 212 156Q248 148 256 106Z",
  hueco: "M256 143L266 156L256 169L246 156Z",
  nucleo: "M256 150L261 156L256 162L251 156Z",
}

// Trazado SVG (M, L, H, V, C, Q y Z en coordenadas absolutas) → líneas de puntos con su caja
function aplanar(trazado) {
  const lineas = []
  let p = [0, 0], linea
  const curva = (...c) => {
    for (let k = 1; k <= 12; k++) {
      let capa = [p, ...c]
      while (capa.length > 1) capa = capa.slice(1).map((b, j) => b.map((v, e) => capa[j][e] + (v - capa[j][e]) * (k / 12)))
      linea.push(capa[0])
    }
    p = c[c.length - 1]
  }
  for (const [, orden, resto] of trazado.matchAll(/([MLHVCQZ])([^A-Z]*)/g)) {
    const n = (resto.match(/-?[\d.]+/g) || []).map(Number)
    if (orden === "M") lineas.push((linea = [(p = n)]))
    else if (orden === "L") linea.push((p = n))
    else if (orden === "H") linea.push((p = [n[0], p[1]]))
    else if (orden === "V") linea.push((p = [p[0], n[0]]))
    else if (orden === "Q") curva([n[0], n[1]], [n[2], n[3]])
    else if (orden === "C") curva([n[0], n[1]], [n[2], n[3]], [n[4], n[5]])
    else linea.push(linea[0]) // Z
  }
  return lineas.map((l) => {
    const xs = l.map((q) => q[0]), ys = l.map((q) => q[1])
    return { l, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  })
}
const FORMA = Object.fromEntries(Object.entries(SELLO).map(([k, v]) => [k, k === "nodos" ? v : aplanar(v)]))

// ¿El punto está dentro de alguna de las figuras?
const dentro = (figuras, x, y) =>
  figuras.some(({ l, x0, x1, y0, y1 }) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false
    let si = false
    for (let i = 1; i < l.length; i++) {
      const [xi, yi] = l[i], [xj, yj] = l[i - 1]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si
    }
    return si
  })
// ¿El punto cae sobre el trazo, de grosor 2r y puntas redondas?
const sobre = (figuras, x, y, r) =>
  figuras.some(({ l, x0, x1, y0, y1 }) => {
    if (x < x0 - r || x > x1 + r || y < y0 - r || y > y1 + r) return false
    for (let i = 1; i < l.length; i++) {
      const [ax, ay] = l[i - 1], dx = l[i][0] - ax, dy = l[i][1] - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= r) return true
    }
    return false
  })

// Capas del sello de abajo arriba en un punto (x, y) de la caja de 512. Devuelve el color
// pintado encima del fondo, o null. `g` son los grosores (crecen en íconos pequeños).
function sello(x, y, g) {
  let col = null, a = 0
  const pintar = (c, alfa) => {
    if (!col) {
      col = c
      a = alfa
      return
    }
    col = c.map((v, i) => v * alfa + col[i] * (1 - alfa))
    a = alfa + a * (1 - alfa)
  }
  const r = Math.hypot(x - 256, y - 256)
  if (Math.abs(r - 196) <= g.anillo / 2) pintar(ZAFIRO, 1)
  if (Math.abs(r - 180) <= g.fino / 2) pintar(PERGAMINO, 0.55)
  if (sobre(FORMA.cardinales, x, y, g.cardinal / 2)) pintar(PERGAMINO, 1)
  if (FORMA.nodos.some(([nx, ny]) => Math.hypot(x - nx, y - ny) <= g.nodo)) pintar(PERGAMINO, 0.75)
  if (dentro(FORMA.tapas, x, y)) pintar(PERGAMINO, 1)
  if (dentro(FORMA.paginas, x, y)) pintar(ZAFIRO, 0.28)
  if (sobre(FORMA.renglones, x, y, g.renglon / 2)) pintar(PERGAMINO, 0.45)
  if (sobre(FORMA.paginas, x, y, g.pagina / 2) || (Math.abs(x - 256) <= g.lomo / 2 && y >= 239 && y <= 346)) pintar(PERGAMINO, 1)
  if (dentro(FORMA.estrella, x, y)) pintar(dentro(FORMA.hueco, x, y) && !dentro(FORMA.nucleo, x, y) ? NOCHE : PERGAMINO, 1)
  return col ? [col, a] : null
}

function dibujar(tam, fondo, fraccion) {
  const escala = (tam * fraccion) / 440 // píxeles por unidad del dibujo
  const g = (base, px) => Math.max(base, px / escala)
  const grosor = { anillo: g(5, 1.1), fino: g(2, 0.7), cardinal: g(4, 1.2), nodo: g(3.5, 0.9), pagina: g(6.5, 1.15), renglon: g(3, 0.7), lomo: g(6, 1.3) }
  const radioFondo = tam * 0.225
  const pixeles = Buffer.alloc(tam * tam * 4)
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      let R = 0, G = 0, B = 0, A = 0
      for (let sy = 0; sy < MUESTRAS; sy++) {
        for (let sx = 0; sx < MUESTRAS; sx++) {
          const px = x + (sx + 0.5) / MUESTRAS, py = y + (sy + 0.5) / MUESTRAS
          if (fondo === "redondo") {
            const qx = Math.abs(px - tam / 2) - (tam / 2 - radioFondo), qy = Math.abs(py - tam / 2) - (tam / 2 - radioFondo)
            if (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) > radioFondo) continue
          }
          let c = NOCHE
          const capa = sello(256 + (px - tam / 2) / escala, 256 + (py - tam / 2) / escala, grosor)
          if (capa) c = capa[0].map((v, i) => v * capa[1] + NOCHE[i] * (1 - capa[1]))
          R += c[0]
          G += c[1]
          B += c[2]
          A += 1
        }
      }
      const i = (y * tam + x) * 4
      if (A) {
        pixeles[i] = Math.round((R / A) * 255)
        pixeles[i + 1] = Math.round((G / A) * 255)
        pixeles[i + 2] = Math.round((B / A) * 255)
      }
      pixeles[i + 3] = Math.round((A / (MUESTRAS * MUESTRAS)) * 255)
    }
  }
  return pixeles
}

// ---------------------------------------------------------------------- PNG
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function trozo(tipo, datos) {
  const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos])
  const largo = Buffer.alloc(4), crc = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  crc.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([largo, cuerpo, crc])
}
function png(tam, rgba) {
  const fila = tam * 4 + 1
  const crudo = Buffer.alloc(fila * tam) // cada fila empieza con el filtro 0
  for (let y = 0; y < tam; y++) rgba.copy(crudo, y * fila + 1, y * tam * 4, (y + 1) * tam * 4)
  const cabecera = Buffer.alloc(13)
  cabecera.writeUInt32BE(tam, 0)
  cabecera.writeUInt32BE(tam, 4)
  cabecera.set([8, 6, 0, 0, 0], 8) // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    trozo("IHDR", cabecera),
    trozo("IDAT", deflateSync(crudo, { level: 9 })),
    trozo("IEND", Buffer.alloc(0)),
  ])
}

mkdirSync(CARPETA, { recursive: true })
for (const [nombre, tam, fondo, fraccion] of ICONOS) {
  const datos = png(tam, dibujar(tam, fondo, fraccion))
  writeFileSync(join(CARPETA, nombre), datos)
  console.log(`✓ assets/icons/${nombre} (${tam}×${tam}, ${(datos.length / 1024).toFixed(1)} KB)`)
}
