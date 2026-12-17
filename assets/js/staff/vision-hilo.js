// Codex Hobby Center — el trabajo pesado del escáner, en un hilo aparte para que la pantalla no se trabe.

import { dibujoDe, distinguir, leerIndice, leerModelo, LW, preparar, prepararVersion, reconocer, segura, ubicar } from "./vision.js"

let modelo = null, indice = null
const versiones = new Map() // las últimas imágenes comparadas: una carta repetida no se vuelve a bajar
const CABEN = 32

async function version(id) {
  if (versiones.has(id)) return versiones.get(id)
  const r = await fetch(`https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg`)
  if (!r.ok) return null
  const bmp = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(488, 680).getContext("2d", { willReadFrequently: true })
  c.drawImage(bmp, 0, 0, 488, 680)
  const { data } = c.getImageData(0, 0, 488, 680), v = prepararVersion({ w: 488, h: 680, data })
  versiones.set(id, v)
  if (versiones.size > CABEN) versiones.delete(versiones.keys().next().value)
  return v
}

const HACER = {
  abrir({ datos, partes }) {
    modelo = leerModelo(datos)
    if (partes) indice = leerIndice(partes)
    return { dibujos: indice ? indice.n : 0 }
  },
  /** Una imagen de la cámara: qué carta es y dónde está. */
  cuadro({ imagen, antes, foto }) {
    let r = null
    // derecha y, si no es ninguna, de cabeza
    for (const girada of [false, true]) {
      const x = reconocer(imagen, modelo, indice, { antes, foto, girada })
      if (x && (!r || x.parecido > r.parecido)) r = x
      if (segura(r)) break
    }
    return r && { q: r.q, parecido: r.parecido, segura: segura(r), carta: indice.cartas[r.k], clase: indice.clases[r.k], dibujo: dibujoDe(indice, r.k), otras: r.otras.map((k) => dibujoDe(indice, k)) }
  },
  /** Una foto grande: cuál de estas versiones es. q: más o menos dónde está la carta, en la imagen de 96 x 128. */
  async edicion({ foto, q, ids }) {
    const n = Math.floor(foto.w / LW), chica = { w: n * LW, data: null }
    const c = new OffscreenCanvas(foto.w, foto.h).getContext("2d"), d = new OffscreenCanvas(n * LW, (n * LW * 4) / 3).getContext("2d")
    c.putImageData(new ImageData(foto.data, foto.w, foto.h), 0, 0)
    d.drawImage(c.canvas, 0, 0, d.canvas.width, d.canvas.height)
    chica.data = d.getImageData(0, 0, d.canvas.width, d.canvas.height).data
    const alReves = q[1] > q[7], esquinas = alReves ? Float32Array.from(q) : ubicar(preparar(chica), q, modelo)
    const l = (await Promise.all(ids.map(async (id) => ({ id, v: await version(id).catch(() => null) })))).filter((x) => x.v)
    if (!l.length) return null
    const r = distinguir(foto, esquinas.map((x) => (x * foto.w) / LW), l.map((x) => x.v))
    return { id: l[r.cual].id, empate: r.empate.map((i) => l[i].id), calce: r.calce }
  },
}

onmessage = async ({ data: { n, hacer, ...x } }) => {
  try {
    postMessage({ n, r: await HACER[hacer](x) })
  } catch (e) {
    postMessage({ n, error: e.message || String(e) })
  }
}
