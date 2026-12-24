// Lo que comparten las pruebas: una tienda nueva en memoria, personas con su propia sesión y un
// Scryfall de mentira. Nada sale a internet ni toca la base de verdad.
import { abrirBD } from "../trastienda/bd.mjs"
import { prepararTablas } from "../trastienda/esquema.mjs"
import { manejar } from "../trastienda/api.mjs"
import { leerPublicado } from "../trastienda/catalogo.mjs"

export const base = leerPublicado()
/** Productos publicados con al menos n copias, para comprar en las pruebas. */
export const conCopias = (n) => [...base.productos.values()].filter((p) => p.q >= n)

export async function tienda(op = {}) {
  const bd = op.bd || (await abrirBD({ archivo: ":memory:" }))
  await prepararTablas(bd)
  const contexto = { bd, ip: "10.0.0.1", entorno: {}, deConfianza: true, ...op.contexto }
  /** Una persona con su navegador: guarda sus galletas y puede tener otra dirección IP. */
  function persona(extra = {}) {
    let galletas = {}
    const pedir = async (metodo, ruta, cuerpo, cab = {}) => {
      const r = await manejar(
        new Request("https://codex.test/api/" + ruta, {
          method: metodo,
          headers: {
            "Sec-Fetch-Site": "same-origin", Origin: "https://codex.test", "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140",
            ...(metodo === "GET" ? {} : { "Content-Type": "application/json" }),
            ...(Object.keys(galletas).length ? { Cookie: Object.entries(galletas).map(([k, v]) => `${k}=${v}`).join("; ") } : {}), ...cab,
          },
          body: metodo === "GET" ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo || {}),
        }),
        { ...contexto, ...extra },
      )
      for (const g of r.headers.getSetCookie()) {
        const [, k, v] = /^([^=]+)=([^;]*)/.exec(g)
        if (/Max-Age=0\b/.test(g)) delete galletas[k]
        else galletas[k] = v
      }
      const texto = await r.text()
      let datos = texto
      try {
        datos = JSON.parse(texto)
      } catch {}
      return { estado: r.status, datos, cabeceras: r.headers, texto }
    }
    pedir.galletas = () => galletas
    pedir.conGalletas = (g) => (galletas = { ...g })
    return pedir
  }
  const CLAVE = "caballo-grapa-bateria"
  return {
    bd, contexto, persona, CLAVE,
    async admin() {
      const p = persona()
      const r = await p("POST", "staff/instalar", { nombre: "Ana Prueba", correo: "ana@codex.test", clave: CLAVE })
      if (r.estado !== 200) throw new Error("no se pudo instalar: " + r.texto)
      return p
    },
    async cliente(correo = "luis@codex.test", extra) {
      const p = persona(extra)
      const r = await p("POST", "cuenta/crear", { nombre: "Luis Prueba", correo, celular: "300 111 2233", clave: CLAVE, acepta: true })
      if (r.estado !== 200) throw new Error("no se pudo crear la cuenta: " + r.texto)
      return p
    },
    async copias(clave) {
      return ((await bd.una("SELECT cantidad FROM productos WHERE clave = ?", [clave])) || {}).cantidad
    },
  }
}

export const pedido = (lineas, extra = {}) => ({
  intento: crypto.randomUUID(), lineas, cliente: { nombre: "Marta Invitada", celular: "+57 310 555 0101" },
  entrega: { metodo: "envio", direccion: "Calle 1 # 2-3", ciudad: "Pereira" }, canal: "copiado", ...extra,
})

/** Cambia el fetch global para que Scryfall responda con estas cartas. Devuelve cómo dejarlo como estaba. */
export function scryfallFalso(cartas, { ediciones = {} } = {}) {
  const real = globalThis.fetch, pedidos = []
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url)
    if (!u.startsWith("https://api.scryfall.com")) return real(url, op)
    const ruta = u.slice("https://api.scryfall.com".length), cuerpo = op.body ? JSON.parse(op.body) : null
    pedidos.push({ ruta, cuerpo, cabeceras: op.headers })
    const json = (j, status = 200) => new Response(JSON.stringify(j), { status })
    if (ruta === "/cards/collection") {
      const data = [], not_found = []
      for (const i of cuerpo.identifiers) {
        const k = cartas.find((c) => (i.id ? c.id === i.id : i.set && i.collector_number ? c.set === i.set && c.collector_number === i.collector_number : c.name.toLowerCase() === i.name.toLowerCase() && (!i.set || c.set === i.set)) && (i.id || c.lang === "en"))
        if (k) data.push(k)
        else not_found.push(i)
      }
      return json({ object: "list", data, not_found })
    }
    if (ruta.startsWith("/cards/search?")) {
      const q = new URLSearchParams(ruta.split("?")[1]).get("q")
      const data = cartas.filter((c) => c.lang === "es" && q.includes(c.oracle_id))
      return data.length ? json({ object: "list", data, has_more: false }) : json({ object: "error", code: "not_found" }, 404)
    }
    if (ruta.startsWith("/sets/")) {
      const s = ediciones[ruta.slice(6)]
      return s ? json(s) : json({ object: "error" }, 404)
    }
    const m = /^\/cards\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(ruta)
    const k = m && cartas.find((c) => c.set === m[1] && c.collector_number === decodeURIComponent(m[2]) && c.lang === m[3])
    return k ? json(k) : json({ object: "error" }, 404)
  }
  return { pedidos, cartas, quitar: () => (globalThis.fetch = real) }
}
