#!/usr/bin/env node
// Arcane Codex — genera los íconos de la app (npm run iconos) con el logo de la página:
// anillo, cinco gemas de maná y la aguja de brújula, en blanco sobre el azul de la tienda.
//
// Sin dependencias: cada figura se dibuja con su distancia al píxel (bordes suavizados) y el
// PNG se escribe con zlib. Para cambiar los colores edita FONDO y TINTA y vuelve a correrlo.

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { deflateSync } from "node:zlib"

const FONDO = "#2233ff" // azul de la tienda (theme_color del manifiesto)
const TINTA = "#ffffff"

const CARPETA = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "icons")

// [archivo, tamaño en px, fondo, tamaño del logo como fracción del ícono]
// «redondo»: cuadrado de esquinas redondas (computador). «lleno»: todo el cuadro, con el logo
// dentro de la zona segura del 80 % (Android recorta en círculo; iOS redondea las esquinas).
const ICONOS = [
  ["icono-192.png", 192, "redondo", 0.76],
  ["icono-512.png", 512, "redondo", 0.76],
  ["icono-maskable-192.png", 192, "lleno", 0.72],
  ["icono-maskable-512.png", 512, "lleno", 0.72],
  ["icono-180.png", 180, "lleno", 0.74],
]

// ---------------------------------------------------------------- figuras
const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const suave = (d) => Math.max(0, Math.min(1, 0.5 - d)) // d en píxeles; < 0 es adentro

function segmento(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

// Barra de extremos rectos (el corte que atraviesa el anillo)
function barra(px, py, [ax, ay], [bx, by], grosor) {
  const largo = Math.hypot(bx - ax, by - ay)
  const ux = (bx - ax) / largo, uy = (by - ay) / largo
  const u = Math.abs((px - ax) * ux + (py - ay) * uy - largo / 2) - largo / 2
  const v = Math.abs(-(px - ax) * uy + (py - ay) * ux) - grosor / 2
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0)
}

function cajaRedonda(px, py, centro, mitad, radio) {
  const qx = Math.abs(px - centro) - (mitad - radio), qy = Math.abs(py - centro) - (mitad - radio)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radio
}

// Mismo dibujo que logo() en assets/js/burbujas.js (caja de 100 unidades, aguja a -45°)
function dibujar(tam, fondo, fraccion) {
  const c = tam / 2, s = (tam * fraccion) / 100
  const giro = -Math.PI / 4
  const P = (x, y, girar) => {
    let dx = x - 50, dy = y - 50
    if (girar) [dx, dy] = [dx * Math.cos(giro) - dy * Math.sin(giro), dx * Math.sin(giro) + dy * Math.cos(giro)]
    return [c + dx * s, c + dy * s]
  }
  const gemas = [0, 1, 2, 3, 4].map((k) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5
    return P(50 + Math.cos(a) * 17.5, 50 + Math.sin(a) * 17.5)
  })
  const corte = [P(8, 58, true), P(86, 58, true)]
  const flecha = [P(86, 50, true), P(98, 50, true)]
  const punta = [P(85, 38, true), P(98, 50, true), P(85, 62, true)]
  const [fr, fg, fb] = color(FONDO), [tr, tg, tb] = color(TINTA)

  const pixeles = Buffer.alloc(tam * tam * 4)
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const px = x + 0.5, py = y + 0.5
      const r = Math.hypot(px - c, py - c)
      let logo = Math.min(Math.abs(r - 36 * s) - 4.5 * s, r - 2.8 * s) // anillo y punto central
      for (const [gx, gy] of gemas) logo = Math.min(logo, Math.hypot(px - gx, py - gy) - 5.6 * s)
      const aguja = Math.min(
        segmento(px, py, ...flecha) - 4 * s,
        segmento(px, py, punta[0], punta[1]) - 3.5 * s,
        segmento(px, py, punta[1], punta[2]) - 3.5 * s,
      )

      // capas de abajo arriba, como en el SVG: fondo, logo, corte (color del fondo), aguja
      let R = 0, G = 0, B = 0, A = 0
      const pintar = (cr, cg, cb, a) => {
        if (a <= 0) return
        const na = a + A * (1 - a)
        R = (cr * a + R * A * (1 - a)) / na
        G = (cg * a + G * A * (1 - a)) / na
        B = (cb * a + B * A * (1 - a)) / na
        A = na
      }
      pintar(fr, fg, fb, fondo === "lleno" ? 1 : suave(cajaRedonda(px, py, c, c, tam * 0.225)))
      pintar(tr, tg, tb, suave(logo))
      pintar(fr, fg, fb, suave(barra(px, py, ...corte, 5 * s)))
      pintar(tr, tg, tb, suave(aguja))

      const i = (y * tam + x) * 4
      pixeles[i] = Math.round(R * 255)
      pixeles[i + 1] = Math.round(G * 255)
      pixeles[i + 2] = Math.round(B * 255)
      pixeles[i + 3] = Math.round(A * 255)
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
