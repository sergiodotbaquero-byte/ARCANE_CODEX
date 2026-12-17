// El escáner con cartas dibujadas aquí mismo: no hace falta internet ni imágenes de nadie. Prueba el modelo
// que se publica (data/huellas/), con cartas torcidas, con sombra, con ruido y de cabeza.
import { describe, test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { buscar, CALZA, dibujoDe, distinguir, enteros, firmar, GUIA, K, leerIndice, leerModelo, LH, LW, pose, preparar, prepararVersion, reconocer, segura } from "../assets/js/staff/vision.js"

const archivo = (f) => readFileSync(new URL("../data/huellas/" + f, import.meta.url))
const suelto = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
const modelo = leerModelo(suelto(archivo("modelo.bin"))), guia = JSON.parse(archivo("indice.json"))

const azarDe = (semilla) => () => {
  semilla = (semilla + 0x6d2b79f5) | 0
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Una carta inventada de 488 x 680: borde, barra del nombre, dibujo con manchas de colores y caja de texto. */
function carta(semilla, { sello = 0 } = {}) {
  const azar = azarDe(semilla), w = 488, h = 680, data = new Uint8ClampedArray(w * h * 4)
  const tono = () => [40 + azar() * 200, 40 + azar() * 200, 40 + azar() * 200]
  const caja = (x0, y0, x1, y1, c) => {
    for (let y = Math.round(y0 * h); y < y1 * h; y++) for (let x = Math.round(x0 * w); x < x1 * w; x++) data.set(c, (y * w + x) * 4)
  }
  const mancha = (cx, cy, r, c) => {
    for (let y = 0.12 * h; y < 0.55 * h; y++) for (let x = Math.round(0.07 * w); x < 0.93 * w; x++) {
      const dx = x / w - cx, dy = ((y | 0) / h - cy) * 1.4
      if (dx * dx + dy * dy < r * r) data.set(c, ((y | 0) * w + x) * 4)
    }
  }
  caja(0, 0, 1, 1, [20, 18, 18])
  caja(0.045, 0.033, 0.955, 0.93, tono())
  caja(0.07, 0.05, 0.93, 0.1, tono())
  caja(0.07, 0.12, 0.93, 0.55, tono())
  for (let i = 0; i < 9; i++) mancha(0.1 + azar() * 0.8, 0.14 + azar() * 0.4, 0.06 + azar() * 0.17, tono())
  caja(0.07, 0.57, 0.93, 0.62, tono())
  caja(0.07, 0.64, 0.93, 0.9, [214, 208, 194])
  for (let i = 0; i < 6; i++) caja(0.1, 0.665 + i * 0.037, 0.55 + azar() * 0.34, 0.68 + i * 0.037, [52, 48, 44])
  // el símbolo de la edición: lo único que cambia entre dos versiones del mismo dibujo
  if (sello) for (let i = 0; i < 5; i++) caja(0.83 + (i % 2) * 0.03 * sello, 0.575 + i * 0.008, 0.86 + ((i * sello) % 3) * 0.02, 0.583 + i * 0.008, sello === 1 ? [10, 10, 10] : [236, 190, 60])
  for (let i = 3; i < data.length; i += 4) data[i] = 255
  return { w, h, data }
}

/** La foto de una carta: puesta entre esas cuatro esquinas (en la medida de 96 x 128), con luz dispareja y ruido. */
function foto(c, q, { n = 4, luz = 1, sombra = 0, ruido = 0, semilla = 7, fondo = [96, 78, 60] } = {}) {
  const w = LW * n, h = LH * n, data = new Uint8ClampedArray(w * h * 4), azar = azarDe(semilla)
  const a1 = q[2] - q[4], a2 = q[6] - q[4], a3 = q[0] - q[2] + q[4] - q[6], b1 = q[3] - q[5], b2 = q[7] - q[5], b3 = q[1] - q[3] + q[5] - q[7], d = a1 * b2 - a2 * b1
  const g = (a3 * b2 - a2 * b3) / d, k = (a1 * b3 - a3 * b1) / d
  const A = q[2] - q[0] + g * q[2], B = q[6] - q[0] + k * q[6], C = q[0], D = q[3] - q[1] + g * q[3], E = q[7] - q[1] + k * q[7], F = q[1]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x + 0.5) / n, Y = (y + 0.5) / n
    // de la foto a la carta: se despeja (u, v) de la misma perspectiva
    const m11 = A - g * X, m12 = B - k * X, m21 = D - g * Y, m22 = E - k * Y, det = m11 * m22 - m12 * m21, u = ((X - C) * m22 - (Y - F) * m12) / det, v = ((Y - F) * m11 - (X - C) * m21) / det
    const p = (y * w + x) * 4, dentro = u >= 0 && u < 1 && v >= 0 && v < 1, r = dentro ? (((v * c.h) | 0) * c.w + ((u * c.w) | 0)) * 4 : 0
    const l = luz * (1 - sombra * (x / w)), z = ruido * (azar() - 0.5)
    for (let i = 0; i < 3; i++) data[p + i] = (dentro ? c.data[r + i] : fondo[i]) * l + z
    data[p + 3] = 255
  }
  return { w, h, data }
}
/** Las esquinas de la guía con una inclinación: un lado más cerca que el otro. */
const inclinada = (q, t) => q.map((v, i) => v + [t, t, -t, -t * 0.4, t * 0.5, t * 0.5, -t * 0.5, 0][i])

