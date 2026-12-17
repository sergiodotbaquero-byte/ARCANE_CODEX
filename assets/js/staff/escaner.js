// Codex Hobby Center — escanear cartas con la cámara del teléfono o del computador, o desde fotos. Todo pasa en
// este equipo: ninguna imagen de la cámara sale de él. A Scryfall solo se le pregunta por la carta ya reconocida.

import { $, aviso, cuantas, dinero, esc, icono, imagen, numero } from "./ui.js"
import { elegirVersion, opciones } from "./manual.js"
import { mismoDibujo } from "./scryfall.js"
import { CALZA, GUIA, LH, LW } from "./vision.js"

const HUELLAS = new URL("../../../data/huellas/", import.meta.url)
const VECES = 3 // cuántos cuadros seguidos tienen que decir lo mismo
const SE_FUE = 650 // milisegundos sin ver la última carta para darla por retirada
const MAXIMAS = 30 // versiones que se comparan por carta
const INTENTOS = 3 // cuántas veces insiste con una carta que no alcanza a ver bien

/* -------------------------------------------------- los dos hilos */

function abrirHilo() {
  const w = new Worker(new URL("./vision-hilo.js", import.meta.url), { type: "module" }), esperan = new Map()
  let n = 0
  w.onmessage = ({ data }) => {
    const p = esperan.get(data.n)
    esperan.delete(data.n)
    data.error ? p.no(new Error(data.error)) : p.si(data.r)
  }
  w.onerror = () => {
    for (const p of esperan.values()) p.no(new Error("El escáner se detuvo. Vuelve a cargar la página."))
    esperan.clear()
  }
  return {
    pedir: (hacer, x = {}, mueve = []) => new Promise((si, no) => {
      esperan.set(++n, { si, no })
      w.postMessage({ n, hacer, ...x }, mueve)
    }),
  }
}

/** Baja las firmas la primera vez y las guarda en el equipo. Solo vuelve a bajar los archivos que cambiaron. */
async function bajar(avance) {
  const pedir = async (r, op) => {
    const x = await fetch(r, op).catch(() => null)
    if (!x || !x.ok) throw new Error("No pudimos bajar los datos del escáner. Revisa tu conexión.")
    return x
  }
  const info = await (await pedir(new URL("indice.json", HUELLAS), { cache: "no-cache" })).json(), lista = [["modelo.bin", info.modelo], ...info.archivos]
  const guarda = globalThis.caches ? await caches.open("codex-huellas").catch(() => null) : null
  let listos = 0
  const datos = await Promise.all(lista.map(async ([nombre, huella]) => {
    const url = new URL(`${nombre}?v=${huella}`, HUELLAS).href
    let r = guarda && (await guarda.match(url))
    if (!r) {
      r = await pedir(url)
      if (guarda) await guarda.put(url, r.clone()).catch(() => {})
    }
    const b = await r.arrayBuffer()
    avance(++listos / lista.length)
    return b
  }))
  if (guarda) for (const k of await guarda.keys()) if (!lista.some(([n, h]) => k.url.endsWith(`/${n}?v=${h}`))) guarda.delete(k)
  return { info, datos }
}

let taller = null // se abre una vez y queda listo mientras dure la página
function abrirTaller(avance) {
  return (taller ||= (async () => {
    const { info, datos: [modelo, ...partes] } = await bajar(avance), ojo = abrirHilo(), lupa = abrirHilo()
    await Promise.all([ojo.pedir("abrir", { datos: modelo, partes }), lupa.pedir("abrir", { datos: modelo })])
    return { info, ojo, lupa }
  })().catch((e) => {
    taller = null
    throw e
  }))
}

/* ------------------------------------------------------- sonidos */

let audio = null
function sonar(notas) {
  try {
    audio ||= new AudioContext()
    if (audio.state === "suspended") audio.resume()
    notas.forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.09
      o.frequency.value = hz
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
      o.connect(g).connect(audio.destination)
      o.start(t)
      o.stop(t + 0.12)
    })
  } catch {}
}
const SI = [880, 1318], OTRA = [523], NO = [196, 165]

