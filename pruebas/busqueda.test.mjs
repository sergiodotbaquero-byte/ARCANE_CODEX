// El buscador de la tienda con el catálogo publicado, como en el navegador: las cartas primero y sus textos después.
import { before, describe, test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import vm from "node:vm"

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const leer = (f) => new vm.Script(readFileSync(join(RAIZ, f), "utf8"), { filename: f })
const GUIONES = ["assets/js/mtg-es.js", "data/inventario.js", "assets/js/busqueda.js"].map(leer), TEXTOS = leer("data/textos.js")

/** Una página recién abierta: todavía sin los textos de reglas. */
function abrir() {
  const w = vm.createContext({})
  w.window = w
  for (const g of GUIONES) g.runInContext(w)
  const B = w.AC_BUSQUEDA, D = w.AC_DATA
  B.iniciar(D, { precio: () => 1000 })
  const vacio = { colores: [], modoColor: "alguno", campoColor: "c", multicolor: false, tipos: [], supertipos: [], subtipo: "", rarezas: [], mvs: [], sets: [], formato: "", fuerzaMin: null, fuerzaMax: null, resMin: null, resMax: null, claves: [], acabados: [], idiomas: [], precioMin: null, precioMax: null, artista: "", texto: "", especiales: [], produce: [], bordes: [], marcos: [], anioMin: null, anioMax: null, stockMin: null }
  return {
    B, D,
    textos() {
      TEXTOS.runInContext(w)
      return w.AC_TEXTOS
    },
    /** Las cartas que encuentra, de la más parecida a la menos. */
    buscar(q, panel = {}) {
      const r = [...B.ejecutar(B.analizar(q), { ...vacio, ...panel })].sort((a, b) => a.d - b.d || b.s - a.s)
      return [...new Set(r.map((x) => D.productos[x.i].c))].map((i) => D.cartas[i])
    },
    nombres(q, panel) {
      return this.buscar(q, panel).map((c) => c.n)
    },
  }
}

describe("antes de que lleguen los textos", () => {
  let t
  before(() => (t = abrir()))
  test("busca por nombre en los dos idiomas, aunque esté mal escrito", () => {
    const c = t.D.cartas.find((k) => k.es && k.es[0] && k.es[0] !== k.n && k.n.length > 12 && k.es[0].length > 12)
    assert.equal(t.nombres(c.n)[0], c.n)
    assert.ok(t.nombres(c.es[0]).includes(c.n), c.es[0])
    assert.ok(t.nombres(c.n.slice(0, 5) + c.n.slice(6)).includes(c.n), "con una letra menos")
  })
  test("filtra por tipo, color, coste y edición", () => {
    const r = t.buscar("t:criatura c:verde mv<=3")
    assert.ok(r.length > 50)
    assert.ok(r.every((c) => /Creature/.test(c.t) && c.c.includes("G") && c.v <= 3))
    const s = Object.keys(t.D.sets)[3]
    assert.ok(t.buscar("", { sets: [s] }).every((c) => c.s === s))
  })
  test("lo que depende del texto espera", () => {
    assert.equal(t.buscar("es:vanilla").length, 0)
    assert.equal(t.buscar('o:"draw a card"').length, 0)
  })
})

describe("con los textos", () => {
  let t
  before(() => {
    t = abrir()
    t.B.ponerTextos(t.textos())
  })
  test("encuentra por efecto, en español y en inglés", () => {
    const roba = t.buscar("roba una carta")
    assert.ok(roba.length > 100)
    assert.ok(roba.slice(0, 20).every((c) => /draws?\b/i.test(c.x)))
    assert.ok(t.buscar('o:"draw a card"').every((c) => /draw a card/i.test(c.x) || /roba una carta/i.test(c.xe)))
    const sin = t.buscar("es:vanilla")
    assert.ok(sin.length > 5 && sin.every((c) => !c.x && /Creature/.test(c.t)))
  })
  test("de a pedazos da lo mismo que de una vez", () => {
    const otra = abrir()
    let pasos = 0
    while (!otra.B.preparar(() => false)) pasos++
    otra.B.ponerTextos(otra.textos())
    while (!otra.B.preparar(() => false)) pasos++
    assert.ok(pasos > 100, "no hace todo en un solo pedazo")
    for (const q of ["dragon", "contra hechizo", "elfo verde", "destruye la criatura", "t:artifact mv=1", "llanowar", "flying"]) {
      assert.deepEqual(otra.nombres(q), t.nombres(q), q)
      assert.equal(otra.B.idioma(q), t.B.idioma(q), q)
    }
  })
})

describe("si los textos no llegan o son de otro catálogo", () => {
  test("la tienda sigue: busca por nombre y no pone a una carta el texto de otra", () => {
    for (const T of [undefined, { inventario: "2020-01-01T00:00:00Z", x: ["Flying"], xe: ["Vuela."] }]) {
      const t = abrir(), n = t.D.cartas[0].n
      t.B.ponerTextos(T)
      while (!t.B.preparar(() => false));
      assert.ok(t.D.cartas.every((c) => c.x === undefined && c.xe === undefined))
      assert.ok(t.nombres(n).includes(n))
      assert.equal(t.buscar("es:vanilla").length, 0, "sin textos no se sabe cuáles no tienen habilidades")
    }
  })
})

test("las impresiones de una misma carta son las que dice Scryfall", () => {
  const { B, D } = abrir(), { inventario, o } = JSON.parse(readFileSync(join(RAIZ, "data/servidor/oraculos.json"), "utf8"))
  assert.equal(inventario, D.generado)
  const por = new Map()
  D.productos.forEach((p, i) => por.set(o[p.c], [...(por.get(o[p.c]) || []), i]))
  D.cartas.forEach((c, i) => assert.deepEqual([...B.impresiones(c)], por.get(o[i]), c.n))
})