// un índice con las firmas de 24 cartas inventadas, en el mismo formato de data/huellas/NNN.bin
const CARTAS = Array.from({ length: 24 }, (_, i) => carta(1000 + i * 17))
const indice = leerIndice([(() => {
  const b = new Uint8Array(CARTAS.length * (20 + K))
  CARTAS.forEach((c, i) => {
    const p = i * (20 + K)
    b.fill(i + 1, p, p + 16)
    b.set([0, 0, i + 1, 1], p + 16)
    b.set(new Uint8Array(enteros(firmar(preparar(foto(c, GUIA)), GUIA, modelo)).buffer), p + 20)
  })
  return b.buffer
})()])

describe("el escáner", () => {
  test("los archivos publicados están completos y corresponden entre sí", () => {
    const huella = (f) => createHash("sha256").update(archivo(f)).digest("hex").slice(0, 12)
    assert.equal(huella("modelo.bin"), guia.modelo)
    for (const [f, h] of guia.archivos) assert.equal(huella(f), h, f)
    const todo = leerIndice(guia.archivos.map(([f]) => suelto(archivo(f))))
    assert.equal(todo.n, guia.dibujos)
    for (const k of [0, todo.n >> 1, todo.n - 1]) {
      assert.match(dibujoDe(todo, k), /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
      // una firma se parece a sí misma más que a cualquier otra
      const f = Float32Array.from(todo.firmas.subarray(k * K, k * K + K), (x) => x / 212), r = buscar(f, todo)
      assert.ok(r.k === k || dibujoDe(todo, r.k) === dibujoDe(todo, k) || r.parecido > 0.99)
    }
  })

  const casos = {
    "derecha y con buena luz": [GUIA, {}],
    "más lejos y corrida": [pose(0.9, 0.04, -0.03), {}],
    "torcida": [pose(0.95, 0, 0, 0.07), { ruido: 14 }],
    "inclinada, oscura y con sombra": [inclinada(pose(0.95), 2.2), { luz: 0.6, sombra: 0.45, ruido: 18 }],
  }
  for (const [nombre, [q, op]] of Object.entries(casos)) {
    test("reconoce la carta " + nombre, () => {
      let bien = 0
      CARTAS.forEach((c, i) => {
        const r = reconocer(foto(c, q, op), modelo, indice)
        if (segura(r)) assert.equal(r.k, i, `confundió la ${i} con la ${r.k} (${r.parecido.toFixed(2)})`)
        bien += segura(r) && r.k === i
      })
      assert.ok(bien >= 22, `solo reconoció ${bien} de 24`)
    })
  }

  test("también de cabeza, y dice dónde está", () => {
    const q = pose(0.95), alReves = Float32Array.of(q[4], q[5], q[6], q[7], q[0], q[1], q[2], q[3])
    const im = foto(CARTAS[5], alReves), r = reconocer(im, modelo, indice, { girada: true })
    assert.ok(segura(r) && r.k === 5)
    r.q.forEach((v, i) => assert.ok(Math.abs(v - alReves[i]) < 2.5, `esquina ${i}: ${v} en vez de ${alReves[i]}`))
  })

  test("una carta que no está en el índice no pasa", () => {
    for (let i = 0; i < 24; i++) assert.equal(segura(reconocer(foto(carta(9000 + i * 31), pose(0.97)), modelo, indice)), false)
  })

  test("una mesa vacía tampoco", () => {
    assert.equal(segura(reconocer(foto(CARTAS[0], pose(0.01), { ruido: 30 }), modelo, indice)), false)
  })

  test("distingue dos ediciones con el mismo dibujo por su símbolo", () => {
    const versiones = [1, 2].map((sello) => carta(1000, { sello })), listas = versiones.map(prepararVersion)
    versiones.forEach((v, i) => {
      const q = inclinada(pose(1, 0.01, 0.01, 0.02), 1.4), n = 6, r = distinguir(foto(v, q, { n, luz: 0.85, ruido: 10 }), pose(1).map((x) => x * n), listas)
      assert.equal(r.cual, i)
      assert.deepEqual(r.empate, [i])
      assert.ok(r.calce > CALZA, "calce " + r.calce)
    })
  })

  test("si las dos se ven iguales, lo dice en vez de adivinar", () => {
    const v = prepararVersion(carta(1000, { sello: 1 })), n = 6
    assert.deepEqual(distinguir(foto(carta(1000, { sello: 1 }), pose(1), { n }), pose(1).map((x) => x * n), [v, v]).empate, [0, 1])
  })

  test("y si la foto es de otra carta, no calza", () => {
    const n = 6
    assert.ok(distinguir(foto(carta(4242), pose(1), { n }), pose(1).map((x) => x * n), [prepararVersion(carta(1000))]).calce < CALZA)
  })

  test("un modelo de otra versión se rechaza", () => {
    assert.throws(() => leerModelo(new ArrayBuffer(1000)), /no corresponde/)
  })
})
