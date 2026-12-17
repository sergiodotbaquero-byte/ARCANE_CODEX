// Un Turso de mentira, solo para las pruebas: habla el protocolo que documentan en
// https://docs.turso.tech/sdk/http/reference (POST /v2/pipeline con baton) sobre un SQLite en memoria.
// Como el de verdad, ejecuta todo lo que recibe aunque una sentencia falle: quien lo use debe revisar
// cada resultado antes de confirmar.
import http from "node:http"
import { randomUUID } from "node:crypto"
import { DatabaseSync } from "node:sqlite"

export async function tursoFalso({ token = "llave-de-prueba" } = {}) {
  const bd = new DatabaseSync(":memory:")
  const registro = { peticiones: 0, sinCerrar: new Set(), caidas: 0 }
  let dueno = null // una sola transacción de escritura a la vez
  const deJson = (v) => (v.type === "null" ? null : v.type === "integer" ? Number(v.value) : v.value)
  const aJson = (v) => (v === null ? { type: "null" } : typeof v === "string" ? { type: "text", value: v } : Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v })
  function ejecutar({ sql, args = [] }, hilo) {
    if (dueno && dueno !== hilo && /^\s*(begin|insert|update|delete|create)/i.test(sql)) throw new Error("SQLITE_BUSY: database is locked")
    if (/^\s*begin/i.test(sql)) dueno = hilo
    const p = bd.prepare(sql)
    const cols = p.columns().map((c) => ({ name: c.name, decltype: c.type }))
    let filas = [], cambios = 0
    if (cols.length) filas = p.all(...args.map(deJson)).map((f) => Object.values(f).map(aJson))
    else cambios = Number(p.run(...args.map(deJson)).changes)
    if (/^\s*(commit|rollback)/i.test(sql)) dueno = null
    return { cols, rows: filas, affected_row_count: cambios, last_insert_rowid: null }
  }
  const servidor = http.createServer(async (pedido, respuesta) => {
    const decir = (n, j) => {
      respuesta.writeHead(n, { "Content-Type": "application/json" })
      respuesta.end(JSON.stringify(j))
    }
    registro.peticiones++
    if (pedido.headers.authorization !== "Bearer " + token) return decir(401, { error: "sin permiso" })
    if (pedido.method !== "POST" || pedido.url !== "/v2/pipeline") return decir(404, {})
    if (registro.caidas > 0) {
      registro.caidas--
      return decir(502, { error: "caída de prueba" })
    }
    let t = ""
    for await (const x of pedido) t += x
    const { baton, requests } = JSON.parse(t)
    const hilo = baton ? baton.split(".")[0] : randomUUID()
    if (baton && !registro.sinCerrar.has(hilo)) return decir(400, { error: "el hilo ya no existe" })
    registro.sinCerrar.add(hilo)
    const results = requests.map((r) => {
      if (r.type === "close") {
        if (dueno === hilo) {
          bd.exec("ROLLBACK")
          dueno = null
        }
        registro.sinCerrar.delete(hilo)
        return { type: "ok", response: { type: "close" } }
      }
      try {
        return { type: "ok", response: { type: "execute", result: ejecutar(r.stmt, hilo) } }
      } catch (e) {
        return { type: "error", error: { message: e.message, code: "SQLITE_ERROR" } }
      }
    })
    decir(200, { baton: registro.sinCerrar.has(hilo) ? hilo + "." + randomUUID() : null, base_url: null, results })
  })
  await new Promise((r) => servidor.listen(0, "127.0.0.1", r))
  return { url: `http://127.0.0.1:${servidor.address().port}`, token, registro, cerrar: () => new Promise((r) => (servidor.closeAllConnections(), servidor.close(() => (bd.close(), r())))) }
}
