// Codex Hobby Center — reconocer una carta en una imagen, sin leer texto y sin librerías.
//
//   1. ubicar     encuentra las cuatro esquinas de la carta desde una posición aproximada. Es una cadena
//                 de seis correcciones aprendidas: cada una mira los bordes y la siguiente afina más.
//   2. firmar     resume la carta en 64 números que no cambian con la luz, los brillos ni el desenfoque.
//   3. buscar     la compara con la firma de cada dibujo de Magic (data/huellas/).
//   4. distinguir cuando un mismo dibujo salió en varias ediciones, mira solo donde se diferencian: el
//                 símbolo, el número, el marco.
//
// El modelo y las firmas los fabrica scripts/huellas.py, que repite estas mismas cuentas: si cambia algo de
// mirar() o de las medidas, hay que entrenar otra vez.

/** La imagen chica donde se busca la carta, y la guía que se ve en pantalla: una carta que ocupa el 82 % del alto. */
export const LW = 96, LH = 128, K = 64
const ALTO = LH * 0.82, ANCHO = (ALTO * 63) / 88
export const GUIA = Float32Array.of((LW - ANCHO) / 2, (LH - ALTO) / 2, (LW + ANCHO) / 2, (LH - ALTO) / 2, (LW + ANCHO) / 2, (LH + ALTO) / 2, (LW - ANCHO) / 2, (LH + ALTO) / 2)

const W = 16, H = 22, DIM = W * H * 3 // la firma mira la carta en 16 x 22 cuadros
const RW = 18, RH = 24, MARGEN = 0.13, RDIM = RW * RH * 3 + (RW - 1) * RH + RW * (RH - 1) + 1 // el localizador mira también alrededor
const PASOS = 6
const ESCALA = 212 // las firmas se guardan en enteros de -127 a 127

/** Las esquinas de un rectángulo centrado en la guía, más grande, más chico o girado. */
export function pose(escala = 1, dx = 0, dy = 0, giro = 0) {
  const c = Math.cos(giro) * escala, s = Math.sin(giro) * escala, q = new Float32Array(8)
  for (let i = 0; i < 8; i += 2) {
    const x = GUIA[i] - LW / 2, y = GUIA[i + 1] - LH / 2
    q[i] = LW / 2 + dx * ANCHO + x * c - y * s
    q[i + 1] = LH / 2 + dy * ANCHO + x * s + y * c
  }
  return q
}

