// Codex Hobby Center — lee archivos y listas de cartas: los CSV de ManaBox, Moxfield, Archidekt, Deckbox,
// Dragon Shield, TCGplayer o hechos a mano en Excel, y las listas de texto («3 Sol Ring (CMR) 472 *F*»).
//
// Solo toma las columnas de COLUMNAS. Todo lo demás se descarta aquí mismo, antes de enviar nada: los
// precios de compra que traen esos archivos nunca salen de este equipo.

export const MAX_FILAS = 5000
export const MAX_PESO = 5 * 1024 * 1024

/* -------------------------------------------------------------- textos */

/** «Collector's Number» → «collectorsnumber» */
const llano = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")

/** Los bytes de un archivo como texto, venga en UTF-8, en el «Unicode» de Excel o en Windows. */
export function leerTexto(bytes) {
  const b = new Uint8Array(bytes)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b)
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b)
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b)
  } catch {
    return new TextDecoder("windows-1252").decode(b)
  }
}

/** La huella de un archivo, para avisar si ya se subió antes. Sin https el navegador no la calcula: queda vacía. */
export async function huellaDe(bytes) {
  if (!globalThis.crypto?.subtle) return ""
  const h = await crypto.subtle.digest("SHA-256", bytes)
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("")
}

/* ----------------------------------------------------------------- CSV */

/** Separa un CSV en filas y celdas. Cada fila recuerda en qué línea del archivo empezaba. */
export function partirCSV(texto, sep) {
  const filas = []
  let fila = [], celda = "", comillas = false, linea = 1, empieza = 1
  const cerrar = () => {
    fila.push(celda)
    if (fila.some((c) => c.trim())) filas.push({ linea: empieza, celdas: fila })
    fila = []
    celda = ""
  }
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (c === "\n") linea++
    if (comillas) {
      if (c !== '"') celda += c
      else if (texto[i + 1] === '"') celda += texto[++i]
      else comillas = false
    } else if (c === '"' && !celda.trim()) {
      comillas = true
      celda = ""
    } else if (c === sep) {
      fila.push(celda)
      celda = ""
    } else if (c === "\n") {
      cerrar()
      empieza = linea
    } else if (c !== "\r") celda += c
  }
  if (celda || fila.length) cerrar()
  return filas
}

function separadorDe(cabeza) {
  const fuera = cabeza.replace(/"[^"]*"/g, "")
  return [",", ";", "\t", "|"].map((s) => [s, fuera.split(s).length]).sort((a, b) => b[1] - a[1])[0]
}

const COLUMNAS = {
  id: ["scryfallid", "idscryfall", "scryfalluuid", "iddescryfall"],
  n: ["simplename", "englishname", "nombreeningles", "name", "cardname", "card", "nombre", "carta", "nombredelacarta"],
  s: ["setcode", "editioncode", "setid", "expansioncode", "codigodeedicion", "codigoedicion", "codigo", "set", "edition", "expansion", "edicion"],
  sn: ["setname", "editionname", "nombredelaedicion", "nombredeedicion"],
  cn: ["collectornumber", "collectorsnumber", "cardnumber", "number", "numerodecoleccionista", "numerodecoleccion", "numero", "cn"],
  f: ["foil", "finish", "printing", "finishes", "acabado"],
  q: ["quantity", "count", "qty", "cantidad", "copias", "copies", "amount"],
  cd: ["condition", "estado", "condicion"],
  lg: ["language", "lang", "idioma"],
  ad: ["added", "dateadded", "agregada", "agregado", "fecha", "fechadeagregada"],
  proxy: ["proxy"], firmada: ["signed", "firmada"], alterada: ["altered", "alteredart", "alter", "alterada"], error: ["misprint"],
  lista: ["containername", "bindername", "foldername", "listname"],
}

/** Reconoce las columnas por su nombre. Devuelve { id: 3, n: 0, … } con su posición. */
function columnasDe(celdas) {
  const van = celdas.map(llano), r = {}
  for (const [campo, nombres] of Object.entries(COLUMNAS)) {
    const k = nombres.map((n) => van.indexOf(n)).find((i) => i >= 0)
    if (k !== undefined) r[campo] = k
  }
  // «Set» con el nombre completo y aparte «Set Code» es lo normal; si solo hay uno, se mira al leer cada fila
  return r
}
const sirve = (c) => c.id !== undefined || c.n !== undefined || (c.cn !== undefined && (c.s !== undefined || c.sn !== undefined))

/* ------------------------------------------------------------- valores */

