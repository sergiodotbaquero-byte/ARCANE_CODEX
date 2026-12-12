#!/usr/bin/env node
// Arcane Codex — genera los íconos de la app (npm run iconos) con el sello de la marca
// (SHAPE_IDENTITY/assets/sigilum-isotipo.svg): anillo astrolabio, puntos cardinales, nodos,
// marco biselado con proporción de carta y estrella de cuatro puntas, en pergamino y zafiro
// sobre azul noche.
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
// «redondo»: cuadrado de esquinas redondas (computador). «lleno»: todo el cuadro, con el sello
// dentro de la zona segura del 80 % (Android recorta en círculo; iOS redondea las esquinas).
const ICONOS = [
  ["icono-192.png", 192, "redondo", 0.84],
  ["icono-512.png", 512, "redondo", 0.84],
  ["icono-maskable-192.png", 192, "lleno", 0.76],
  ["icono-maskable-512.png", 512, "lleno", 0.76],
  ["icono-180.png", 180, "lleno", 0.8],
]
const MUESTRAS = 5 // por lado: 25 muestras por píxel

// ------------------------------------------------------------ geometría (caja de 512)
const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const NOCHE = color(PALETA.noche), ZAFIRO = color(PALETA.zafiro), PERGAMINO = color(PALETA.pergamino)

const puntos = (s) => s.split(" ").map((p) => p.split(",").map(Number))
const MARCO = puntos("190,116 322,116 356,150 356,362 322,396 190,396 156,362 156,150")
const FILETE = puntos("196,130 316,130 342,156 342,356 316,382 196,382 170,356 170,156")
const CARDINALES = [[[256, 42], [256, 82]], [[256, 430], [256, 470]], [[42, 256], [82, 256]], [[430, 256], [470, 256]]]
const NODOS = [[117.4, 117.4], [394.6, 117.4], [394.6, 394.6], [117.4, 394.6]]

// Estrella: cuatro curvas cuadráticas aplanadas en un polígono
const CURVAS = [
  [[256, 158], [268, 244], [324, 256]],
  [[324, 256], [268, 268], [256, 354]],
  [[256, 354], [244, 268], [188, 256]],
  [[188, 256], [244, 244], [256, 158]],
]
const ESTRELLA = CURVAS.flatMap(([a, c, b]) =>
  Array.from({ length: 32 }, (_, i) => {
    const t = i / 32, u = 1 - t
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]
  }),
)

// Distancia con signo a un polígono convexo (negativa adentro). Afuera, cerca de los vértices,
// da el contorno en inglete: igual que un trazo SVG con stroke-linejoin="miter".
function preparar(poligono) {
  const cx = poligono.reduce((s, p) => s + p[0], 0) / poligono.length
  const cy = poligono.reduce((s, p) => s + p[1], 0) / poligono.length
  return poligono.map((a, i) => {
    const b = poligono[(i + 1) % poligono.length]
    let nx = b[1] - a[1], ny = a[0] - b[0]
    const l = Math.hypot(nx, ny)
    nx /= l
    ny /= l
    if (nx * (cx - a[0]) + ny * (cy - a[1]) > 0) [nx, ny] = [-nx, -ny]
    return [nx, ny, nx * a[0] + ny * a[1]]
  })
}
const BORDES_MARCO = preparar(MARCO), BORDES_FILETE = preparar(FILETE)
const distancia = (bordes, x, y) => Math.max(...bordes.map(([nx, ny, c]) => nx * x + ny * y - c))

function dentro(poligono, x, y) {
  let si = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i], [xj, yj] = poligono[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si
  }
  return si
}
function segmento(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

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
  if (CARDINALES.some(([p, q]) => segmento(x, y, p, q) <= g.cardinal / 2)) pintar(PERGAMINO, 1)
  if (NODOS.some(([nx, ny]) => Math.hypot(x - nx, y - ny) <= g.nodo)) pintar(PERGAMINO, 0.75)
  const df = distancia(BORDES_FILETE, x, y)
  if (df <= 0) pintar(ZAFIRO, 0.22)
  if (Math.abs(df) <= g.filete / 2) pintar(ZAFIRO, 1)
  if (Math.abs(distancia(BORDES_MARCO, x, y)) <= g.marco / 2) pintar(PERGAMINO, 1)
  if (x > 186 && x < 326 && y > 156 && y < 356 && dentro(ESTRELLA, x, y)) {
    const dx = Math.abs(x - 256), dy = Math.abs(y - 256)
    if (dx / 7 + dy / 10 <= 1) pintar(PERGAMINO, 1) // núcleo
    else if (dx / 18 + dy / 24 <= 1) pintar(NOCHE, 1) // diamante calado
    else pintar(PERGAMINO, 1)
  }
  return col ? [col, a] : null
}

function dibujar(tam, fondo, fraccion) {
  const escala = (tam * fraccion) / 440 // píxeles por unidad del dibujo
  const g = (base, px) => Math.max(base, px / escala)
  const grosor = { anillo: g(5, 1.1), fino: g(2, 0.7), cardinal: g(4, 1.2), nodo: g(3.5, 0.9), filete: g(3, 0.6), marco: g(8, 1.6) }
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