/** El modelo: el localizador, el promedio y la base de la firma, en enteros de 16 bits con una escala por grupo. */
export function leerModelo(bytes) {
  const grupos = [...Array(PASOS).fill(RDIM * 8), DIM, ...Array(K).fill(DIM)], total = grupos.reduce((a, b) => a + b), cab = (grupos.length + 1) * 4
  if (bytes.byteLength !== cab + total * 2) throw new Error("El modelo del escáner no corresponde a esta versión.")
  const escalas = new Float32Array(bytes, 0, grupos.length), v = new Int16Array(bytes, cab), f = new Float32Array(total)
  let p = 0
  grupos.forEach((n, i) => {
    for (const fin = p + n; p < fin; p++) f[p] = v[p] * escalas[i]
  })
  const a = PASOS * RDIM * 8, b = a + DIM
  return { pasos: f.subarray(0, a), media: f.subarray(a, b), base: f.subarray(b) }
}
/** Los archivos de firmas. Cada fila: 16 bytes del dibujo, 3 de la carta, 1 del marco y 64 de la firma. */
export function leerIndice(partes) {
  const fila = 20 + K, n = partes.reduce((s, b) => s + b.byteLength / fila, 0), ids = new Uint8Array(n * 16), cartas = new Uint32Array(n), clases = new Uint8Array(n), firmas = new Int8Array(n * K)
  let k = 0
  for (const b of partes) {
    const u = new Uint8Array(b)
    for (let p = 0; p < u.length; p += fila, k++) {
      ids.set(u.subarray(p, p + 16), k * 16)
      cartas[k] = (u[p + 16] << 16) | (u[p + 17] << 8) | u[p + 18]
      clases[k] = u[p + 19]
      firmas.set(new Int8Array(b, p + 20, K), k * K)
    }
  }
  return { n, ids, cartas, clases, firmas }
}
/** El identificador del dibujo en Scryfall («illustration_id»). */
export const dibujoDe = (indice, k) => [...indice.ids.subarray(k * 16, k * 16 + 16)].map((b) => b.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")

/* ---------------------------------------------------------- imágenes */

/** Promedia cada punto con sus vecinos, a lo ancho y a lo alto. */
function suavizar(d, w, h, r, canales = 3) {
  const t = new Float32Array(d.length), o = new Float32Array(d.length), n = 2 * r + 1
  for (let c = 0; c < canales; c++) {
    for (let y = 0; y < h; y++) {
      const b = y * w * canales + c
      let s = 0
      for (let i = -r; i <= r; i++) s += d[b + Math.min(w - 1, Math.max(0, i)) * canales]
      for (let x = 0; x < w; x++) {
        t[b + x * canales] = s / n
        s += d[b + Math.min(w - 1, x + r + 1) * canales] - d[b + Math.max(0, x - r) * canales]
      }
    }
    for (let x = 0; x < w; x++) {
      const b = x * canales + c, f = w * canales
      let s = 0
      for (let i = -r; i <= r; i++) s += t[b + Math.min(h - 1, Math.max(0, i)) * f]
      for (let y = 0; y < h; y++) {
        o[b + y * f] = s / n
        s += t[b + Math.min(h - 1, y + r + 1) * f] - t[b + Math.max(0, y - r) * f]
      }
    }
  }
  return o
}
/**
 * De los píxeles de una imagen que mide un múltiplo de 96 x 128 a las dos versiones que se usan: una para ubicar y
 * otra para firmar. Con alReves la mira girada media vuelta.
 */
export function preparar({ w, data }, alReves = false) {
  const n = w / LW, d = new Float32Array(LW * LH * 3), f = 1 / (255 * n * n)
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    let r = 0, g = 0, b = 0
    for (let j = y * n; j < (y + 1) * n; j++) for (let i = x * n; i < (x + 1) * n; i++) {
      const p = (j * w + i) * 4
      r += data[p]
      g += data[p + 1]
      b += data[p + 2]
    }
    const k = (alReves ? LW * LH - 1 - y * LW - x : y * LW + x) * 3
    d[k] = r * f
    d[k + 1] = g * f
    d[k + 2] = b * f
  }
  return { fina: suavizar(d, LW, LH, 1), gruesa: suavizar(d, LW, LH, 2) }
}
/** Las mismas esquinas en la imagen girada media vuelta. */
const alReves = (q) => q.map((v, i) => (i % 2 ? LH : LW) - v)

/** Mira la imagen en una rejilla puesta entre las cuatro esquinas, y empareja la luz y el color de cada canal. */
function mirar(d, q, cols, filas, margen, v) {
  const total = cols * filas
  for (let j = 0, k = 0; j < filas; j++) {
    const b = ((j + 0.5) / filas) * (1 + 2 * margen) - margen
    const ix = q[0] * (1 - b) + q[6] * b, iy = q[1] * (1 - b) + q[7] * b, dx = q[2] * (1 - b) + q[4] * b - ix, dy = q[3] * (1 - b) + q[5] * b - iy
    for (let i = 0; i < cols; i++, k += 3) {
      const a = ((i + 0.5) / cols) * (1 + 2 * margen) - margen
      const x = Math.min(LW - 1.001, Math.max(0, ix + dx * a - 0.5)), y = Math.min(LH - 1.001, Math.max(0, iy + dy * a - 0.5))
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, p = (yi * LW + xi) * 3, r = p + LW * 3
      const a0 = (1 - fx) * (1 - fy), a1 = fx * (1 - fy), a2 = (1 - fx) * fy, a3 = fx * fy
      for (let c = 0; c < 3; c++) v[k + c] = Math.sqrt(d[p + c] * a0 + d[p + 3 + c] * a1 + d[r + c] * a2 + d[r + 3 + c] * a3)
    }
  }
  for (let c = 0; c < 3; c++) {
    let m = 0, s = 0
    for (let k = c; k < total * 3; k += 3) m += v[k]
    m /= total
    for (let k = c; k < total * 3; k += 3) {
      v[k] -= m
      s += v[k] * v[k]
    }
    s = 1 / (Math.sqrt(s / total) + 0.02)
    for (let k = c; k < total * 3; k += 3) v[k] *= s
  }
  return v
}