const ACABADO = { "": "n", normal: "n", nonfoil: "n", false: "n", no: "n", "0": "n", regular: "n", foil: "f", true: "f", yes: "f", si: "f", "1": "f", holofoil: "f", holo: "f", etched: "e", foiletched: "e", etchedfoil: "e", grabada: "e", foilgrabado: "e", foilgrabada: "e" }
export function acabado(v) {
  const t = llano(v)
  return ACABADO[t] || (/etched|grabad/.test(t) ? "e" : /nonfoil|nofoil|sinfoil/.test(t) ? "n" : /foil|holo/.test(t) ? "f" : null)
}

// ManaBox y Cardmarket usan la escala europea, donde «light played» está más gastada que el «lightly played» de EE. UU.
const ESTADO = {
  NM: ["", "nm", "m", "mt", "mint", "nearmint", "nearmintmint", "nmmint", "nmm", "casinueva", "nueva", "unopened"],
  LP: ["lp", "ex", "sp", "excellent", "lightlyplayed", "slightlyplayed", "goodlightlyplayed", "pocojugada"],
  MP: ["mp", "gd", "good", "moderatelyplayed", "lightplayed", "jugada"],
  HP: ["hp", "pl", "played", "heavilyplayed", "muyjugada"],
  DMG: ["dmg", "d", "po", "poor", "damaged", "danada"],
}
export function estadoCarta(v) {
  const t = llano(v).replace(/(?:nonfoil|foil|etched|1stedition|unlimited)$/, "")
  return Object.keys(ESTADO).find((k) => ESTADO[k].includes(t)) || null
}

const IDIOMA = {
  en: ["", "en", "eng", "english", "ingles"], es: ["es", "sp", "spa", "spanish", "espanol", "castellano"], fr: ["fr", "fra", "french", "frances"], de: ["de", "ger", "deu", "german", "aleman"],
  it: ["it", "ita", "italian", "italiano"], pt: ["pt", "por", "ptbr", "portuguese", "portugues", "portuguesebrazil"], ja: ["ja", "jp", "jpn", "japanese", "japones"], ko: ["ko", "kr", "kor", "korean", "coreano"],
  ru: ["ru", "rus", "russian", "ruso"], zhs: ["zhs", "cs", "zhcn", "zh", "cn", "simplifiedchinese", "chinesesimplified", "chinese", "chinosimplificado", "schinese"],
  zht: ["zht", "ct", "zhtw", "traditionalchinese", "chinesetraditional", "chinotradicional", "tchinese"], ph: ["ph", "phyrexian", "pirexiano"],
}
export function idioma(v) {
  const t = llano(v)
  return Object.keys(IDIOMA).find((k) => IDIOMA[k].includes(t)) || null
}

const esSi = (v) => /^(?:true|yes|si|1|x|foil|proxy|signed|altered)$/.test(llano(v))
const esId = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v)
const pareceCodigo = (v) => /^[a-z0-9]{2,6}$/i.test(v)
/** «4», «4x», «4.0» → 4 */
function cantidad(v) {
  const t = String(v ?? "").trim()
  if (!t) return 1
  const m = /^x?(\d{1,6})(?:[.,]0+)?x?$/i.exec(t)
  return m ? +m[1] : null
}
const dia = (v) => (/^(20\d\d-[01]\d-[0-3]\d)(?:$|[T ])/.exec(String(v ?? "").trim()) || [])[1]

/* ------------------------------------------------------------ una tabla */

const FORMATOS = [["ManaBox", "manaboxid"], ["TCGplayer", "productid"], ["Dragon Shield", "pricebought"], ["Moxfield", "tradelistcount"], ["Archidekt", "multiverseid"]]

