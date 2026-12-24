// Codex Hobby Center — pruebas del lector de archivos y listas de cartas (assets/js/staff/archivo.js).

import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { acabado, estadoCarta, huellaDe, idioma, interpretar, leerLinea, leerTexto, partirCSV, PLANTILLA } from "../assets/js/staff/archivo.js"

const ediciones = { fdn: { n: "Foundations" }, cmr: { n: "Commander Legends" }, tmt: { n: "Teenage Mutant Ninja Turtles" }, "40k": { n: "Warhammer 40,000 Commander" }, "2x2": { n: "Double Masters 2022" }, plst: { n: "The List" }, hob: { n: "The Hobbit" } }
const A = "0000579f-7b35-4ed3-b44c-db2a538066fe", B = "00006596-1166-4a79-8443-ca9f82e6db4e"
const leer = (t) => interpretar(t, { ediciones })
/** Las filas sin lo que no interesa comparar. */
const corto = (r) => r.filas.map((x) => [x.id || [x.s, x.cn].filter(Boolean).join(" ") || "-", x.n, x.q, x.f, x.cd, x.lg])

describe("archivos de otros programas", () => {
  test("ManaBox: usa el ID, no lee el precio de compra y suelta los proxies", () => {
    const r = leer(`Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price,Misprint,Altered,Condition,Language,Purchase price currency,Proxy,Added
"Galion, Elvenking's Butler",HOB,The Hobbit,125,foil,common,2,1,${A},987.65,false,false,near_mint,en,USD,false,2026-12-12T21:38:14.567Z
Bite Down,FDN,Foundations,212,normal,common,1,2,${B},0.04,false,true,light_played,es,USD,false,2026-12-12T21:38:14.567Z
Bite Down,FDN,Foundations,212,normal,common,1,2,${B},0.04,false,false,near_mint,en,USD,true,2026-12-12T21:38:14.567Z`)
    assert.equal(r.formato, "ManaBox")
    assert.deepEqual(corto(r), [[A, "Galion, Elvenking's Butler", 2, "f", "NM", "en"], [B, "Bite Down", 1, "n", "MP", "es"]])
    assert.equal(r.filas[0].ad, "2026-12-12")
    assert.match(r.filas[1].avisos[0], /alterada/)
    assert.deepEqual(r.malas.map((m) => [m.linea, m.motivo]), [[4, "Es un proxy, no una carta original."]])
    assert.ok(!JSON.stringify(r).includes("987.65"), "el precio de compra no sale del lector")
  })

  test("Moxfield, Archidekt, Deckbox y TCGplayer", () => {
    assert.deepEqual(corto(leer(`"Count","Tradelist Count","Name","Edition","Condition","Language","Foil","Tags","Last Modified","Collector Number","Alter","Proxy","Purchase Price"
"3","0","Sol Ring","cmr","Near Mint","English","","","2026-01-01","472","False","False","1.50"
"1","0","Sol Ring","cmr","Lightly Played","Spanish","etched","","2026-01-01","472","False","False",""`)), [["cmr 472", "Sol Ring", 3, "n", "NM", "en"], ["cmr 472", "Sol Ring", 1, "e", "LP", "es"]])
    assert.deepEqual(corto(leer(`Quantity,Name,Finish,Condition,Date Added,Language,Purchase Price,Tags,Edition Name,Edition Code,Multiverse Id,Scryfall ID,Collector Number
2,Bite Down,Foil,NM,2026-02-03,EN,,,Foundations,fdn,1,${B},212`)), [[B, "Bite Down", 2, "f", "NM", "en"]])
    assert.deepEqual(corto(leer(`Count,Tradelist Count,Name,Edition,Card Number,Condition,Language,Foil,Signed,Artist Proof,Altered Art,Misprint,Promo,Textless,My Price
4,0,Bite Down,Foundations,212,Good (Lightly Played),English,,,,,,,,$0.10`)), [["fdn 212", "Bite Down", 4, "n", "LP", "en"]])
    assert.deepEqual(corto(leer(`Quantity,Name,Simple Name,Set,Card Number,Set Code,Printing,Condition,Language,Rarity,Product ID,SKU
1,Bite Down (Borderless),Bite Down,Foundations,212,FDN,,Near Mint Foil,English,Common,1,2`)), [["fdn 212", "Bite Down", 1, "f", "NM", "en"]])
  })

  test("listas con nombre propio: usa el nombre en inglés, no lee ningún precio y toma el nombre de la lista", () => {
    const cabeza = "Card Name,English Name,Set Code,Set Name,Collector Number,Rarity,Language,Quantity,Condition,Finish,Altered,Signed,Misprint,Proxy,Price (USD),Price (USD Foil),Scryfall ID,Container Type,Container Name,Purchase Price (USD)"
    const r = leer(`${cabeza}
"Mordisco","Bite Down","fdn","Foundations","212","common","es",1,"NM","nonfoil",false,false,false,false,12.34,56.78,"${B}","list","Caja azul",987.65
"Sol Ring","Sol Ring","cmr","Commander Legends","472","uncommon","en",2,"NM","foil",false,false,false,false,12.34,56.78,"","list","Caja azul",987.65`)
    assert.deepEqual(corto(r), [[B, "Bite Down", 1, "n", "NM", "es"], ["cmr 472", "Sol Ring", 2, "f", "NM", "en"]])
    assert.equal(r.nombre, "Caja azul")
    assert.ok(!/987\.65|12\.34|56\.78/.test(JSON.stringify(r)), "ningún precio sale del lector")
    // si el archivo mezcla varias listas, la carga se llama como el archivo
    assert.equal(leer(`${cabeza}\nA,A,fdn,F,1,c,en,1,NM,nonfoil,,,,,,,,list,Una,\nB,B,fdn,F,2,c,en,1,NM,nonfoil,,,,,,,,list,Otra,`).nombre, "")
  })

  test("Dragon Shield: la línea sep= y los números de línea de verdad", () => {
    const r = leer(`"sep=,"
Folder Name,Quantity,Trade Quantity,Card Name,Set Code,Set Name,Card Number,Condition,Printing,Language,Price Bought,Date Bought
Caja,2,0,Bite Down,FDN,Foundations,212,NearMint,Normal,English,0.50,2026-05-06
Caja,dos,0,Bite Down,FDN,Foundations,212,NearMint,Foil,English,0.50,2026-05-06`)
    assert.equal(r.formato, "Dragon Shield")
    assert.deepEqual(corto(r), [["fdn 212", "Bite Down", 2, "n", "NM", "en"]])
    assert.deepEqual(r.malas.map((m) => m.linea), [4])
  })

  test("Excel en español, con punto y coma, y el archivo de ejemplo", () => {
    assert.deepEqual(corto(leer("Nombre;Edición;Número;Cantidad;Acabado;Estado;Idioma\nMordisco;Foundations;212;3;foil;jugada;español\n")), [["fdn 212", "Mordisco", 3, "f", "MP", "es"]])
    assert.deepEqual(corto(leer(PLANTILLA)), [["cmr 472", "Sol Ring", 1, "n", "NM", "en"], ["fdn 227", "Llanowar Elves", 4, "f", "LP", "es"]])
  })

  test("una sola columna con nombres que llevan coma", () => {
    assert.deepEqual(corto(leer("Name\nGalion, Elvenking's Butler\nSol Ring")), [["-", "Galion, Elvenking's Butler", 1, "n", "NM", "en"], ["-", "Sol Ring", 1, "n", "NM", "en"]])
  })

  test("comillas, saltos de línea dentro de una celda y celdas que faltan", () => {
    const filas = partirCSV('a,b,c\n"uno ""dos""","tres\ncuatro",\n\n5,6', ",")
    assert.deepEqual(filas.map((f) => [f.linea, ...f.celdas]), [[1, "a", "b", "c"], [2, 'uno "dos"', "tres\ncuatro", ""], [5, "5", "6"]])
  })

  test("explica lo que no puede leer", () => {
    assert.match(leer("").error, /vacío/)
    assert.match(leer("a,b,c,d\n1,2,3,4").error, /No encontramos las columnas/)
    assert.match(leer("PK\u0003\u0004 libro").error, /Excel/)
    assert.match(leer("Name,Quantity\n" + "Sol Ring,1\n".repeat(5001)).error, /5\.001 filas/)
    const r = leer("Name,Set code,Collector number,Quantity\n,FDN,,1\nSol Ring,CMR,472,0\nSol Ring,CMR,472,1500\nSol Ring,CMR,472,-1")
    assert.deepEqual(r.malas.map((m) => m.linea), [2, 4, 5])
    assert.equal(r.filas.length, 0, "0 copias se salta sin avisar")
  })
})