/* ------------------------------------------- ubicar, firmar y buscar */

const VR = new Float32Array(RDIM)
/** Corrige las esquinas desde una posición aproximada. */
export function ubicar(img, inicio, modelo) {
  const q = Float32Array.from(inicio), d = new Float64Array(8), tres = RW * 3
  for (let paso = 0; paso < PASOS; paso++) {
    mirar(img.fina, q, RW, RH, MARGEN, VR)
    // dónde cambia la imagen, a lo ancho y a lo alto: los bordes de la carta y de sus recuadros
    let k = RW * RH * 3
    const salto = (p, r) => Math.min(2, Math.max(Math.abs(VR[p] - VR[r]), Math.abs(VR[p + 1] - VR[r + 1]), Math.abs(VR[p + 2] - VR[r + 2])))
    for (let j = 0; j < RH; j++) for (let i = 0; i < RW - 1; i++) VR[k++] = salto(j * tres + i * 3, j * tres + i * 3 + 3)
    for (let j = 0; j < RH - 1; j++) for (let i = 0; i < RW; i++) VR[k++] = salto(j * tres + i * 3, (j + 1) * tres + i * 3)
    VR[k] = 1
    d.fill(0)
    for (let i = 0, p = paso * RDIM * 8; i < RDIM; i++) {
      const x = VR[i]
      for (let c = 0; c < 8; c++) d[c] += x * modelo.pasos[p++]
    }
    const ax = (q[2] - q[0] + q[4] - q[6]) / 2, ay = (q[3] - q[1] + q[5] - q[7]) / 2, bx = (q[6] - q[0] + q[4] - q[2]) / 2, by = (q[7] - q[1] + q[5] - q[3]) / 2
    for (let c = 0; c < 8; c += 2) {
      const u = Math.min(0.35, Math.max(-0.35, d[c])), w = Math.min(0.35, Math.max(-0.35, d[c + 1]))
      q[c] += u * ax + w * bx
      q[c + 1] += u * ay + w * by
    }
  }
  return q
}

const VF = new Float32Array(DIM), RAIZ = Math.sqrt(DIM)
/** La firma de lo que hay entre las cuatro esquinas: 64 números con largo 1. */
export function firmar(img, q, modelo) {
  mirar(img.gruesa, q, W, H, 0, VF)
  const o = new Float32Array(K)
  let s = 0
  for (let i = 0; i < DIM; i++) VF[i] = VF[i] / RAIZ - modelo.media[i]
  for (let k = 0, p = 0; k < K; k++) {
    let t = 0
    for (let i = 0; i < DIM; i++) t += VF[i] * modelo.base[p++]
    o[k] = t
    s += t * t
  }
  s = 1 / Math.sqrt(s || 1)
  for (let k = 0; k < K; k++) o[k] *= s
  return o
}
export const enteros = (firma) => Int8Array.from(firma, (x) => Math.max(-127, Math.min(127, Math.round(x * ESCALA))))

/** La más parecida del índice, qué tanto le saca a la siguiente carta distinta y cuáles otras la siguen de cerca. */
export function buscar(firma, indice) {
  const { n, cartas, firmas } = indice, primeras = [] // las tres cartas distintas más parecidas
  let corte = -Infinity
  for (let k = 0, p = 0; k < n; k++) {
    let t = 0
    for (let c = 0; c < K; c += 4) t += firma[c] * firmas[p + c] + firma[c + 1] * firmas[p + c + 1] + firma[c + 2] * firmas[p + c + 2] + firma[c + 3] * firmas[p + c + 3]
    p += K
    if (t <= corte) continue
    const ya = primeras.findIndex((x) => cartas[x.k] === cartas[k])
    if (ya >= 0) {
      if (primeras[ya].t >= t) continue
      primeras.splice(ya, 1)
    }
    primeras.push({ k, t })
    primeras.sort((a, b) => b.t - a.t)
    primeras.length = Math.min(3, primeras.length)
    if (primeras.length === 3) corte = primeras[2].t
  }
  const [a, b] = primeras
  return { k: a.k, parecido: a.t / ESCALA, margen: b ? (a.t - b.t) / ESCALA : 1, otras: primeras.slice(1).filter((x) => a.t - x.t < 0.16 * ESCALA).map((x) => x.k) }
}