function leerTabla(filas, columnas, codigoDe) {
  const r = [], malas = []
  for (const { linea, celdas } of filas) {
    const de = (k) => (columnas[k] === undefined ? "" : String(celdas[columnas[k]] ?? "").trim()), avisos = []
    const texto = [de("n"), de("s") || de("sn"), de("cn")].filter(Boolean).join(" · ") || "(fila vacía)"
    const mal = (motivo) => malas.push({ linea, texto, motivo })
    const q = cantidad(de("q")), id = de("id").toLowerCase(), cn = de("cn").replace(/^#/, "")
    if (q === 0) continue // 0 copias: no hay nada que subir
    if (q === null) {
      mal(`La cantidad «${de("q")}» no es un número.`)
      continue
    }
    if (q > 999) {
      mal("Son más de 999 copias en una sola fila.")
      continue
    }
    if (esSi(de("proxy"))) {
      mal("Es un proxy, no una carta original.")
      continue
    }
    const crudo = de("s") || de("sn"), s = de("s") && pareceCodigo(de("s")) && !codigoDe(de("s")) ? de("s").toLowerCase() : codigoDe(de("s")) || codigoDe(de("sn")) || ""
    // TCGplayer a veces dice el acabado dentro del estado: «Near Mint Foil»
    const f = acabado(de("f") || (/(?<!non-?\s?)foil/i.test(de("cd")) ? "foil" : "")), cd = estadoCarta(de("cd")), lg = idioma(de("lg"))
    if (!esId(id) && !(s && cn) && !de("n")) {
      mal(crudo && cn ? `No conocemos la edición «${crudo}».` : "Falta el nombre, o la edición y el número.")
      continue
    }
    if (f === null) avisos.push(`No entendimos el acabado «${de("f")}»: quedó normal.`)
    if (cd === null) avisos.push(`No entendimos el estado «${de("cd")}»: quedó casi nueva.`)
    if (lg === null) avisos.push(`No entendimos el idioma «${de("lg")}»: quedó en inglés.`)
    if (esSi(de("firmada"))) avisos.push("El archivo dice que está firmada: revisa el precio.")
    if (esSi(de("alterada"))) avisos.push("El archivo dice que está alterada: revisa el precio.")
    if (esSi(de("error"))) avisos.push("El archivo dice que tiene un error de impresión: revisa el precio.")
    r.push({ linea, texto, ...(esId(id) ? { id } : {}), ...(s ? { s } : {}), ...(cn ? { cn } : {}), n: de("n").replace(/\s+\((?:Borderless|Extended Art|Showcase|Retro Frame|Foil Etched|\d+)\)/gi, ""), q, f: f || "n", cd: cd || "NM", lg: lg || "en", ad: dia(de("ad")), avisos })
  }
  return { filas: r, malas }
}

/* -------------------------------------------------- una línea de texto */

const CABEZAS = /^(?:deck|mazo|sideboard|banquillo|commander|comandante|companion|maybeboard|about|main(?:deck)?|creatures?|lands?|instants?|sorceries|enchantments?|artifacts?|planeswalkers?|tokens?|name .*)\s*(?:\(\d+\))?:?$/i

/**
 * Lee una línea suelta. Entiende códigos («FDN 212 x3 foil», «2 tmt-156») y nombres con o sin edición
 * («4 Lightning Bolt», «1 Sol Ring (CMR) 472 *F*»). Devuelve null si está vacía.
 */
export function leerLinea(linea, codigoDe = () => "") {
  let t = String(linea).replace(/\s+/g, " ").trim()
  if (!t || /^(?:\/\/|#|--)/.test(t) || CABEZAS.test(t)) return null
  const r = { q: 1, f: "n", cd: "NM", lg: "en", avisos: [] }
  // lo que va al final: *F*, foil, x3, nm, es…
  for (let sigue = true; sigue; ) {
    sigue = false
    const m = /[\s,]+(\*[fe]\*|\(?(?:foil|etched|grabad[ao]|f)\)?|x ?\d{1,3}|\d{1,3} ?x|nm|lp|mp|hp|dmg|en|es|fr|de|it|pt|ja|jp|ko|ru|zhs|zht)$/i.exec(t)
    if (!m) break
    const v = m[1].replace(/[()*]/g, "").toLowerCase(), resto = t.slice(0, m.index)
    if (/^\d*x?$/i.test(resto)) break // «1 Foil»: así se llama una carta
    if (/^x ?\d|\d ?x$/.test(v)) r.q = +v.replace(/\D/g, "")
    else if (/^(?:foil|f)$/.test(v)) {
      // una «f» suelta solo cuenta después de un número
      if (v === "f" && !m[1].includes("*") && !/\d$/.test(resto)) break
      r.f = "f"
    } else if (/^(?:etched|grabad[ao]|e)$/.test(v)) r.f = "e"
    else if (/^(?:nm|lp|mp|hp|dmg)$/.test(v)) r.cd = v.toUpperCase()
    else {
      // «Path to Exile» no está en alemán: el idioma solo se lee después de un número o de otra marca
      if (!/(?:\d[a-z★†]?|[\])*]| (?:f|foil|etched|nm|lp|mp|hp|dmg))$/i.test(resto)) break
      r.lg = idioma(v)
    }
    t = resto
    sigue = true
  }
  let m = /^x?(\d{1,4}) ?x? +(?=\S)/i.exec(t)
  const codigo = (u) => /^\[?([a-z0-9]{2,6})\]?[ #:/-]+#?((?:[a-z0-9]{2,5}-)?[a-z]{0,3}\d{1,5}[a-z★†]?)$/i.exec(u)
  const conocido = (c) => c && (codigoDe(c[1]) || (c[1] === c[1].toUpperCase() && /[A-Z]/.test(c[1]) ? c[1].toLowerCase() : ""))
  // «40K 12»: si todo junto ya es un código, ese número no era la cantidad
  let c = codigo(t)
  if (m && !(c && conocido(c) && !/^\d+$/.test(c[1]))) {
    r.q = +m[1]
    t = t.slice(m[0].length)
    c = codigo(t)
  }
  if (r.q < 1 || r.q > 999) return { mal: "Deben ser entre 1 y 999 copias." }
  const s = conocido(c)
  if (s) return { ...r, s, cn: c[2], n: "" }
  m = /^(.+?) +[([]([a-z0-9]{2,6})[)\]](?: +#?([\w★†-]{1,8}))?$/i.exec(t)
  if (m && (codigoDe(m[2]) || m[2] === m[2].toUpperCase())) return { ...r, n: m[1], s: codigoDe(m[2]) || m[2].toLowerCase(), ...(m[3] && /\d/.test(m[3]) ? { cn: m[3] } : {}) }
  if (!/[a-zÀ-ɏ]/i.test(t)) return { mal: "No parece el nombre ni el código de una carta." }
  return { ...r, n: t }
}

/* ------------------------------------------------------------- la puerta */

/**
 * Lee un archivo o una lista pegada.
 *   ediciones: { codigo: { n: nombre } }, para reconocer las que vienen por su nombre completo.
 * Devuelve { formato, nombre, filas: [{ linea, texto, id?, s?, cn?, n, q, f, cd, lg, ad?, avisos }], malas: [{ linea, texto, motivo }], error? }
 * nombre: el de la carpeta o lista de la aplicación, si todo el archivo es de una sola.
 */
export function interpretar(texto, { ediciones = {} } = {}) {
  const porNombre = new Map(Object.entries(ediciones).map(([k, e]) => [llano(e.n), k]))
  const codigoDe = (v) => {
    const t = String(v || "").trim().toLowerCase()
    return ediciones[t] ? t : porNombre.get(llano(t)) || ""
  }
  texto = texto.replace(/^﻿/, "").replace(/\r\n?/g, "\n")
  let salto = 0
  const aviso = /^"?sep=(.)"?\n/i.exec(texto) // la primera línea de Dragon Shield y de algunos Excel
  if (aviso) {
    texto = texto.slice(aviso[0].length)
    salto = 1
  }
  const primera = texto.split("\n").find((l) => l.trim()) || ""
  if (!primera) return { formato: "", filas: [], malas: [], error: "Está vacío." }

  let [sep, n] = aviso ? [aviso[1], 2] : separadorDe(primera)
  if (n < 2) sep = "\0" // una sola columna: las comas son parte de los nombres
  const columnas = columnasDe(partirCSV(primera, sep)[0]?.celdas || [])
  let formato, r, nombre = ""
  if (sirve(columnas)) {
    const [cabeza, ...filas] = partirCSV(texto, sep), titulos = cabeza.celdas.map(llano)
    if (filas.length > MAX_FILAS) return { formato: "", filas: [], malas: [], error: `Tiene ${filas.length.toLocaleString("es-CO")} filas. Divídelo en partes de ${MAX_FILAS.toLocaleString("es-CO")}.` }
    formato = (FORMATOS.find(([, c]) => titulos.includes(c)) || ["Tabla"])[0]
    r = leerTabla(filas.map((f) => ({ ...f, linea: f.linea + salto })), columnas, codigoDe)
    const listas = columnas.lista === undefined ? [] : [...new Set(filas.map((f) => (f.celdas[columnas.lista] || "").trim()))]
    if (listas.length === 1) nombre = listas[0].slice(0, 80)
  } else if (n >= 4 || /\.(?:png|jpe?g|pdf|xlsx?)$/i.test(primera) || /^(?:PK|%PDF|\x89PNG)/.test(primera)) {
    const excel = /^PK/.test(primera)
    return { formato: "", filas: [], malas: [], error: excel ? "Es un libro de Excel. Ábrelo y guárdalo como CSV." : "No encontramos las columnas de las cartas. Debe tener el nombre, o la edición y el número." }
  } else {
    formato = "Lista de texto"
    r = { filas: [], malas: [] }
    texto.split("\n").forEach((l, i) => {
      const x = leerLinea(l, codigoDe)
      if (!x) return
      x.mal ? r.malas.push({ linea: i + 1 + salto, texto: l.trim().slice(0, 80), motivo: x.mal }) : r.filas.push({ linea: i + 1 + salto, texto: l.trim().slice(0, 80), ...x })
    })
    if (r.filas.length > MAX_FILAS) return { formato, filas: [], malas: [], error: `Son más de ${MAX_FILAS.toLocaleString("es-CO")} líneas. Divide la lista.` }
  }
  if (!r.filas.length && !r.malas.length) return { formato, nombre, ...r, error: "No tiene ninguna carta." }
  return { formato, nombre, ...r }
}

/** El archivo de ejemplo que se puede bajar desde el panel. */
export const PLANTILLA = ["Nombre,Edición,Número,Cantidad,Acabado,Estado,Idioma", "Sol Ring,CMR,472,1,normal,NM,en", "Llanowar Elves,FDN,227,4,foil,LP,es", ""].join("\r\n")
