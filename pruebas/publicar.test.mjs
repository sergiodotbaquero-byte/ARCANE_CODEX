// Lo que sale de este equipo: qué archivos se publican, el catálogo que se arma desde la base y el servidor
// local. Todo en carpetas temporales: no toca data/ ni datos/.
import { after, describe, test } from "node:test"
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { esPublico, listarPublicos } from "../scripts/publico.mjs"

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..")

describe("qué se publica", () => {
  test("la página, el panel y los datos del catálogo", () => {
    for (const f of ["index.html", "sw.js", "manifest.webmanifest", "staff/index.html", "assets/js/app.js", "assets/js/staff/panel.js", "data/inventario.js", "data/textos.js", "data/precios.js", "data/huellas/001.bin", "data/huellas/modelo.bin", "data/huellas/indice.json"]) assert.ok(esPublico(f), f)
  })
  test("nada privado: CSV, bases de datos, caché, servidor ni claves", () => {
    for (const f of [
      "inventario/caja.csv", "data/caja.csv", "data/cache/cartas.json", "data/servidor/oraculos.json", "data/huellas/notas.txt", "data/huellas/../../.env", "datos/tienda.db", "datos/demo.db", "trastienda/api.mjs", "netlify/functions/api.mjs",
      "scripts/servidor.mjs", "pruebas/api.test.mjs", ".env", ".env.local", ".git/config", "assets/.oculto", "assets/../datos/tienda.db", "staff/otro.html", "package.json", "README.md", "data\\cache\\x.json",
    ]) assert.equal(esPublico(f), false, f)
    const lista = listarPublicos(RAIZ)
    assert.ok(lista.includes("assets/js/app.js") && lista.includes("data/huellas/001.bin"))
    assert.deepEqual(lista.filter((f) => /\.(csv|tsv|xlsx?|db|env|py|mjs|md)$|^(datos|trastienda|netlify|scripts|pruebas|inventario)\//i.test(f)), [])
  })
  test("el catálogo no trae precios de compra", () => {
    for (const f of ["data/inventario.js", "data/textos.js", "data/precios.js", "data/servidor/oraculos.json"]) assert.doesNotMatch(readFileSync(join(RAIZ, f), "utf8"), /purchase|"compra/i)
  })
})

describe("npm run catalogo", () => {
  const copia = mkdtempSync(join(tmpdir(), "codex-prueba-"))
  after(() => rmSync(copia, { recursive: true, force: true }))

  test("pasa la base a la página y avisa si un archivo ya está adentro", async () => {
    for (const d of ["trastienda", "assets/js"]) cpSync(join(RAIZ, d), join(copia, d), { recursive: true })
    for (const d of ["scripts", "data/servidor", "datos"]) mkdirSync(join(copia, d), { recursive: true })
    for (const f of ["scripts/catalogo.mjs", "data/inventario.js", "data/textos.js", "data/precios.js", "data/servidor/oraculos.json"]) copyFileSync(join(RAIZ, f), join(copia, f))
    // estos módulos son los de la copia: miran el catálogo de la copia
    const de = (f) => import(pathToFileURL(join(copia, f)).href)
    const { abrirBD } = await de("trastienda/bd.mjs"), { prepararTablas } = await de("trastienda/esquema.mjs"), { cargarPublicado, leerPublicado } = await de("trastienda/catalogo.mjs"), { lotes } = await de("trastienda/inventario.mjs")
    const nueva = async (archivo) => {
      const bd = await abrirBD({ archivo })
      await prepararTablas(bd)
      await cargarPublicado(bd)
      return bd
    }
    const preguntar = async (bd, huella) => (await lotes({ bd, url: new URL("http://x/api/staff/lotes?huella=" + huella) })).lotes
    const total = () => [...leerPublicado().productos.values()].reduce((n, p) => n + p.q, 0)

    const cartas = new Map([...leerPublicado().cartas].map(([id, c]) => [id, { ...c }]))
    assert.ok([...cartas.values()].filter((c) => c.x && c.xe && c.o).length > 1000, "la foto junta las cartas con sus textos")
    const archivo = join(copia, "datos", "tienda.db"), bd = await nueva(archivo), antes = total(), [una, otra] = [...leerPublicado().productos.values()].filter((p) => p.q === 1), H = "ab12".repeat(16), D = "cd34".repeat(16)
    await bd.escribir([
      { sql: "UPDATE productos SET cantidad = 6 WHERE clave = ?", args: [una.clave] },
      { sql: "UPDATE productos SET cantidad = 0 WHERE clave = ?", args: [otra.clave] },
      { sql: "INSERT INTO lotes (id, origen, nombre, huella, filas, copias, fecha, deshecho) VALUES ('a', 'archivo', 'caja', ?, 1, 5, '2026-12-01T00:00:00Z', ''), ('b', 'archivo', 'otra', ?, 1, 5, '2026-12-01T00:00:00Z', 'x')", args: [H, D] },
    ])
    bd.cerrar()
    const { BD_ARCHIVO, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, ...env } = process.env
    const r = spawnSync(process.execPath, [join(copia, "scripts", "catalogo.mjs")], { env, encoding: "utf8" })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(total(), antes + 5 - 1)
    assert.equal(leerPublicado().productos.get(una.clave).q, 6)
    assert.ok(!leerPublicado().productos.has(otra.clave), "lo agotado no viaja")
    assert.equal(readFileSync(join(copia, "data", "inventario.js"), "utf8").includes(H), false, "la huella completa no se publica")
    for (const [id, c] of leerPublicado().cartas) assert.deepEqual({ ...c }, cartas.get(id), "ninguna carta pierde nada al partir el catálogo")

    // la página lee los mismos datos, y lo pesado va en el archivo que baja después
    const w = {}, texto = (f) => readFileSync(join(copia, "data", f), "utf8")
    new Function("window", texto("inventario.js") + texto("textos.js"))(w)
    const i = w.AC_DATA.cartas.findIndex((c) => c.id === una.id)
    assert.deepEqual([w.AC_DATA.textos, w.AC_DATA.cartas[i].x, w.AC_DATA.cartas[i].o], [true, undefined, undefined])
    assert.deepEqual([w.AC_TEXTOS.inventario, w.AC_TEXTOS.x[i]], [w.AC_DATA.generado, cartas.get(una.id).x || ""])

    // una base nueva, como la de la página recién conectada
    const b2 = await nueva(":memory:")
    const [ya] = await preguntar(b2, H)
    assert.deepEqual([ya.copias, ya.fecha, ya.nombre], [5, "2026-12-01T00:00:00Z", "Catálogo publicado"])
    assert.deepEqual(await preguntar(b2, D), [], "una carga deshecha se puede volver a subir")
    b2.cerrar()

    // mezclar archivos de dos catálogos pondría a una carta el texto de otra: ni el servidor ni el build lo aceptan
    writeFileSync(join(copia, "data", "textos.js"), texto("textos.js").replace(w.AC_DATA.generado, "2020-01-01T00:00:00Z"))
    assert.throws(() => leerPublicado(), /catálogos distintos/)
    for (const f of ["index.html", "scripts/build.mjs", "scripts/publico.mjs"]) copyFileSync(join(RAIZ, f), join(copia, f))
    const b = spawnSync(process.execPath, [join(copia, "scripts", "build.mjs")], { env, encoding: "utf8" })
    assert.equal(b.status, 1)
    assert.match(b.stderr, /data\/textos\.js no es del mismo catálogo/)
  })
})

describe("el servidor local", () => {
  const abrir = (args, env = {}) => new Promise((listo, mal) => {
    const puerto = 20000 + Math.floor(Math.random() * 20000), p = spawn(process.execPath, [join(RAIZ, "scripts", "servidor.mjs"), ...args, "--puerto", String(puerto)], { env: { ...process.env, BD_ARCHIVO: ":memory:", CODIGO_INSTALACION: "", ...env } })
    let salida = ""
    const leer = (d) => {
      salida += d
      if (/Ctrl\+C/.test(salida)) listo({ url: "http://localhost:" + puerto, log: () => salida, cerrar: () => p.kill() })
    }
    p.stdout.on("data", leer)
    p.stderr.on("data", leer)
    p.on("exit", (c) => mal(new Error("se cerró con " + c + ": " + salida)))
  })
  const instalar = (url, codigo, cab = {}) => fetch(url + "/api/staff/instalar", { method: "POST", headers: { "Content-Type": "application/json", ...cab }, body: JSON.stringify({ nombre: "Ana", correo: "ana@codex.test", clave: "caballo-grapa-bateria", codigo }) })

  test("en este equipo no pide código; desde otro sí, y sale en su ventana", async () => {
    const s = await abrir([])
    try {
      assert.equal((await (await fetch(s.url + "/api/staff/inicio")).json()).pideCodigo, false)
      assert.doesNotMatch(s.log(), /Código de instalación/)
      const lejos = { "X-Forwarded-For": "10.0.0.9" }
      const r = await (await fetch(s.url + "/api/staff/inicio", { headers: lejos })).json()
      assert.deepEqual([r.pideCodigo, r.hayCodigo], [true, true])
      for (let i = 0; i < 40 && !/Código de instalación/.test(s.log()); i++) await new Promise((x) => setTimeout(x, 25))
      const codigo = /^ {2}([0-9a-f]{18})$/m.exec(s.log())[1]
      assert.equal((await instalar(s.url, "", lejos)).status, 403)
      assert.equal((await instalar(s.url, codigo, lejos)).status, 200)
    } finally {
      s.cerrar()
    }
  })
  test("no entrega nada privado", async () => {
    const s = await abrir([])
    try {
      for (const f of ["/datos/tienda.db", "/data/cache/", "/trastienda/api.mjs", "/package.json", "/.env", "/..%2f..%2f", "/assets/..%2fdatos%2ftienda.db", "/.claude/launch.json", "/inventario/"]) assert.equal((await fetch(s.url + f)).status, 404, f)
      for (const f of ["/", "/staff/", "/data/inventario.js", "/data/huellas/modelo.bin"]) assert.equal((await fetch(s.url + f)).status, 200, f)
    } finally {
      s.cerrar()
    }
  })
})