/** ¿Las esquinas forman una carta? Descarta formas imposibles antes de creerle al resultado. */
export function formaDeCarta(q) {
  const lado = (i, j) => Math.hypot(q[j] - q[i], q[j + 1] - q[i + 1]), ar = lado(0, 2), de = lado(2, 4), ab = lado(6, 4), iz = lado(0, 6), ancho = (ar + ab) / 2, alto = (de + iz) / 2
  return ancho > 24 && Math.abs(alto / ancho / (88 / 63) - 1) < 0.16 && Math.max(ar / ab, ab / ar, de / iz, iz / de) < 1.22
}

const INICIOS = [pose(1), pose(0.84)]
// para una foto suelta la carta puede estar en cualquier parte
const FOTO = []
for (const e of [1.12, 0.95, 0.78, 0.62]) for (const x of e > 0.9 ? [0] : [-0.18, 0, 0.18]) for (const y of e > 0.9 ? [0] : [-0.22, 0, 0.22]) FOTO.push(pose(e, x, y))

/**
 * Reconoce la carta de una imagen (múltiplo de 96 x 128). antes: las esquinas del cuadro anterior, si las hay;
 * girada: la carta está de cabeza; foto: una foto suelta, donde la carta puede estar en cualquier parte.
 * Devuelve { q, k, parecido, margen } con lo mejor que encontró, o null si nada tiene forma de carta.
 */
export function reconocer(imagen, modelo, indice, { antes = null, foto = false, girada = false } = {}) {
  const img = preparar(imagen, girada)
  let r = null
  for (const ini of foto ? FOTO : antes ? [girada ? alReves(antes) : antes, ...INICIOS] : INICIOS) {
    const q = ubicar(img, ini, modelo)
    if (!formaDeCarta(q)) continue
    const x = buscar(firmar(img, q, modelo), indice)
    if (!r || x.parecido > r.parecido) r = { ...x, q }
    if (r.parecido > (foto ? 0.93 : 0.88)) break
  }
  if (r && girada) r.q = alReves(r.q)
  return r
}
/**
 * Cuándo creerle: una carta bien ubicada pasa de 0.85 y la que sigue queda lejos. Las Sagas, las Salas y otras que
 * comparten el diseño se parecen mucho entre sí: esas pasan, pero con «otras» para compararlas con su imagen real.
 */
export const segura = (r) => !!r && r.parecido > (r.otras.length ? 0.85 : 0.74)

/* ---------------------------------------------------------- distinguir */

const VW = 488, VH = 680, BLOQUE = 20 // las imágenes «normal» de Scryfall

