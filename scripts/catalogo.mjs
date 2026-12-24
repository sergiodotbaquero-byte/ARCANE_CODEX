#!/usr/bin/env node
// Codex Hobby Center — pasa el inventario de la base de datos al catálogo que viaja con la página:
//
//   data/inventario.js            las cartas y las copias: lo que la tienda necesita para abrir
//   data/textos.js                los textos de reglas, que pesan casi lo mismo y bajan cuando ya se ven las cartas
//   data/precios.js               los precios y la TRM
//   data/servidor/oraculos.json   lo que solo usa el servidor (no se publica)
//
//   npm run catalogo
//
// Con la base conectada la tienda ya muestra lo último; esta foto es lo que se ve cuando no hay base, cuando
// no hay internet y en el primer segundo. Conviene rehacerla después de subir muchas cartas, para que la
// página no tenga que pedirlas aparte. Lee la base de este equipo (datos/tienda.db) o, si las variables
// TURSO_DATABASE_URL y TURSO_AUTH_TOKEN están puestas, la de la página publicada.

import { mkdirSync, renameSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { laBase } from "../trastienda/api.mjs"
import { leerPublicado, leerStock } from "../trastienda/catalogo.mjs"
import { guardarAjuste, SUBIR_VERSION } from "../trastienda/esquema.mjs"

const DATA = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "data")
process.env.BD_ARCHIVO ||= join(DATA, "..", "datos", "tienda.db")

const bd = await laBase(), stock = await leerStock(bd), foto = leerPublicado()
const por = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const lista = stock.lista.filter((x) => x.q > 0).sort((a, b) => por(a.carta.n, b.carta.n) || por(a.clave, b.clave))
if (!lista.length) {
  console.error("La base de datos no tiene cartas: no se cambió nada.")
  process.exit(1)
}

const cartas = [], textos = { x: [], xe: [] }, oraculos = [], lugar = new Map()
const productos = lista.map((x) => {
  if (!lugar.has(x.id)) {
    lugar.set(x.id, cartas.length)
    // el enlace a Scryfall no se guarda: sale de la edición y el número
    const { x: ingles, xe: espanol, o, uri, ...carta } = x.carta
    cartas.push(carta)
    textos.x.push(ingles || "")
    textos.xe.push(espanol || "")
    oraculos.push(o || "")
  }
  return { c: lugar.get(x.id), f: x.f, q: x.q, cd: x.cd, lg: x.lg, u: x.u, ...(x.ad ? { ad: x.ad } : {}) }
})
const usadas = new Set(cartas.map((c) => c.s)), generado = new Date().toISOString().replace(/\.\d+Z$/, "Z")
// qué archivos ya están dentro de esta foto (solo el comienzo de su huella): así cualquier base que la use
// avisa si alguien los vuelve a subir
const lotes = await bd.todas("SELECT huella, copias, fecha, deshecho FROM lotes WHERE huella <> '' ORDER BY fecha")
const cargados = new Map(foto.cargados.map((x) => [x.h, x]))
for (const l of lotes) {
  const h = l.huella.slice(0, 16)
  if (l.deshecho) cargados.delete(h)
  else cargados.set(h, { h, n: l.copias, d: l.fecha })
}
// textos: true avisa que los textos van aparte (scripts/construir_inventario.py los deja con cada carta)
const inventario = { generado, textos: true, cargados: [...cargados.values()], formatos: foto.formatos, sets: Object.fromEntries(Object.entries(stock.sets).filter(([k]) => usadas.has(k))), cartas, productos }
const precios = { inventario: generado, fecha: foto.fechaPrecios, ...(foto.tasa.desde ? { tasa: foto.tasa } : {}), u: productos.map((p) => p.u) }

const escribir = (nombre, contenido) => {
  const ruta = join(DATA, nombre)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta + ".tmp", contenido, "utf8")
  renameSync(ruta + ".tmp", ruta)
  return statSync(ruta).size / 1024
}
const guion = (variable, valor) => `/* Generado por scripts/catalogo.mjs — no editar a mano. */\nwindow.${variable} = ${valor};\n`
// El navegador lee un JSON grande varias veces más rápido que el mismo objeto escrito como código. Dentro de
// String.raw solo el acento grave y ${ necesitan escribirse de otra forma.
const enTexto = (datos) => "JSON.parse(String.raw`" + JSON.stringify(datos).replace(/`/g, "\\u0060").replace(/\$\{/g, "\\u0024{") + "`)"
// el inventario va de último: es el que dice con cuáles hace juego
let kb = escribir("textos.js", guion("AC_TEXTOS", enTexto({ inventario: generado, ...textos })))
kb += escribir("servidor/oraculos.json", JSON.stringify({ inventario: generado, o: oraculos }) + "\n")
kb += escribir("precios.js", guion("AC_PRECIOS", JSON.stringify(precios)))
kb += escribir("inventario.js", guion("AC_DATA", enTexto(inventario)))
// la base ya tiene todo lo de esta foto: que no la vuelva a cargar
await bd.escribir([guardarAjuste("base", generado), SUBIR_VERSION])
bd.cerrar()

console.log(`Listo: ${productos.length} productos y ${productos.reduce((n, p) => n + p.q, 0)} copias de ${cartas.length} cartas, en ${usadas.size} ediciones (${Math.round(kb)} KB).`)
const sinPrecio = productos.filter((p) => p.u == null).length
if (sinPrecio) console.log(`${sinPrecio} no tienen precio de mercado: se venden al mínimo de su rareza.`)
console.log("Para que el escáner reconozca las cartas nuevas: npm run huellas")
console.log("Publica los cambios de data/ para que se vean en la página.")