describe("listas de texto", () => {
  const linea = (t) => {
    const x = leerLinea(t, (c) => (ediciones[c.toLowerCase()] ? c.toLowerCase() : ""))
    return x && (x.mal ? "mal" : [x.s ? `${x.s}${x.cn ? " " + x.cn : ""}` : "-", x.n, x.q, x.f, x.cd, x.lg])
  }
  for (const [t, espera] of [
    ["FDN 212", ["fdn 212", "", 1, "n", "NM", "en"]],
    ["fdn 212 x3 foil", ["fdn 212", "", 3, "f", "NM", "en"]],
    ["fdn 212 f lp es", ["fdn 212", "", 1, "f", "LP", "es"]],
    ["2 tmt-156", ["tmt 156", "", 2, "n", "NM", "en"]],
    ["4x 40K 12", ["40k 12", "", 4, "n", "NM", "en"]],
    ["40K 12", ["40k 12", "", 1, "n", "NM", "en"]],
    ["2x2 313", ["2x2 313", "", 1, "n", "NM", "en"]],
    ["PLST MH2-45", ["plst MH2-45", "", 1, "n", "NM", "en"]],
    ["4 Lightning Bolt", ["-", "Lightning Bolt", 4, "n", "NM", "en"]],
    ["Lightning Bolt x2", ["-", "Lightning Bolt", 2, "n", "NM", "en"]],
    ["1 Sol Ring (CMR) 472 *F*", ["cmr 472", "Sol Ring", 1, "f", "NM", "en"]],
    ["1 Sol Ring [CMR]", ["cmr", "Sol Ring", 1, "n", "NM", "en"]],
    ["1 Path to Exile", ["-", "Path to Exile", 1, "n", "NM", "en"]],
    ["1 Foil", ["-", "Foil", 1, "n", "NM", "en"]],
    ["10 Forest", ["-", "Forest", 10, "n", "NM", "en"]],
    ["3 Rayo", ["-", "Rayo", 3, "n", "NM", "en"]],
    ["1 Galion, Elvenking's Butler", ["-", "Galion, Elvenking's Butler", 1, "n", "NM", "en"]],
    ["// comentario", null], ["Deck", null], ["Sideboard:", null], ["", null],
    ["12345", "mal"], ["FDN 212 x0", "mal"],
  ]) test(t || "(línea vacía)", () => assert.deepEqual(linea(t), espera))

  test("una lista entera, con encabezados", () => {
    const r = leer("Deck\n4 Sol Ring (CMR) 472\n\nSideboard\n2 fdn 212 foil\n123")
    assert.equal(r.formato, "Lista de texto")
    assert.deepEqual(corto(r), [["cmr 472", "Sol Ring", 4, "n", "NM", "en"], ["fdn 212", "", 2, "f", "NM", "en"]])
    assert.deepEqual(r.malas.map((m) => m.linea), [6])
  })
})