/** La transformación que lleva un punto de la carta (0 a 1) a la foto. */
function perspectiva(q) {
  const a1 = q[2] - q[4], a2 = q[6] - q[4], a3 = q[0] - q[2] + q[4] - q[6], b1 = q[3] - q[5], b2 = q[7] - q[5], b3 = q[1] - q[3] + q[5] - q[7], n = a1 * b2 - a2 * b1
  const g = (a3 * b2 - a2 * b3) / n, h = (a1 * b3 - a3 * b1) / n
  return [q[2] - q[0] + g * q[2], q[6] - q[0] + h * q[6], q[0], q[3] - q[1] + g * q[3], q[7] - q[1] + h * q[7], q[1], g, h]
}
/** Gris sin la luz de alrededor: cada punto se mide contra su vecindario, así una sombra o un brillo suave no cuentan. */
function relieve({ w, h, data }, r, antes = 0) {
  let g = new Float32Array(w * h)
  for (let i = 0, k = 0; k < g.length; i += 4) g[k++] = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255
  if (antes) g = suavizar(g, w, h, antes, 1)
  const m = suavizar(g, w, h, r, 1), v = suavizar(g.map((x) => x * x), w, h, r, 1)
  for (let k = 0; k < g.length; k++) g[k] = (g[k] - m[k]) / (Math.sqrt(Math.max(0, v[k] - m[k] * m[k])) + 0.03)
  return { w, h, d: g }
}
function leer(im, x, y) {
  x = Math.min(im.w - 1.001, Math.max(0, x - 0.5))
  y = Math.min(im.h - 1.001, Math.max(0, y - 0.5))
  const i = x | 0, j = y | 0, fx = x - i, fy = y - j, p = j * im.w + i, d = im.d
  return d[p] * (1 - fx) * (1 - fy) + d[p + 1] * fx * (1 - fy) + d[p + im.w] * (1 - fx) * fy + d[p + im.w + 1] * fx * fy
}
/** Los puntos de la carta con más dibujo, repartidos por toda ella. */
function puntos(im) {
  const r = []
  for (let by = 0; by < VH - 17; by += 17) for (let bx = 0; bx < VW - 17; bx += 17) {
    const l = []
    for (let y = by + 1; y < by + 17; y += 3) for (let x = bx + 1; x < bx + 17; x += 3) {
      const p = y * VW + x
      l.push([Math.abs(im.d[p + 1] - im.d[p - 1]) + Math.abs(im.d[p + VW] - im.d[p - VW]), x, y, im.d[p]])
    }
    l.sort((a, b) => b[0] - a[0])
    r.push(l[0], l[1])
  }
  return Float32Array.from(r.flatMap((x) => [(x[1] + 0.5) / VW, (x[2] + 0.5) / VH, x[3]]))
}
function calza(foto, q, pts) {
  const [a, b, c, d, e, f, g, h] = perspectiva(q)
  let sp = 0, sr = 0, spr = 0, sp2 = 0, sr2 = 0
  const n = pts.length / 3
  for (let i = 0; i < pts.length; i += 3) {
    const u = pts[i], v = pts[i + 1], z = 1 / (g * u + h * v + 1), p = leer(foto, (a * u + b * v + c) * z, (d * u + e * v + f) * z), r = pts[i + 2]
    sp += p
    sr += r
    spr += p * r
    sp2 += p * p
    sr2 += r * r
  }
  return (spr - (sp * sr) / n) / Math.sqrt((sp2 - (sp * sp) / n) * (sr2 - (sr * sr) / n) || 1)
}
/** Acomoda las esquinas hasta que la foto calce con la imagen de la carta. */
function ajustar(foto, q, pts, pasos) {
  q = Float64Array.from(q)
  let mejor = calza(foto, q, pts)
  const escala = Math.hypot(q[2] - q[0], q[3] - q[1]) / VW
  const mover = [[1, 0, 1, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 1, 0, 1], [-1, -1.4, 1, -1.4, 1, 1.4, -1, 1.4], [1.4, -1, 1.4, 1, -1.4, 1, -1.4, -1]]
  for (let i = 0; i < 8; i++) mover.push(Array.from({ length: 8 }, (_, k) => +(k === i)))
  for (const paso of pasos) for (let vuelta = 0; vuelta < 4; vuelta++) {
    let cambio = false
    for (const m of mover) for (const s of [paso, -paso]) {
      const p = q.map((x, k) => x + m[k] * s * escala), n = calza(foto, p, pts)
      if (n > mejor) {
        mejor = n
        q = p
        cambio = true
        break
      }
    }
    if (!cambio) break
  }
  return { q, calce: mejor }
}

