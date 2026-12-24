// npm test — el servidor de la tienda: cuentas, permisos, pedidos, inventario y cargas. Todo corre dos
// veces: con la base en un archivo y con un Turso de mentira, para que publicado se porte igual que aquí.
import { test, describe, before, after } from "node:test"
import assert from "node:assert/strict"
import { abrirBD } from "../trastienda/bd.mjs"
import { manejar } from "../trastienda/api.mjs"
import { prepararTablas } from "../trastienda/esquema.mjs"
import { tramos } from "../trastienda/informes.mjs"
import { cargarPublicado } from "../trastienda/catalogo.mjs"
import { guardarClave, compararClave } from "../trastienda/cuentas.mjs"
import { tienda, pedido, base, conCopias, scryfallFalso } from "./ayuda.mjs"
import { tursoFalso } from "./turso_falso.mjs"

const falsos = []
const MOTORES = {
  archivo: () => abrirBD({ archivo: ":memory:" }),
  turso: async () => {
    const f = await tursoFalso()
    falsos.push(f)
    return abrirBD({ url: f.url, token: f.token })
  },
}
after(() => Promise.all(falsos.map((f) => f.cerrar())))

for (const [motor, abrir] of Object.entries(MOTORES)) {
  describe("con la base en " + motor, () => {
    describe("la base de datos", () => {
      test("una escritura se aplica completa o no se aplica", async () => {
        const bd = await abrir()
        await bd.escribir([{ sql: "CREATE TABLE t (a TEXT PRIMARY KEY, n INTEGER NOT NULL CHECK (n >= 0))" }])
        await bd.escribir([{ sql: "INSERT INTO t VALUES (?, ?), (?, ?)", args: ["x", 5, "y", 1] }])
        await assert.rejects(
          bd.escribir([
            { sql: "UPDATE t SET n = n - 2 WHERE a = 'x'" },
            { sql: "UPDATE t SET n = n - 2 WHERE a = 'y'" },
            { sql: "INSERT INTO t VALUES ('z', 9)" },
          ]),
          (e) => e.restriccion === true,
        )
        assert.deepEqual(await bd.todas("SELECT * FROM t ORDER BY a"), [{ a: "x", n: 5 }, { a: "y", n: 1 }])
        const [r] = await bd.escribir([{ sql: "UPDATE t SET n = 7 WHERE n > 0" }])
        assert.equal(r.cambios, 2)
        assert.deepEqual(await bd.varias([{ sql: "SELECT n FROM t WHERE a = ?", args: ["x"] }, { sql: "SELECT COUNT(*) AS c FROM t" }]), [[{ n: 7 }], [{ c: 2 }]])
        assert.equal(await bd.una("SELECT * FROM t WHERE a = 'nada'"), null)
      })
      test("guarda textos, decimales, vacíos y comillas sin dañarlos", async () => {
        const bd = await abrir()
        await bd.escribir([{ sql: "CREATE TABLE t (a, b, c, d)" }, { sql: "INSERT INTO t VALUES (?, ?, ?, ?)", args: ["L'Æther «ñ» \"x\" ; DROP TABLE t", 0.25, null, undefined] }])
        assert.deepEqual(await bd.una("SELECT * FROM t"), { a: "L'Æther «ñ» \"x\" ; DROP TABLE t", b: 0.25, c: null, d: null })
      })
      test("las tablas se pueden preparar dos veces", async () => {
        const bd = await abrir()
        await prepararTablas(bd)
        await prepararTablas(bd)
        assert.equal((await bd.una("SELECT valor FROM ajustes WHERE clave = 'esquema'")).valor, "1")
      })
    })

    describe("la primera cuenta", () => {
      test("sin instalar, la tienda sigue como siempre y nadie puede crear cuentas", async () => {
        const t = await tienda({ bd: await abrir() }), p = t.persona()
        assert.deepEqual((await p("GET", "catalogo")).datos, { activa: false, falta: "cuenta" })
        assert.equal((await p("POST", "cuenta/crear", { nombre: "Eva", correo: "eva@x.co", celular: "3001112233", clave: t.CLAVE, acepta: true })).estado, 503)
        assert.equal((await p("GET", "staff/inicio")).datos.instalada, false)
      })
      test("con cartas pero sin nadie de administración, tampoco recibe cuentas ni pedidos", async () => {
        const t = await tienda({ bd: await abrir() }), p = t.persona(), x = conCopias(1)[0]
        await cargarPublicado(t.bd)
        assert.deepEqual((await p("GET", "catalogo")).datos, { activa: false, falta: "cuenta" })
        assert.equal((await p("POST", "cuenta/crear", { nombre: "Eva", correo: "eva@x.co", celular: "3001112233", clave: t.CLAVE, acepta: true })).datos.error, "sin-instalar")
        assert.equal((await p("POST", "pedidos", pedido([{ k: x.clave, n: 1 }]))).datos.error, "sin-instalar")
        assert.equal(await t.copias(x.clave), x.q)
        await t.admin()
        assert.equal((await p("GET", "catalogo")).datos.activa, true)
        assert.equal((await p("POST", "pedidos", pedido([{ k: x.clave, n: 1 }]))).estado, 200)
      })
      test("publicada pide el código de instalación, y solo sirve una vez", async () => {
        const t = await tienda({ bd: await abrir(), contexto: { deConfianza: false, entorno: { CODIGO_INSTALACION: "cometa-libro-farol-99" } } }), p = t.persona()
        const datos = { nombre: "Ana", correo: "ana@codex.test", clave: t.CLAVE }
        assert.equal((await p("POST", "staff/instalar", datos)).datos.error, "codigo")
        assert.equal((await p("POST", "staff/instalar", { ...datos, codigo: "cometa-libro-farol-98" })).estado, 403)
        const r = await p("POST", "staff/instalar", { ...datos, codigo: " cometa-libro-farol-99 " })
        assert.equal(r.estado, 200, r.texto)
        assert.equal(r.datos.usuario.rol, "admin")
        assert.equal((await t.persona()("POST", "staff/instalar", { ...datos, correo: "otro@x.co", codigo: "cometa-libro-farol-99" })).estado, 409)
        assert.equal((await p("GET", "staff/inicio")).datos.usuario.nombre, "Ana")
      })
      test("sin la variable del código, no deja", async () => {
        const t = await tienda({ bd: await abrir(), contexto: { deConfianza: false, entorno: {} } })
        assert.equal((await t.persona()("POST", "staff/instalar", { nombre: "Ana", correo: "a@b.co", clave: t.CLAVE, codigo: "" })).datos.error, "sin-codigo")
      })
      test("al instalar, la base queda con todo lo publicado", async () => {
        const t = await tienda({ bd: await abrir() })
        await t.admin()
        const { n, copias } = await t.bd.una("SELECT COUNT(*) AS n, SUM(cantidad) AS copias FROM productos")
        assert.equal(n, base.productos.size)
        assert.equal(copias, [...base.productos.values()].reduce((s, p) => s + p.q, 0))
        const c = await t.persona()("GET", "catalogo")
        assert.equal(c.datos.activa, true)
        assert.deepEqual([c.datos.q, c.datos.p, c.datos.cartas, c.datos.productos], [{}, {}, [], []], "recién cargada no hay diferencias")
        assert.equal((await t.persona()("GET", "catalogo", null, { "If-None-Match": c.cabeceras.get("etag") })).estado, 304)
      })
    })

    describe("cuentas de clientes", () => {
      let t, admin
      before(async () => {
        t = await tienda({ bd: await abrir() })
        admin = await t.admin()
      })
      test("crear, entrar, salir", async () => {
        const p = await t.cliente("sofia@codex.test")
        assert.equal((await p("GET", "cuenta")).datos.usuario.rol, "cliente")
        assert.equal((await p("POST", "cuenta/salir")).estado, 200)
        assert.equal((await p("GET", "cuenta")).datos.usuario, null)
        assert.equal((await p("POST", "cuenta/entrar", { correo: "SOFIA@codex.test ", clave: t.CLAVE })).estado, 200)
        assert.equal((await p("GET", "cuenta")).datos.usuario.correo, "sofia@codex.test")
      })
      test("la galleta de sesión va protegida y en la base solo queda su huella", async () => {
        const p = t.persona()
        const r = await p("POST", "cuenta/crear", { nombre: "Gala", correo: "gala@codex.test", celular: "3001112233", clave: t.CLAVE, acepta: true })
        const g = r.cabeceras.getSetCookie()[0]
        assert.match(g, /^__Host-chc=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=5184000; Secure$/)
        const token = /=([\w-]+);/.exec(g)[1]
        const todo = JSON.stringify(await t.bd.todas("SELECT * FROM sesiones")) + JSON.stringify(await t.bd.todas("SELECT * FROM usuarios"))
        assert.ok(!todo.includes(token) && !todo.includes(t.CLAVE))
        assert.ok(!JSON.stringify(r.datos).includes("scrypt"))
      })
      test("rechaza datos malos diciendo cuál", async () => {
        const p = t.persona(), bien = { nombre: "Eva", correo: "eva@codex.test", celular: "3001112233", clave: t.CLAVE, acepta: true }
        for (const [cambio, campo] of [[{ nombre: " " }, "nombre"], [{ correo: "eva@" }, "correo"], [{ celular: "12" }, "celular"], [{ clave: "corta" }, "clave"], [{ clave: "12345678" }, "clave"], [{ clave: "password123" }, "clave"], [{ acepta: "si" }, "acepta"], [{ correo: "sofia@codex.test" }, "correo"]]) {
          const r = await p("POST", "cuenta/crear", { ...bien, ...cambio })
          assert.ok(r.estado >= 400 && r.estado < 500, JSON.stringify(cambio))
          assert.equal(r.datos.campo, campo, r.texto)
        }
        assert.equal((await p("GET", "cuenta")).datos.usuario, null)
      })
      test("no dice si el correo existe y frena a quien prueba claves", async () => {
        const p = t.persona({ ip: "10.9.9.9" })
        const a = await p("POST", "cuenta/entrar", { correo: "nadie@codex.test", clave: "lo-que-sea-1" }), b = await p("POST", "cuenta/entrar", { correo: "gala@codex.test", clave: "lo-que-sea-1" })
        assert.deepEqual([a.estado, a.datos], [b.estado, b.datos])
        for (let i = 0; i < 7; i++) await p("POST", "cuenta/entrar", { correo: "gala@codex.test", clave: "mala-" + i })
        assert.equal((await p("POST", "cuenta/entrar", { correo: "gala@codex.test", clave: t.CLAVE })).estado, 429, "ni con la buena mientras dure el freno")
        assert.equal((await t.persona({ ip: "10.8.8.8" })("POST", "cuenta/entrar", { correo: "gala@codex.test", clave: t.CLAVE })).estado, 200, "la dueña entra desde otro lado")
      })
      test("cambiar la clave cierra las demás sesiones", async () => {
        const a = await t.cliente("nico@codex.test"), b = t.persona()
        await b("POST", "cuenta/entrar", { correo: "nico@codex.test", clave: t.CLAVE })
        assert.equal((await a("POST", "cuenta/clave", { actual: "no-es", clave: "otra-clave-larga" })).datos.campo, "actual")
        assert.equal((await a("POST", "cuenta/clave", { actual: t.CLAVE, clave: "otra-clave-larga" })).estado, 200)
        assert.ok((await a("GET", "cuenta")).datos.usuario)
        assert.equal((await b("GET", "cuenta")).datos.usuario, null)
        assert.equal((await b("POST", "cuenta/entrar", { correo: "nico@codex.test", clave: "otra-clave-larga" })).estado, 200)
      })
      test("un enlace para la clave sirve una sola vez", async () => {
        const id = (await t.bd.una("SELECT id FROM usuarios WHERE correo = 'sofia@codex.test'")).id
        const viejo = (await admin("POST", `staff/usuarios/${id}/enlace`)).datos.enlace, { enlace } = (await admin("POST", `staff/usuarios/${id}/enlace`)).datos
        const p = t.persona()
        assert.equal((await p("POST", "cuenta/enlace/ver", { enlace: viejo })).estado, 410, "el anterior dejó de servir")
        assert.deepEqual((await p("POST", "cuenta/enlace/ver", { enlace })).datos, { nombre: "Luis Prueba", correo: "sofia@codex.test", staff: false, nueva: false })
        assert.equal((await p("POST", "cuenta/enlace", { enlace, clave: "girasol-ventana-9" })).datos.usuario.correo, "sofia@codex.test")
        assert.equal((await t.persona()("POST", "cuenta/enlace", { enlace, clave: "girasol-ventana-8" })).estado, 410)
        assert.equal((await t.persona()("POST", "cuenta/entrar", { correo: "sofia@codex.test", clave: "girasol-ventana-9" })).estado, 200)
      })
      test("guarda sus datos de entrega y puede borrar la cuenta", async () => {
        const p = await t.cliente("teo@codex.test")
        const r = await p("PATCH", "cuenta", { nombre: "  Teo‮  Ríos ", celular: "3109998877", metodo: "envio", direccion: "Cra 7 # 1-2", ciudad: "Pereira" })
        assert.equal(r.datos.usuario.nombre, "Teo Ríos")
        assert.deepEqual((await p("GET", "cuenta")).datos.usuario.entrega, { metodo: "envio", direccion: "Cra 7 # 1-2", ciudad: "Pereira" })
        assert.equal((await p("POST", "cuenta/borrar", { actual: "no-es-esta" })).estado, 400)
        assert.equal((await p("POST", "cuenta/borrar", { actual: t.CLAVE })).estado, 200)
        assert.equal(await t.bd.una("SELECT 1 AS si FROM usuarios WHERE correo = 'teo@codex.test'"), null)
        assert.equal((await p("GET", "cuenta")).datos.usuario, null)
      })
    })

    describe("permisos", () => {
      test("cada rol ve solo lo suyo, y otra página no puede usar la sesión", async () => {
        const t = await tienda({ bd: await abrir() }), admin = await t.admin(), cliente = await t.cliente(), nadie = t.persona()
        const invitar = async (rol, correo) => {
          const r = await admin("POST", "staff/usuarios", { nombre: "Staff " + rol, correo, rol })
          assert.equal(r.estado, 200, r.texto)
          const p = t.persona()
          assert.equal((await p("POST", "cuenta/enlace", { enlace: r.datos.enlace, clave: "corta-8" })).datos.campo, "clave", "el staff necesita una clave más larga")
          assert.equal((await p("POST", "cuenta/enlace", { enlace: r.datos.enlace, clave: t.CLAVE })).estado, 200)
          return p
        }
        const ventas = await invitar("ventas", "vera@codex.test"), bodega = await invitar("inventario", "ivo@codex.test")
        const rutas = {
          "staff/resumen": [1, 1, 0, 0], "staff/pedidos": [1, 1, 0, 0], "staff/contadores": [1, 1, 0, 0], "staff/clientes": [1, 1, 0, 0],
          "staff/inventario": [1, 1, 1, 0], "staff/inventario.csv": [1, 1, 1, 0], "staff/movimientos": [1, 1, 1, 0], "staff/lotes": [1, 1, 1, 0], "staff/usuarios": [1, 0, 0, 0],
        }
        for (const [ruta, quien] of Object.entries(rutas)) {
          const r = await Promise.all([admin, ventas, bodega, cliente].map((p) => p("GET", ruta)))
          assert.deepEqual(r.map((x) => x.estado), quien.map((si) => (si ? 200 : 403)), ruta)
          assert.equal((await nadie("GET", ruta)).estado, 401, ruta)
        }
        assert.equal((await bodega("POST", "staff/usuarios", { nombre: "X Y", correo: "x@y.co", rol: "admin" })).estado, 403)
        // los pedidos de otra página, aunque lleven la galleta
        for (const cab of [{ "Sec-Fetch-Site": "cross-site", Origin: "https://malo.test" }, { "Sec-Fetch-Site": "same-site" }, { "Sec-Fetch-Site": "", Origin: "https://malo.test" }]) {
          assert.equal((await admin("POST", "cuenta/salir", {}, cab)).datos.error, "origen")
        }
        assert.equal((await admin("POST", "cuenta/salir", "correo=x", { "Content-Type": "application/x-www-form-urlencoded" })).estado, 415)
        assert.equal((await admin("POST", "cuenta/salir", "[1]")).estado, 400)
        assert.equal((await admin("DELETE", "cuenta")).estado, 405)
        assert.equal((await admin("GET", "no/existe")).estado, 404)
      })
      test("siempre queda alguien en administración, y cambiar un rol cierra sus sesiones", async () => {
        const t = await tienda({ bd: await abrir() }), admin = await t.admin()
        const yo = (await admin("GET", "cuenta")).datos.usuario.id
        assert.equal((await admin("PATCH", "staff/usuarios/" + yo, { rol: "ventas" })).datos.error, "ultimo")
        assert.equal((await admin("PATCH", "staff/usuarios/" + yo, { activo: false })).datos.error, "ultimo")
        const cliente = await t.cliente("raul@codex.test"), id = (await cliente("GET", "cuenta")).datos.usuario.id
        assert.equal((await admin("PATCH", "staff/usuarios/" + id, { rol: "admin" })).datos.usuario.rolNombre, "Administración")
        assert.equal((await cliente("GET", "cuenta")).datos.usuario, null)
        await cliente("POST", "cuenta/entrar", { correo: "raul@codex.test", clave: t.CLAVE })
        assert.equal((await cliente("PATCH", "staff/usuarios/" + yo, { rol: "ventas" })).estado, 200, "ya hay otra persona")
        assert.equal((await cliente("PATCH", "staff/usuarios/" + yo, { activo: false })).estado, 200)
        assert.equal((await admin("POST", "cuenta/entrar", { correo: "ana@codex.test", clave: t.CLAVE })).datos.error, "inactiva")
      })
    })

    describe("pedidos", () => {
      let t, admin
      before(async () => {
        t = await tienda({ bd: await abrir() })
        admin = await t.admin()
      })
      const precioDe = async (k) => (await admin("GET", "staff/inventario?ver=todo&q=" + encodeURIComponent(base.cartas.get(k.split("|")[0]).n))).datos.filas.find((f) => f.clave === k).precio

      test("aparta las copias, pone el precio de la base y no duplica si se repite", async () => {
        const [a, b] = conCopias(3), p = t.persona()
        const cuerpo = pedido([{ k: a.clave, n: 2 }, { k: b.clave, n: 1 }, { k: a.clave, n: 1 }])
        const r = await p("POST", "pedidos", cuerpo)
        assert.equal(r.estado, 200, r.texto)
        assert.equal(r.datos.numero, 1001)
        assert.equal(r.datos.subtotal, (await precioDe(a.clave)) * 3 + (await precioDe(b.clave)))
        assert.equal(r.datos.costoEnvio, null, "el envío se confirma por mensaje")
        assert.equal(await t.copias(a.clave), a.q - 3)
        assert.deepEqual((await p("POST", "pedidos", cuerpo)).datos, r.datos)
        assert.equal(await t.copias(a.clave), a.q - 3)
        const c = (await p("GET", "catalogo")).datos
        assert.equal(c.q[a.clave], a.q - 3)
        assert.equal(c.q[b.clave], b.q - 1)
      })
      test("si cambió el precio o no alcanzan las copias, lo dice y no toca nada", async () => {
        const x = conCopias(4)[5], p = t.persona()
        const caro = await p("POST", "pedidos", pedido([{ k: x.clave, n: 1 }], { subtotal: 1 }))
        assert.equal(caro.datos.error, "precios")
        assert.equal(caro.datos.precios[0].precio, await precioDe(x.clave))
        const mucho = await p("POST", "pedidos", pedido([{ k: x.clave, n: x.q + 1 }]))
        assert.deepEqual([mucho.estado, mucho.datos.faltan], [409, [{ k: x.clave, quedan: x.q }]])
        assert.equal(await t.copias(x.clave), x.q)
      })
      test("dos personas por la última copia: solo una se la lleva", async () => {
        const x = [...base.productos.values()].find((p) => p.q === 1)
        const r = await Promise.all([1, 2, 3].map((i) => t.persona({ ip: "10.0.1." + i })("POST", "pedidos", pedido([{ k: x.clave, n: 1 }], { cliente: { nombre: "Cliente " + i, celular: "300000000" + i } }))))
        assert.deepEqual(r.map((y) => y.estado).sort(), [200, 409, 409], r.map((y) => y.texto).join("\n"))
        assert.equal(await t.copias(x.clave), 0)
      })
      test("valida los datos y las cartas", async () => {
        const x = conCopias(2)[9], p = t.persona(), l = [{ k: x.clave, n: 1 }]
        for (const [cuerpo, error] of [
          [pedido(l, { cliente: { nombre: "", celular: "3001112233" } }), "nombre"], [pedido(l, { cliente: { nombre: "Eva", celular: "abc" } }), "celular"],
          [pedido(l, { cliente: { nombre: "Eva", celular: "3001112233", correo: "x" } }), "correo"], [pedido(l, { entrega: { metodo: "envio", ciudad: "Pereira" } }), "direccion"],
          [pedido([]), "vacio"], [pedido([{ k: "x", n: 1 }]), "lineas"], [pedido([{ k: x.clave, n: 1.5 }]), "lineas"], [pedido([{ k: x.clave, n: -1 }]), "lineas"], [{ ...pedido(l), intento: "1" }, "intento"],
          [pedido([{ k: x.clave.replace(/^........./, "00000000-"), n: 1 }]), "copias"],
        ]) assert.equal((await p("POST", "pedidos", cuerpo)).datos.error, error)
        assert.equal(await t.copias(x.clave), x.q)
      })
      test("el recorrido completo, con cancelación que devuelve las copias", async () => {
        const x = conCopias(3)[12], cliente = await t.cliente("carla@codex.test", { ip: "10.0.2.2" })
        const a = (await cliente("POST", "pedidos", pedido([{ k: x.clave, n: 2 }]))).datos
        assert.equal(a.conCuenta, true)
        const paso = (estado, extra = {}) => admin("PATCH", "staff/pedidos/" + a.id, { estado, ...extra })
        assert.equal((await paso("enviado")).estado, 409, "no se salta pasos")
        assert.equal((await paso("pagado")).datos.pedido.estado, "pagado")
        assert.equal((await paso("preparando", { desde: "pendiente" })).datos.error, "cambio", "la otra persona vio un estado viejo")
        assert.equal((await cliente("POST", `cuenta/pedidos/${a.id}/cancelar`)).estado, 409, "ya pagado no lo cancela el cliente")
        await paso("preparando")
        const enviado = (await paso("enviado", { guia: "ABC 123" })).datos.pedido
        assert.deepEqual([enviado.guia, enviado.siguientes], ["ABC 123", ["entregado", "preparando"]])
        assert.equal((await paso("entregado")).datos.pedido.historia.length, 5)
        const mio = (await cliente("GET", "cuenta/pedidos")).datos.pedidos[0]
        assert.deepEqual([mio.estado, mio.guia, mio.lineas[0].n], ["entregado", "ABC 123", 2])
        assert.ok(!("quien" in mio.historia[0]) && !("celular" in mio), "al cliente no le llegan nombres del staff")

        const b = (await cliente("POST", "pedidos", pedido([{ k: x.clave, n: 1 }]))).datos
        assert.equal(await t.copias(x.clave), x.q - 3)
        assert.equal((await cliente("POST", `cuenta/pedidos/${b.id}/cancelar`)).datos.pedidos[0].estado, "cancelado")
        assert.equal(await t.copias(x.clave), x.q - 2)
        assert.equal((await cliente("POST", `cuenta/pedidos/${b.id}/cancelar`)).estado, 409, "cancelar dos veces no regala copias")
        assert.equal(await t.copias(x.clave), x.q - 2)
        const otra = await t.cliente("otra@codex.test", { ip: "10.0.2.3" })
        assert.equal((await otra("POST", `cuenta/pedidos/${a.id}/cancelar`)).estado, 404, "el pedido de otra persona no existe para ella")
      })
      test("dos personas del staff cancelan a la vez: las copias vuelven una vez", async () => {
        const x = conCopias(3)[20], a = (await t.persona({ ip: "10.0.3.1" })("POST", "pedidos", pedido([{ k: x.clave, n: 2 }], { cliente: { nombre: "Beto", celular: "3170000000" } }))).datos
        const r = await Promise.all([1, 2].map(() => admin("PATCH", "staff/pedidos/" + a.id, { estado: "cancelado" })))
        assert.deepEqual(r.map((y) => y.estado).sort(), [200, 409])
        assert.equal(await t.copias(x.clave), x.q)
      })
      test("frena los pedidos en cadena, pero no al staff", async () => {
        const xs = conCopias(2).slice(40, 50), p = t.persona({ ip: "10.0.4.4" }), cliente = { nombre: "Insistente", celular: "3159999999" }
        const estados = []
        for (const x of xs.slice(0, 9)) estados.push((await p("POST", "pedidos", pedido([{ k: x.clave, n: 1 }], { cliente }))).estado)
        assert.deepEqual(estados, [200, 200, 200, 200, 200, 200, 200, 200, 429])
        const mostrador = await admin("POST", "pedidos", pedido([{ k: xs[9].clave, n: 1 }], { cliente }))
        assert.deepEqual([mostrador.estado, mostrador.datos.conCuenta], [200, false], "el staff sí puede, y el pedido no queda a su nombre")
      })
      test("buscar, filtrar y la ficha del cliente", async () => {
        const todos = (await admin("GET", "staff/pedidos")).datos
        assert.ok(todos.total > 5 && todos.pedidos.length <= 12)
        assert.equal((await admin("GET", "staff/pedidos?q=1001")).datos.pedidos[0].numero, 1001)
        assert.equal((await admin("GET", "staff/pedidos?q=%23" + "1001")).datos.total, 1)
        assert.equal((await admin("GET", "staff/pedidos?q=310 555 01")).datos.pedidos[0].nombre, "Marta Invitada")
        assert.equal((await admin("GET", "staff/pedidos?q=100%25")).datos.total, 0, "el % se busca tal cual")
        assert.ok((await admin("GET", "staff/pedidos?estado=cancelado")).datos.pedidos.every((p) => p.estado === "cancelado"))
        const gente = (await admin("GET", "staff/clientes?orden=pedidos")).datos
        const marta = gente.clientes.find((g) => g.nombre === "Marta Invitada")
        assert.deepEqual([marta.id, marta.cuenta, marta.comprado], ["t:3105550101", false, 0])
        const carla = (await admin("GET", "staff/clientes?q=carla")).datos.clientes[0] || (await admin("GET", "staff/clientes?ver=cuenta")).datos.clientes.find((g) => g.correo === "carla@codex.test")
        assert.ok(carla.comprado > 0 && carla.cancelados === 1 && carla.pedidos === 2)
        const r = await admin("PATCH", "staff/clientes/" + encodeURIComponent(marta.id), { notas: "Colecciona esqueletos", etiquetas: ["VIP", "vip", " ", "a,b"] })
        assert.deepEqual([r.datos.cliente.notas, r.datos.cliente.etiquetas], ["Colecciona esqueletos", ["VIP", "vip", "ab"]])
        assert.equal((await admin("GET", "staff/clientes?q=vip")).datos.total, 1)
      })
      test("el resumen suma lo pagado", async () => {
        const r = (await admin("GET", "staff/resumen?periodo=7d")).datos
        const [{ s, n }] = await t.bd.todas("SELECT SUM(subtotal) AS s, COUNT(*) AS n FROM pedidos WHERE pagado IS NOT NULL AND estado <> 'cancelado'")
        assert.equal(r.tarjetas[0].valor, s)
        assert.equal(r.tarjetas[1].valor, n)
        assert.equal(r.ahoraMismo.hoy.total, s)
        assert.equal(r.puntos.length, 7)
        assert.equal(r.puntos.at(-1).ahora, s)
        assert.equal(r.reparto.edicion.reduce((x, y) => x + y.valor, 0), s)
        assert.equal(r.ahoraMismo.copias, (await t.bd.una("SELECT SUM(cantidad) AS c FROM productos")).c)
      })
    })

    describe("inventario y cargas", () => {
      let t, admin, scry
      const id = (n) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`
      const carta = (n, extra = {}) => ({
        id: id(n), oracle_id: id(900 + n), name: "Carta Nueva " + n, lang: "en", set: "zzz", collector_number: String(n), rarity: "rare", type_line: "Creature — Elf", oracle_text: "Flying (It flies.)",
        mana_cost: "{1}{G}", cmc: 2, colors: ["G"], color_identity: ["G"], released_at: "2026-12-01", layout: "normal", frame: "2015", border_color: "black", artist: "Nadie", finishes: ["nonfoil", "foil"],
        legalities: { modern: "legal" }, image_uris: { small: "x" }, prices: { usd: "2.00", usd_foil: "5.00" }, scryfall_uri: "https://scryfall.com/card/zzz/1?utm_source=api", ...extra,
      })
      before(async () => {
        t = await tienda({ bd: await abrir() })
        admin = await t.admin()
        scry = scryfallFalso(
          [
            carta(1), carta(2, { rarity: "common", prices: {} }), carta(3), carta(4, { name: "Doble // Cara", oracle_id: null, image_uris: null, card_faces: [{ oracle_id: id(904), name: "Doble", image_uris: {}, oracle_text: "A" }, { name: "Cara", image_uris: {}, oracle_text: "B" }] }),
            carta(50, { oracle_id: id(901), lang: "es", set: "zzz", collector_number: "1", printed_name: "Carta en español", printed_type_line: "Criatura — Elfo", printed_text: "Vuela. (Vuela.)", prices: {} }),
            carta(5, { prices: { usd: "3.00", usd_foil: "7.00" } }), carta(51, { oracle_id: id(905), lang: "es", collector_number: "5", printed_name: "Quinta carta", prices: {} }),
          ],
          { ediciones: { zzz: { name: "Edición de Prueba", released_at: "2026-12-01", set_type: "expansion", icon_svg_uri: "https://svgs.scryfall.io/sets/zzz.svg?1" } } },
        )
      })
      after(() => scry.quitar())

      test("mover copias y precio a mano", async () => {
        const x = conCopias(2)[3], ruta = "staff/productos/" + encodeURIComponent(x.clave)
        assert.equal((await admin("POST", ruta + "/mover", { tipo: "entrada", cantidad: 4 })).datos.fila.q, x.q + 4)
        assert.equal((await admin("POST", ruta + "/mover", { tipo: "ajuste", cantidad: -1, motivo: "" })).datos.campo, "motivo")
        assert.equal((await admin("POST", ruta + "/mover", { tipo: "ajuste", cantidad: -999, motivo: "conteo" })).datos.error, "copias")
        assert.equal((await admin("POST", ruta + "/mover", { tipo: "ajuste", cantidad: -4, motivo: "conteo" })).datos.fila.q, x.q)
        assert.equal((await admin("POST", ruta + "/mover", { tipo: "venta", cantidad: -1 })).estado, 400)
        const antes = (await admin("POST", ruta + "/precio", { precio: null })).datos.fila.precio
        assert.equal((await admin("POST", ruta + "/precio", { precio: "99000" })).datos.fila.precio, 99000)
        assert.equal((await t.persona()("GET", "catalogo")).datos.p[x.clave], 99000)
        assert.equal((await t.persona()("POST", "pedidos", pedido([{ k: x.clave, n: 1 }]))).datos.subtotal, 99000)
        assert.equal((await admin("POST", ruta + "/precio", { precio: 12.5 })).estado, 400)
        assert.equal((await admin("POST", ruta + "/precio", { precio: "" })).datos.fila.precio, antes)
        const m = (await admin("GET", "staff/movimientos?clave=" + encodeURIComponent(x.clave))).datos.filas
        assert.deepEqual(m.map((f) => [f.tipo, f.cantidad]), [["venta", -1], ["ajuste", -4], ["entrada", 4]])
        assert.equal(m[1].quien, "Ana Prueba")
      })

      test("identifica por ID, por edición y número y por nombre; en español busca esa impresión", async () => {
        const r = await admin("POST", "staff/cartas/identificar", { cartas: [{ id: id(1) }, { s: "ZZZ", cn: "2" }, { n: "carta nueva 3" }, { id: id(1), lg: "es" }, { id: id(77) }, { n: "doble // cara" }, {}] })
        assert.equal(r.estado, 200, r.texto)
        const [a, b, c, d, e, f, g] = r.datos.cartas
        assert.deepEqual([a.n, b.n, c.n, d.lang, d.es, e, f.img, g], ["Carta Nueva 1", "Carta Nueva 2", "Carta Nueva 3", "es", "Carta en español", null, 2, null])
        assert.equal(a.sn, "Edición de Prueba")
        assert.equal(a.usd.n, 2)
        assert.equal(r.datos.tasa, base.tasa.valor)
        assert.equal(d.usd.n, 2, "sin precio propio usa el de la impresión inglesa")
        assert.equal(b.usd.n, null, "sin precio de mercado")
        assert.ok(scry.pedidos.every((p) => p.cabeceras["User-Agent"] === "ArcaneCodexCatalog/1.0"))
        const van = scry.pedidos.length
        await admin("POST", "staff/cartas/identificar", { cartas: [{ id: id(1) }] })
        assert.equal(scry.pedidos.length, van, "lo que ya se sabe hoy no se vuelve a preguntar")
      })

      test("con el ID de la impresión en español, el precio es el de la inglesa, al cargarla y cada día", async () => {
        const [c] = (await admin("POST", "staff/cartas/identificar", { cartas: [{ id: id(51), lg: "es" }] })).datos.cartas
        assert.deepEqual([c.lang, c.usd.n, c.usd.f], ["es", 3, 7])
        const clave = `${id(51)}|n|NM|es`
        await admin("POST", "staff/lotes", { id: crypto.randomUUID(), origen: "manual", filas: [{ id: id(51), f: "n", cd: "NM", lg: "es", n: 1 }] })
        assert.equal((await t.persona()("GET", "catalogo")).datos.productos.find((p) => p.i === id(51)).u, 3)
        // sube el precio de la inglesa: al día siguiente, el de la carta en español también
        scry.cartas.find((k) => k.id === id(5)).prices = { usd: "4.50", usd_foil: "7.00" }
        await t.bd.escribir([{ sql: "UPDATE cartas SET precios = '2020-01-01T00:00:00Z' WHERE id = ?", args: [id(51)] }])
        assert.equal((await admin("POST", "staff/precios")).datos.revisadas, 1)
        assert.equal((await t.persona()("GET", "catalogo")).datos.productos.find((p) => p.i === id(51)).u, 4.5)
        await admin("POST", `staff/productos/${encodeURIComponent(clave)}/mover`, { tipo: "ajuste", cantidad: -1, motivo: "prueba" })
      })

      test("trae los textos en español y los comparte entre impresiones", async () => {
        const r = await admin("POST", "staff/cartas/espanol", { oraculos: [id(901), id(902)] })
        assert.deepEqual(r.datos, { listas: 2, conNombre: 1 })
        const datos = JSON.parse((await t.bd.una("SELECT datos FROM cartas WHERE id = ?", [id(1)])).datos)
        assert.deepEqual([datos.es, datos.te, datos.xe], [["Carta en español"], "Criatura — Elfo", "Vuela."])
        assert.equal((await admin("POST", "staff/cartas/espanol", { oraculos: Array(19).fill(id(1)) })).estado, 400)
      })

      test("sube un lote, lo muestra en la tienda y lo deshace", async () => {
        const lote = {
          id: crypto.randomUUID(), origen: "archivo", nombre: "caja de prueba.csv", huella: "abc",
          filas: [{ id: id(1), f: "n", cd: "NM", lg: "en", n: 2 }, { id: id(1), f: "n", cd: "NM", lg: "en", n: 1, ad: "2026-12-01" }, { id: id(1), f: "f", cd: "LP", lg: "en", n: 1 }, { id: id(2), f: "n", cd: "NM", lg: "en", n: 5 }],
        }
        const r = await admin("POST", "staff/lotes", lote)
        assert.deepEqual(r.datos, { id: lote.id, filas: 3, copias: 9 })
        assert.deepEqual((await admin("POST", "staff/lotes", lote)).datos, { id: lote.id, filas: 3, copias: 9, repetido: true })
        assert.equal(await t.copias(`${id(1)}|n|NM|en`), 3)
        const c = (await t.persona()("GET", "catalogo")).datos
        assert.deepEqual(c.cartas.map((k) => k.n).sort(), ["Carta Nueva 1", "Carta Nueva 2"])
        assert.deepEqual(c.cartas.map((k) => [k.x, "o" in k, "uri" in k]), Array(2).fill(["Flying (It flies.)", false, false]), "con su texto y sin lo que la página no usa")
        assert.equal(c.productos.length, 3)
        assert.equal(c.sets.zzz.n, "Edición de Prueba")
        assert.equal(c.productos.find((p) => p.f === "f").u, 5)
        assert.equal((await admin("GET", "staff/inventario?q=español")).datos.total, 2, "se encuentra por su nombre en español")
        assert.equal((await admin("GET", "staff/lotes?huella=abc")).datos.lotes.length, 1)
        const compra = await t.persona()("POST", "pedidos", pedido([{ k: `${id(2)}|n|NM|en`, n: 1 }]))
        assert.equal(compra.estado, 200, compra.texto)
        assert.equal((await admin("POST", `staff/lotes/${lote.id}/deshacer`)).datos.error, "vendidas")
        await admin("PATCH", "staff/pedidos/" + compra.datos.id, { estado: "cancelado" })
        assert.deepEqual((await admin("POST", `staff/lotes/${lote.id}/deshacer`)).datos, { filas: 3, copias: 9 })
        assert.equal((await admin("POST", `staff/lotes/${lote.id}/deshacer`)).datos.error, "deshecho")
        assert.equal(await t.copias(`${id(1)}|n|NM|en`), 0)
        assert.deepEqual((await t.persona()("GET", "catalogo")).datos.productos, [])
      })

      test("un lote con una fila mala no sube nada", async () => {
        const antes = (await t.bd.una("SELECT SUM(cantidad) AS n FROM productos")).n, buena = { id: id(1), f: "n", cd: "NM", lg: "en", n: 1 }
        for (const mala of [{ ...buena, id: id(999) }, { ...buena, f: "x" }, { ...buena, cd: "XX" }, { ...buena, lg: "xx" }, { ...buena, n: 0 }, { ...buena, n: 1.5 }]) {
          const r = await admin("POST", "staff/lotes", { id: crypto.randomUUID(), origen: "manual", filas: [buena, mala] })
          assert.deepEqual([r.estado, r.datos.filas], [400, [2]])
        }
        assert.equal((await t.bd.una("SELECT SUM(cantidad) AS n FROM productos")).n, antes)
      })

      test("exporta un CSV sin fórmulas escondidas ni precios de compra", async () => {
        const r = await admin("GET", "staff/inventario.csv")
        assert.match(r.cabeceras.get("content-disposition"), /^attachment; filename="inventario-codex-\d{4}-\d\d-\d\d\.csv"$/)
        const filas = r.texto.replace(/^﻿/, "").trim().split("\r\n")
        assert.match(filas[0], /^Name,Set code,.*Scryfall ID,Condition,Language,Added,Precio COP$/)
        assert.ok(!/purchase/i.test(filas[0]))
        assert.equal(filas.length - 1, (await t.bd.una("SELECT COUNT(*) AS n FROM productos WHERE cantidad > 0")).n)
        assert.ok(!filas.some((f) => /(^|,)[=+@-][A-Za-z]/.test(f)))
      })
    })
  })
}

describe("Turso", () => {
  test("si la conexión se cae, repite la lectura; la llave mala se explica", async () => {
    const f = await tursoFalso()
    falsos.push(f)
    const bd = await abrirBD({ url: f.url, token: f.token })
    f.registro.caidas = 2
    assert.deepEqual(await bd.una("SELECT 1 AS n"), { n: 1 })
    await assert.rejects((await abrirBD({ url: f.url, token: "otra" })).una("SELECT 1"), /TURSO_AUTH_TOKEN/)
    assert.equal(f.registro.sinCerrar.size, 0, "no deja hilos abiertos")
  })
  test("no manda la llave sin cifrar ni acepta direcciones raras", async () => {
    await assert.rejects(abrirBD({ url: "http://mi-base.turso.io", token: "x" }), /libsql/)
    await assert.rejects(abrirBD({ url: "no es", token: "x" }), /dirección válida/)
    await assert.rejects(abrirBD({ url: "libsql://mi-base.turso.io" }), /TURSO_AUTH_TOKEN/)
  })
  test("si la llave o la dirección están mal, el panel dice cuál y la tienda no da detalles", async () => {
    const f = await tursoFalso(), real = console.error
    falsos.push(f)
    console.error = () => {}
    try {
      const abrir = async (ruta, entorno) => {
        const r = await manejar(new Request("https://codex.test/api/" + ruta), { ip: "1.2.3.4", enNube: true, entorno })
        return [r.status, await r.json()]
      }
      for (const [entorno, variable] of [[{ TURSO_DATABASE_URL: f.url, TURSO_AUTH_TOKEN: "otra" }, /TURSO_AUTH_TOKEN/], [{ TURSO_DATABASE_URL: f.url + "/otra", TURSO_AUTH_TOKEN: f.token }, /TURSO_DATABASE_URL/], [{ TURSO_DATABASE_URL: "mi base", TURSO_AUTH_TOKEN: "x" }, /TURSO_DATABASE_URL/]]) {
        const [estado, panel] = await abrir("staff/inicio", entorno)
        assert.deepEqual([estado, panel.error], [503, "base"])
        assert.match(panel.mensaje, variable)
        const [, tienda] = await abrir("cuenta", entorno)
        assert.equal(tienda.error, "interno")
        assert.doesNotMatch(tienda.mensaje, /TURSO/)
      }
      // ya corregida, abre sin reiniciar nada
      assert.equal((await abrir("staff/inicio", { TURSO_DATABASE_URL: f.url, TURSO_AUTH_TOKEN: f.token }))[0], 200)
    } finally {
      console.error = real
    }
  })
  test("publicada sin base, la tienda abre igual y se dice qué falta", async () => {
    const abrir = async (ruta) => {
      const r = await manejar(new Request("https://codex.test/api/" + ruta), { ip: "1.2.3.4", enNube: true, entorno: {} })
      return [r.status, await r.json()]
    }
    assert.deepEqual(await abrir("catalogo"), [200, { activa: false, falta: "base" }])
    const [estado, panel] = await abrir("staff/inicio")
    assert.deepEqual([estado, panel.error], [503, "sin-base"])
  })
  test("las escrituras a la vez esperan su turno", async () => {
    const f = await tursoFalso()
    falsos.push(f)
    const bd = await abrirBD({ url: f.url, token: f.token })
    await bd.escribir([{ sql: "CREATE TABLE t (n INTEGER)" }, { sql: "INSERT INTO t VALUES (0)" }])
    await Promise.all([1, 2, 3].map(() => bd.escribir([{ sql: "UPDATE t SET n = n + 1" }])))
    assert.deepEqual(await bd.una("SELECT n FROM t"), { n: 3 })
    assert.equal(f.registro.sinCerrar.size, 0)
  })
})

describe("piezas sueltas", () => {
  test("las claves se guardan con sal y se comparan bien", async () => {
    const a = await guardarClave("una clave"), b = await guardarClave("una clave")
    assert.notEqual(a, b)
    assert.ok((await compararClave("una clave", a)) && !(await compararClave("otra", a)) && !(await compararClave("", null)))
  })
  test("los tramos de cada periodo no dejan huecos ni se montan", () => {
    for (const [p, n, dias] of [["7d", 7, 7], ["30d", 30, 30], ["90d", 13, 91], ["12m", 12, 365]]) {
      for (const hoy of ["2026-12-16", "2026-01-01", "2028-02-29", "2026-03-31"]) {
        const t = tramos(p, hoy), todos = [...t.antes, ...t.ahora]
        assert.equal(t.ahora.length, n)
        assert.equal(t.antes.length, n)
        todos.forEach((x, i) => i && assert.equal(todos[i - 1].hasta, x.desde, `${p} ${hoy}`))
        assert.ok(t.ahora.at(-1).desde <= hoy && hoy < t.ahora.at(-1).hasta)
        const largo = (Date.parse(t.ahora.at(-1).hasta) - Date.parse(t.ahora[0].desde)) / 864e5
        assert.ok(Math.abs(largo - dias) <= 1, `${p} ${hoy}: ${largo} días`)
      }
    }
  })
})