/* ----------------------------------------------------- la pantalla */

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const recordado = (k, x) => {
  try {
    if (x === undefined) return localStorage.getItem(k) || ""
    localStorage.setItem(k, x)
  } catch {}
  return ""
}
const GUIAS = (() => {
  // las cuatro escuadras del marco
  const [x0, y0, , , x1, y1] = GUIA, l = 9, c = 2.6, e = (x, y, dx, dy) => `M${x + dx * l} ${y}H${x + dx * c}L${x} ${y + dy * c}V${y + dy * l}`
  return e(x0, y0, 1, 1) + e(x1, y0, -1, 1) + e(x1, y1, -1, -1) + e(x0, y1, 1, -1)
})()

export function montar(el, { agregar, quitarCopias, sinReconocer, precioDe, porEdicion }) {
  const op = opciones(false)
  el.innerHTML = `<section class="st-tarjeta st-escaner"><div class="st-tarjeta-cab"><div><h2>Escanear</h2><p>Pon una carta dentro del marco. Al reconocerla se anota sola y puedes poner la siguiente encima.</p></div></div>
    <div class="st-visor ac-noche" data-estado="apagada"><video playsinline muted></video><svg viewBox="0 0 ${LW} ${LH}" aria-hidden="true"><path class="st-guia" d="${GUIAS}"/><polygon class="st-hallada" points=""/></svg>
      <div class="st-visor-inicio"><span class="st-soltar-ico">${icono("camara", 34)}</span><p class="st-texto" id="inicio"></p><button type="button" class="ac-btn ac-btn-solid" data-encender disabled>Encender la cámara</button></div>
      <div class="st-visor-pie"><p id="dice" role="status"></p><button type="button" class="ac-btn ac-btn-solid ac-btn-sm" data-otra title="También con la barra espaciadora" hidden>+1 copia</button><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-buscar hidden>Buscarla</button></div></div>
    <div class="st-visor-mandos"><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-fotos disabled>Subir fotos</button><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-luz aria-pressed="false" hidden>Linterna</button><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-sonido>Sonido</button><select class="st-mini" aria-label="Cámara" hidden></select><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-apagar hidden>Apagar</button><input type="file" accept="image/*" multiple hidden></div>
    <div id="ultima"></div><p class="ac-campo-nota" id="alcance"></p></section>`
  const caja = $("section", el), visor = $(".st-visor", el), video = $("video", el), dice = $("#dice", el), marca = $(".st-hallada", el), camaras = $("select[aria-label=Cámara]", el)
  $(".st-tarjeta-cab", caja).after(op.el)
  let flujo = null, vivo = true, hilos = null, sonido = recordado("st-sonido") !== "no", pantalla = null
  // lo que se está viendo
  let racha = { carta: -1, n: 0 }, ultima = null, antes = null, sinLeer = 0, fallas = { carta: -1, n: 0, hasta: 0 }
  // lo que se está anotando: una carta a la vez, en orden
  let cola = Promise.resolve(), pendientes = 0, anotada = null

  const decir = (t) => dice.textContent !== t && (dice.textContent = t)
  const estado = (e) => (visor.dataset.estado = e)
  const ver = (sel, si) => ($(sel, el).hidden = !si)

  /* ------------------------------------------------ preparar todo */

  const inicio = $("#inicio", el)
  inicio.textContent = "Preparando el escáner…"
  abrirTaller((p) => vivo && (inicio.textContent = `Preparando el escáner: ${Math.round(p * 100)} %`)).then(({ info, ojo, lupa }) => {
    if (!vivo) return
    hilos = { ojo, lupa }
    inicio.textContent = "Las imágenes no salen de este equipo."
    $("[data-encender]", el).disabled = $("[data-fotos]", el).disabled = false
    $("#alcance", el).textContent = info.todas ? `Reconoce ${numero(info.dibujos)} dibujos de Magic, en cualquier idioma.` : `Por ahora reconoce ${numero(info.dibujos)} dibujos: los de las cartas que ya están en tu catálogo. Las demás agrégalas a mano.`
  }, (e) => vivo && (inicio.textContent = e.message))

  /* ----------------------------------------------------- la cámara */

  async function encender(id = recordado("st-camara")) {
    if (!navigator.mediaDevices) return void (inicio.textContent = "Este navegador solo deja usar la cámara en páginas seguras (https). Puedes subir fotos.")
    apagar()
    inicio.textContent = "Da permiso para usar la cámara…"
    const tamano = { width: { ideal: 1920 }, height: { ideal: 1080 } }
    const abrir = (cual) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...cual, ...tamano } })
    try {
      flujo = await (id ? abrir({ deviceId: { exact: id } }).catch((e) => (e.name === "NotAllowedError" ? Promise.reject(e) : abrir({ facingMode: { ideal: "environment" } }))) : abrir({ facingMode: { ideal: "environment" } }))
    } catch (e) {
      const porque = { NotAllowedError: "No hay permiso para usar la cámara. Actívalo en el candado de la barra de direcciones.", NotFoundError: "Este equipo no tiene cámara. Puedes subir fotos.", NotReadableError: "Otro programa está usando la cámara. Ciérralo e intenta de nuevo." }
      inicio.textContent = porque[e.name] || "No pudimos abrir la cámara. Puedes subir fotos."
      return
    }
    if (!vivo) return apagar()
    const pista = flujo.getVideoTracks()[0], puede = pista.getCapabilities ? pista.getCapabilities() : {}
    if ((puede.focusMode || []).includes("continuous")) pista.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {})
    ver("[data-luz]", !!puede.torch)
    video.srcObject = flujo
    await video.play().catch(() => {})
    estado("buscando")
    ver("[data-apagar]", true)
    visor.scrollIntoView({ block: "center" })
    decir("Pon una carta dentro del marco.")
    const todas = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === "videoinput")
    camaras.innerHTML = todas.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || "Cámara " + (i + 1))}</option>`).join("")
    camaras.value = pista.getSettings().deviceId || ""
    camaras.hidden = todas.length < 2
    // que la pantalla no se apague a mitad de una caja
    navigator.wakeLock?.request("screen").then((w) => (pantalla = w), () => {})
    mirar(flujo)
  }
  function apagar() {
    flujo?.getTracks().forEach((t) => t.stop())
    flujo = video.srcObject = null
    pantalla?.release().catch(() => {})
    pantalla = null
    if (!vivo) return
    estado("apagada")
    marca.setAttribute("points", "")
    inicio.textContent = "Las imágenes no salen de este equipo."
    for (const s of ["[data-apagar]", "[data-luz]", "[data-otra]", "[data-buscar]"]) ver(s, false)
    decir("")
  }

  // el recorte de 3 x 4 del centro de la cámara, que es lo que se ve en pantalla
  const chico = Object.assign(document.createElement("canvas"), { width: LW * 4, height: LH * 4 }).getContext("2d", { willReadFrequently: true }), grande = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  function recortar(c, origen, w, h) {
    const alto = Math.min(h, (w * 4) / 3), ancho = (alto * 3) / 4
    c.imageSmoothingQuality = "high"
    c.drawImage(origen, (w - ancho) / 2, (h - alto) / 2, ancho, alto, 0, 0, c.canvas.width, c.canvas.height)
    const { width, height } = c.canvas
    return { w: width, h: height, data: c.getImageData(0, 0, width, height).data }
  }
  function fotografiar(origen, w, h) {
    const alto = Math.min(1280, Math.round(Math.min(h, (w * 4) / 3)))
    grande.canvas.height = alto
    grande.canvas.width = Math.round((alto * 3) / 4)
    return recortar(grande, origen, w, h)
  }

  async function mirar(mio) {
    while (vivo && flujo === mio) {
      if (video.readyState >= 2 && !document.hidden && pendientes < 6) {
        const img = recortar(chico, video, video.videoWidth, video.videoHeight)
        try {
          const r = await hilos.ojo.pedir("cuadro", { imagen: img, antes }, [img.data.buffer])
          if (vivo && flujo === mio) entender(r, performance.now())
        } catch (e) {
          decir(e.message)
          return
        }
      }
      await dormir(35)
    }
  }

  function entender(r, t) {
    const si = r && r.segura
    antes = si ? r.q : null
    marca.setAttribute("points", si ? [0, 2, 4, 6].map((i) => `${r.q[i].toFixed(1)},${r.q[i + 1].toFixed(1)}`).join(" ") : "")
    if (!si) {
      racha.n = Math.max(0, racha.n - 1)
      if (ultima && t - ultima.visto > SE_FUE) {
        ultima.salio = true
        if (visor.dataset.estado !== "buscando") estado("buscando")
        ver("[data-otra]", false)
        if (pendientes === 0) decir("Pon la siguiente carta.")
      }
      sinLeer ||= t
      if (t - sinLeer > 4000) {
        decir("¿No la reconoce? Acércala, quita el brillo o búscala por su nombre.")
        ver("[data-buscar]", true)
      }
      return
    }
    sinLeer = 0
    ver("[data-buscar]", false)
    if (r.carta === racha.carta) racha.n++
    else racha = { carta: r.carta, n: 1 }
    if (ultima && ultima.carta === r.carta) {
      ultima.visto = t
      if (ultima.salio && visor.dataset.estado !== "repetida" && racha.n >= VECES) {
        // volvió a aparecer: puede ser otra copia o la misma que se movió; solo la persona lo sabe
        estado("repetida")
        decir(`${ultima.nombre || "Esa carta"} ya está anotada. ¿Es otra copia?`)
        ver("[data-otra]", true)
        if (sonido) sonar(OTRA)
      }
      ultima.r = r
      return
    }
    if (racha.n < VECES || (fallas.carta === r.carta && t < fallas.hasta)) return
    ultima = { carta: r.carta, visto: t, salio: false, r, nombre: "" }
    tomar(r)
  }

  function celebrar() {
    estado("anotada")
    ver("[data-otra]", true)
    if (sonido) sonar(SI)
    navigator.vibrate?.(35)
  }
  function tomar(r, repite) {
    celebrar()
    decir("Buscando la edición…")
    encolar({ r, foto: fotografiar(video, video.videoWidth, video.videoHeight), opciones: op.leer(), repite })
  }
  /** Otra copia de la última. Si la carta se movió de la cámara puede ser de otra edición, así que se mira otra vez. */
  function otraCopia() {
    if (!flujo || !ultima) return
    const misma = !ultima.salio && anotada && anotada.carta === ultima.carta
    ultima.salio = false
    ultima.visto = performance.now()
    if (!misma) return tomar(ultima.r, anotada && anotada.carta === ultima.carta ? anotada.fila.id : "")
    celebrar()
    const { fila, carta } = anotada
    pendientes++
    cola = cola.then(() => agregar("escaneo", { id: fila.id, f: fila.f, cd: fila.cd, lg: fila.lg, q: 1 })).then((x) => mostrar(x, carta), (e) => aviso(e.message, { malo: true })).finally(() => pendientes--)
  }

  /* --------------------------------- de la foto a la carta exacta */

  function encolar(x) {
    pendientes++
    return (cola = cola.then(() => anotar(x)).catch((e) => {
      console.error(e)
      if (vivo) {
        if (sonido && flujo) sonar(NO)
        decir(e.message)
        // se vuelve a intentar con otro cuadro; si no hay caso, se deja quieta para no insistir sin fin
        fallas = { carta: x.r.carta, n: fallas.carta === x.r.carta ? fallas.n + 1 : 1, hasta: performance.now() + 1200 }
        if (fallas.n >= INTENTOS) ver("[data-buscar]", true)
        else if (ultima && ultima.carta === x.r.carta) ultima = null
        estado("buscando")
        ver("[data-otra]", false)
      }
      return e
    }).finally(() => pendientes--))
  }
  async function anotar({ r, foto, opciones, repite }) {
    const grupos = await Promise.all([r.dibujo, ...r.otras].map((d) => mismoDibujo(d)))
    // primero las del mismo marco, que son las más probables; entre ellas, las más nuevas
    const todas = grupos.flatMap((g, i) => g.map((v) => ({ ...v, orden: i * 2 + (i === 0 && v.clase !== r.clase) }))).sort((a, b) => a.orden - b.orden), lista = todas.filter((v) => v.img).slice(0, MAXIMAS)
    if (!todas.length) throw new Error("Scryfall no encuentra esa carta. Agrégala a mano.")
    let v = lista[0] || todas[0], avisos = []
    if (lista.length > 1) {
      const comparar = (foto, q, ids) => hilos.lupa.pedir("edicion", { foto, q, ids }, [foto.data.buffer]), calza = (e) => !!e && e.calce > CALZA
      let e = await comparar(foto, r.q, lista.map((x) => x.id))
      // si quedó la duda y la carta sigue ahí, una segunda foto suele aclararla
      for (let i = 0; i < 2 && !(calza(e) && e.empate.length === 1) && flujo && ultima && ultima.carta === r.carta && !ultima.salio; i++) {
        await dormir(220)
        const x = await comparar(fotografiar(video, video.videoWidth, video.videoHeight), ultima ? ultima.r.q : r.q, calza(e) ? e.empate : lista.map((y) => y.id))
        if (calza(x) && (!calza(e) || x.empate.length < e.empate.length)) e = x
      }
      if (r.otras.length && !calza(e)) throw new Error("No la alcanzo a ver bien. Acércala y déjala quieta un momento.")
      // entre las que podrían ser: la de la copia anterior, la edición que más va saliendo, una normal antes que una promoción
      const van = porEdicion(), dudosas = calza(e) ? lista.filter((x) => e.empate.includes(x.id)) : lista.filter((x) => x.n === lista[0].n)
      v = dudosas.find((x) => x.id === repite) || dudosas.sort((a, b) => a.rara - b.rara || (van[b.s] || 0) - (van[a.s] || 0) || (calza(e) ? (b.id === e.id) - (a.id === e.id) : 0))[0]
      if (dudosas.length > 1 || todas.length > MAXIMAS) avisos = [`Este dibujo salió en ${cuantas(todas.filter((x) => x.n === v.n).length, "edición", "ediciones")}: revisa que sea esta.`]
    }
    // si esa versión solo existe en foil (o solo normal), no hay nada que elegir
    const fin = v.fin.map((f) => ({ nonfoil: "n", foil: "f", etched: "e" })[f]).filter(Boolean)
    const fila = await agregar("escaneo", { id: v.id, f: fin.length === 1 ? fin[0] : opciones.f, cd: opciones.cd, lg: opciones.lg, q: 1, avisos })
    fallas = { carta: -1, n: 0, hasta: 0 }
    mostrar(fila, r.carta, avisos)
  }

  function mostrar(fila, carta, avisos = []) {
    anotada = { fila, carta, avisos }
    if (ultima && ultima.carta === carta) ultima.nombre = fila.c.n
    if (!vivo) return
    pintarUltima()
    if (flujo && visor.dataset.estado !== "repetida") decir(`Anotada: ${fila.c.n}${fila.q > 1 ? ` (van ${numero(fila.q)})` : ""}`)
  }
  function pintarUltima() {
    const c = $("#ultima", el)
    if (!anotada) return void (c.innerHTML = "")
    const { fila, avisos } = anotada, x = fila.c
    c.innerHTML = `<article class="st-ultima">${imagen(fila.id, "normal", x.img)}<div><h3>${esc(x.n)}</h3><p>${esc([x.es, `${x.sn} ${x.cn}`].filter(Boolean).join(" · "))}</p><p><b>${dinero(precioDe(fila))}</b>${fila.q > 1 ? ` · van ${numero(fila.q)} copias` : ""}</p>${avisos.map((t) => `<p class="st-ojo">${icono("alerta", 13)}${esc(t)}</p>`).join("")}<div class="st-acciones"><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-deshace>Deshacer</button><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-cambia>Cambiar edición</button></div></div></article>`
  }
  function deshacer() {
    if (!anotada) return
    const { fila } = anotada
    quitarCopias(fila.u)
    anotada = null
    if (ultima) ultima.salio = true
    pintarUltima()
    decir(`Quitamos ${fila.c.n}.`)
  }

  /* ---------------------------------------------------- las fotos */

  async function leerFotos(archivos) {
    const boton = $("[data-fotos]", el), no = []
    boton.disabled = true
    let bien = 0
    for (const [i, a] of archivos.entries()) {
      if (!vivo) return
      boton.textContent = `Foto ${i + 1} de ${archivos.length}…`
      try {
        const r = await leerFoto(await createImageBitmap(a, { imageOrientation: "from-image" }))
        const e = r && (await encolar({ ...r, opciones: op.leer() }))
        if (!r || e instanceof Error) no.push([a.name, r ? e.message : "No reconocimos la carta de esta foto."])
        else bien++
      } catch {
        no.push([a.name, "Ese archivo no es una imagen que se pueda abrir."])
      }
    }
    for (const [nombre, motivo] of no) sinReconocer("escaneo", nombre, motivo, op.leer())
    if (!vivo) return
    boton.disabled = false
    boton.textContent = "Subir fotos"
    aviso(`Reconocimos ${numero(bien)} de ${cuantas(archivos.length, "foto", "fotos")}.`, { malo: !bien })
  }
  /** Prueba la foto entera y recortada, y en los cuatro sentidos, hasta reconocer la carta. */
  async function leerFoto(bmp) {
    let mejor = null
    for (const cuartos of [0, 1]) for (const entera of [false, true]) {
      const w = cuartos ? bmp.height : bmp.width, h = cuartos ? bmp.width : bmp.height, k = entera ? Math.max(w / 3, h / 4) : Math.min(w / 3, h / 4), alto = Math.min(1280, Math.round(k * 4)), e = alto / (k * 4)
      const c = Object.assign(document.createElement("canvas"), { width: Math.round((alto * 3) / 4), height: alto }).getContext("2d", { willReadFrequently: true })
      c.imageSmoothingQuality = "high"
      c.fillStyle = "#555"
      c.fillRect(0, 0, c.canvas.width, alto)
      c.translate(c.canvas.width / 2, alto / 2)
      c.rotate((cuartos * Math.PI) / 2)
      c.drawImage(bmp, (-bmp.width * e) / 2, (-bmp.height * e) / 2, bmp.width * e, bmp.height * e)
      chico.drawImage(c.canvas, 0, 0, chico.canvas.width, chico.canvas.height)
      const img = chico.getImageData(0, 0, chico.canvas.width, chico.canvas.height), r = await hilos.ojo.pedir("cuadro", { imagen: { w: img.width, data: img.data }, foto: true }, [img.data.buffer])
      if (r && r.segura && (!mejor || r.parecido > mejor.r.parecido)) mejor = { r, foto: { w: c.canvas.width, h: alto, data: c.getImageData(0, 0, c.canvas.width, alto).data } }
      if (mejor && mejor.r.parecido > 0.9) return mejor
    }
    return mejor
  }

  /* -------------------------------------------------------- botones */

  const pintarSonido = () => $("[data-sonido]", el).setAttribute("aria-pressed", String(sonido))
  pintarSonido()
  const archivo = $("input[type=file]", el)
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button")
    if (!b) return
    if (b.matches("[data-encender]")) encender()
    else if (b.matches("[data-apagar]")) apagar()
    else if (b.matches("[data-otra]")) otraCopia()
    else if (b.matches("[data-deshace]")) deshacer()
    else if (b.matches("[data-fotos]")) archivo.click()
    else if (b.matches("[data-sonido]")) {
      sonido = !sonido
      recordado("st-sonido", sonido ? "si" : "no")
      pintarSonido()
      if (sonido) sonar(SI)
    } else if (b.matches("[data-luz]")) {
      const si = b.getAttribute("aria-pressed") !== "true"
      flujo.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: si }] }).then(() => b.setAttribute("aria-pressed", String(si)), () => aviso("Este teléfono no deja prender la linterna desde la página.", { malo: true }))
    } else if (b.matches("[data-cambia]")) {
      const { fila, carta } = anotada
      elegirVersion({ carta: { n: fila.c.n, o: fila.c.o }, titulo: fila.c.n }, async (v) => {
        if (v.id === fila.id) return
        try {
          const nueva = await agregar("escaneo", { id: v.id, f: fila.f, cd: fila.cd, lg: fila.lg, q: 1 })
          quitarCopias(fila.u)
          mostrar(nueva, carta)
        } catch (er) {
          aviso(er.message, { malo: true })
        }
      })
    } else if (b.matches("[data-buscar]")) {
      const o = op.leer()
      elegirVersion({ inicial: "", titulo: "Buscar la carta" }, async (v) => {
        try {
          mostrar(await agregar("escaneo", { ...o, ...v, q: 1 }), -1)
          sinLeer = 0
          ver("[data-buscar]", false)
        } catch (er) {
          aviso(er.message, { malo: true })
        }
      })
    }
  })
  archivo.onchange = () => {
    if (archivo.files.length) leerFotos([...archivo.files])
    archivo.value = ""
  }
  camaras.onchange = () => {
    recordado("st-camara", camaras.value)
    encender(camaras.value)
  }
  // con la cámara en un soporte, la barra espaciadora suma otra copia sin soltar las cartas
  const tecla = (e) => {
    if (e.code !== "Space" || !flujo || e.repeat || e.target.closest("input, select, textarea, button, dialog, a")) return
    e.preventDefault()
    otraCopia()
  }
  addEventListener("keydown", tecla)
  return {
    cerrar() {
      vivo = false
      apagar()
      removeEventListener("keydown", tecla)
    },
  }
}