/** Prepara la imagen de una versión para compararla (conviene guardarla: es la parte lenta). */
export function prepararVersion(img) {
  const lejos = relieve(img, 14, 3), cerca = relieve(img, 14, 1)
  return { cerca, lejos: puntos(lejos), fino: puntos(cerca) }
}
/**
 * De varias versiones con el mismo dibujo, cuál es la de la foto. foto: { w, h, data } en RGBA; q: las esquinas en
 * ella; versiones: lo que da prepararVersion. Devuelve { cual, empate, calce }: empate trae todas las que podrían ser
 * (una sola si no hay duda) y calce qué tan bien se ve la carta en la foto: por debajo de CALZA no hay que creerle.
 */
export function distinguir(foto, q, versiones) {
  const r = Math.max(4, Math.round((14 * Math.hypot(q[2] - q[0], q[3] - q[1])) / VW)), k = r / 14
  const lejos = relieve(foto, r, Math.max(1, Math.round(3 * k))), cerca = relieve(foto, r, k > 0.8 ? 1 : 0)
  // primero todas contra la de la mejor pinta; después cada una por su lado, que los escaneos no son idénticos
  let base = null
  for (const v of versiones) {
    const a = ajustar(lejos, base ? base.q : q, v.lejos, base ? [2, 1] : [8, 4, 2, 1])
    if (!base || a.calce > base.calce) base = a
  }
  const nx = Math.floor(VW / BLOQUE), ny = VH / BLOQUE, nb = nx * ny
  const notas = versiones.map((v) => {
    const { q: p } = ajustar(cerca, base.q, v.fino, [1.5, 0.7, 0.35]), [a, b, c, d, e, f, g, h] = perspectiva(p), n = new Float32Array(nb)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let sp = 0, sr = 0, spr = 0, sp2 = 0, sr2 = 0, m = 0
      for (let y = j * BLOQUE; y < (j + 1) * BLOQUE; y += 2) for (let x = i * BLOQUE; x < (i + 1) * BLOQUE; x += 2) {
        const u = (x + 0.5) / VW, w = (y + 0.5) / VH, z = 1 / (g * u + h * w + 1), s = leer(cerca, (a * u + b * w + c) * z, (d * u + e * w + f) * z), t = v.cerca.d[y * VW + x]
        sp += s
        sr += t
        spr += s * t
        sp2 += s * s
        sr2 += t * t
        m++
      }
      n[j * nx + i] = (spr - (sp * sr) / m) / Math.sqrt((sp2 - (sp * sp) / m) * (sr2 - (sr * sr) / m) + 1)
    }
    return n
  })
  // cada par se decide solo en los cuadros donde las dos versiones se diferencian y alguna explica la foto
  const puntaje = (i, j) => {
    let s = 0, t = 0
    for (let c = 0; c < nb; c++) {
      const x = notas[i][c], y = notas[j][c], peso = distancia(versiones[i].cerca, versiones[j].cerca, c, nx)
      if (peso < 0.25 || Math.max(x, y) < 0.35) continue
      s += peso * (x - y)
      t += peso
    }
    return t ? s / Math.sqrt(t) : 0
  }
  let cual = 0
  for (let i = 1; i < versiones.length; i++) if (puntaje(i, cual) > 0) cual = i
  return { cual, empate: versiones.map((_, i) => i).filter((i) => i === cual || puntaje(cual, i) < 0.15), calce: base.calce }
}
export const CALZA = 0.62
/** Cuánto se diferencian dos versiones en un cuadro: 0 si son iguales. */
function distancia(a, b, c, nx) {
  const i = c % nx, j = (c / nx) | 0
  let sa = 0, sb = 0, sab = 0, sa2 = 0, sb2 = 0, m = 0
  for (let y = j * BLOQUE; y < (j + 1) * BLOQUE; y += 2) for (let x = i * BLOQUE; x < (i + 1) * BLOQUE; x += 2) {
    const s = a.d[y * VW + x], t = b.d[y * VW + x]
    sa += s
    sb += t
    sab += s * t
    sa2 += s * s
    sb2 += t * t
    m++
  }
  const va = sa2 - (sa * sa) / m, vb = sb2 - (sb * sb) / m
  return Math.max(va, vb) < m * 0.08 ? 0 : 1 - (sab - (sa * sb) / m) / Math.sqrt(va * vb + 1)
}