describe("valores", () => {
  test("acabado, estado e idioma como los escribe cada programa", () => {
    assert.deepEqual(["", "Normal", "Foil", "Etched", "Foil Etched", "Surge Foil", "Non-Foil", "false", "TRUE", "otra cosa"].map(acabado), ["n", "n", "f", "e", "e", "f", "n", "n", "f", null])
    assert.deepEqual(["near_mint", "NearMint", "Mint", "excellent", "Lightly Played", "good", "light_played", "played", "Heavily Played", "poor", "Near Mint Foil", "rara"].map(estadoCarta), ["NM", "NM", "NM", "LP", "LP", "MP", "MP", "HP", "HP", "DMG", "NM", null])
    assert.deepEqual(["", "en", "English", "Español", "SP", "Japanese", "jp", "Chinese Simplified", "zht", "klingon"].map(idioma), ["en", "en", "en", "es", "es", "ja", "ja", "zhs", "zht", null])
  })
  test("codificaciones y huella", async () => {
    const t = "Nombre;Edición", u8 = new TextEncoder().encode(t)
    assert.equal(leerTexto(u8), t)
    assert.equal(leerTexto(Uint8Array.from([...t].map((c) => c.charCodeAt(0)))), t, "Windows")
    assert.equal(leerTexto(Uint8Array.from([0xff, 0xfe, ...[...t].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])])).replace(/^﻿/, ""), t, "Unicode de Excel")
    assert.equal(await huellaDe(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  })
})
