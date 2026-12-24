/* Codex Hobby Center — motor de búsqueda.
   · Busca por nombre en español e inglés (todas las traducciones conocidas en Scryfall).
   · Tolera errores: tildes, mayúsculas, letras cambiadas/omitidas/sobrantes (Damerau-Levenshtein)
     y confusiones típicas del español por sonido (b/v, c/s/z, ll/y, h muda, g/j, qu/k...).
   · Entiende palabras pegadas o separadas ("contra hechizo" → "Contrahechizo").
   · Sintaxis de filtros al estilo Scryfall con alias en español: t:criatura c:verde mv<=3 ...
   · Reconoce si la búsqueda está en español o en inglés, para mostrar los nombres en ese idioma.
   No depende del DOM: se puede probar en Node. */
(function (root) {
  "use strict"

  var M = root.AC_MTG
  var VACIAS = new Set(M.vacias)
  var BIT = { W: 1, U: 2, B: 4, R: 8, G: 16 }

  /* ------------------------------------------------------------ texto */

  function sinTildes(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "")
  }
  function norm(s) {
    s = String(s == null ? "" : s).toLowerCase()
    if (/[^\x00-\x7f]/.test(s)) s = sinTildes(s) // casi todo el inglés es texto simple: se ahorra ese paso
    return s
      .replace(/[’'`´]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
  }
  function tokens(s) {
    var n = norm(s)
    return n ? n.split(" ") : []
  }

  // Clave fonética del español: dos palabras que "suenan igual" dan la misma clave.
  function fon(w) {
    var s = w
    s = s.replace(/ph/g, "f").replace(/ch/g, "X").replace(/sh/g, "X")
    s = s.replace(/ll/g, "y").replace(/qu/g, "k")
    s = s.replace(/sc([ei])/g, "s$1").replace(/c([ei])/g, "s$1").replace(/z/g, "s")
    s = s.replace(/g([ei])/g, "j$1").replace(/gu([ei])/g, "g$1")
    s = s.replace(/[cq]/g, "k").replace(/v/g, "b").replace(/w/g, "u").replace(/h/g, "")
    s = s.replace(/y(?![aeiou])/g, "i").replace(/x/g, "ks")
    s = s.replace(/n([bp])/g, "m$1")
    s = s.replace(/(.)\1+/g, "$1")
    return s
  }

  // Distancia de Damerau-Levenshtein (alineación óptima) con corte temprano en `max`.
  var R0 = new Int32Array(64), R1 = new Int32Array(64), R2 = new Int32Array(64)
  function dist(a, b, max) {
    var la = a.length, lb = b.length
    if (Math.abs(la - lb) > max) return max + 1
    if (!la) return lb
    if (!lb) return la
    if (lb + 1 > R0.length) {
      R0 = new Int32Array(lb + 1)
      R1 = new Int32Array(lb + 1)
      R2 = new Int32Array(lb + 1)
    }
    var pp = R0, p = R1, c = R2, t, i, j
    for (j = 0; j <= lb; j++) p[j] = j
    for (i = 1; i <= la; i++) {
      c[0] = i
      var ai = a.charCodeAt(i - 1), min = i
      for (j = 1; j <= lb; j++) {
        var bj = b.charCodeAt(j - 1)
        var v = p[j - 1] + (ai === bj ? 0 : 1)
        if (p[j] + 1 < v) v = p[j] + 1
        if (c[j - 1] + 1 < v) v = c[j - 1] + 1
        if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj && pp[j - 2] + 1 < v) v = pp[j - 2] + 1
        c[j] = v
        if (v < min) min = v
      }
      if (min > max) return max + 1
      t = pp
      pp = p
      p = c
      c = t
    }
    return p[lb]
  }

  // Errores permitidos según el largo de la palabra
  function tolerancia(n) {
    return n <= 3 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3
  }

  function trigramas(s) {
    var t = "^" + s + "$", out = new Set()
    for (var i = 0; i < t.length - 2; i++) out.add(t.substr(i, 3))
    return out
  }
  function dice(a, b) {
    var inter = 0
    a.forEach(function (g) {
      if (b.has(g)) inter++
    })
    return (2 * inter) / (a.size + b.size || 1)
  }

  /* ------------------------------------------------- índice por campo */

  function Campo() {
    this.vocab = []
    this.fon = []
    this.post = []
    this.mapa = new Map()
    this.cache = new Map()
  }
  Campo.prototype.agregar = function (tok, doc) {
    var i = this.mapa.get(tok)
    if (i === undefined) {
      i = this.vocab.length
      if (this.cache.size) this.cache.clear() // hay una palabra nueva: lo ya buscado puede tener más parecidas
      this.mapa.set(tok, i)
      this.vocab.push(tok)
      this.fon.push(fon(tok))
      this.post.push([])
    }
    var p = this.post[i]
    if (p[p.length - 1] !== doc) p.push(doc)
  }
  // Palabras del vocabulario parecidas a q → [índice, similitud, índice, similitud, ...]
  Campo.prototype.parecidas = function (q, ultimo) {
    var clave = q + (ultimo ? "|1" : "|0")
    var hit = this.cache.get(clave)
    if (hit) return hit
    var qf = fon(q), ql = q.length, tol = tolerancia(ql)
    var V = this.vocab, F = this.fon, res = []
    for (var i = 0; i < V.length; i++) {
      var t = V[i], s = 0
      if (t === q) s = 1
      else if (ql >= 3 && F[i] === qf) s = 0.94
      else if (t.length > ql && (ql >= 3 || (ultimo && ql >= 2)) && t.lastIndexOf(q, 0) === 0) s = Math.max(0.72, 0.9 - (t.length - ql) * 0.015)
      else {
        if (tol) {
          var d = dist(q, t, tol)
          if (d <= tol) s = 0.86 - 0.12 * d
          else {
            d = dist(qf, F[i], tol)
            if (d <= tol) s = 0.8 - 0.12 * d
          }
        }
        if (!s && ql >= 4 && t.length > ql) {
          if (qf.length >= 4 && F[i].length > qf.length && F[i].lastIndexOf(qf, 0) === 0) s = 0.78
          else if (ultimo && dist(q, t.slice(0, ql), 1) <= 1) s = 0.66
        }
      }
      if (s) res.push(i, s)
    }
    if (this.cache.size > 600) this.cache.clear()
    this.cache.set(clave, res)
    return res
  }

  /* ----------------------------------------------------------- estado */

  var D = null // datos (window.AC_DATA)
  var I = null // índices
  var conTextos = true // ¿ya se pueden indexar los textos de reglas? Llegan después que las cartas (ponerTextos)
  var hayTextos = true // ¿y están? Si no se pudieron traer, la tienda sigue sin ellos
  var precioVenta = function () {
    return 0
  }

  function bits(m) {
    var n = 0
    while (m) {
      n += m & 1
      m >>= 1
    }
    return n
  }
  function mascara(s) {
    var m = 0
    for (var k = 0; k < s.length; k++) m |= BIT[s[k]] || 0
    return m
  }

  // Abrir la tienda solo necesita esto. Las palabras de los nombres, los tipos y los textos, que son lo
  // demorado, las indexa después indexar().
  function iniciar(datos, opciones) {
    D = datos
    if (opciones && opciones.precio) precioVenta = opciones.precio
    conTextos = hayTextos = !D.textos
    voces = armando = unicos = null
    var C = D.cartas, N = C.length, grupos = new Map()
    I = {
      nombre: new Campo(), tipo: new Campo(), texto: new Campo(),
      nombres: [], nombresNorm: [], nombresComp: [], tipoEN: [], tipoToks: [], textoNorm: [], textoEN: [], setNorm: {},
      van: 0, // cuántas cartas tienen ya indexados sus nombres y tipos
      vanTextos: 0, // y cuántas su texto de reglas
      impresiones: [], // los productos de todas las impresiones de una misma carta, por c._g
    }
    for (var k in D.sets) I.setNorm[k] = norm(D.sets[k].n)
    for (var i = 0; i < N; i++) {
      var c = C[i]
      c._cm = mascara(c.c || "")
      c._im = mascara(c.ci || "")
      c._flags = c.f || []
      I.textoEN.push("")
      I.textoNorm.push("")
      // c._g: la misma carta en cualquier edición. Con el nombre bastaría si no fuera por las fichas, que
      // pueden llamarse igual y ser distintas
      var clave = [c.n, c.t, c.p, c.to, c.c].join("|")
      c._g = grupos.get(clave)
      if (c._g === undefined) {
        grupos.set(clave, (c._g = grupos.size))
        I.impresiones.push([])
      }
    }
    D.productos.forEach(function (p, idx) { I.impresiones[C[p.c]._g].push(idx) })
  }

  // Indexa lo que falte mientras quedaTiempo() lo permita, para que la página no se detenga; sin esa
  // función, todo de una vez (alguien buscó antes). Devuelve true cuando está completo.
  function indexar(quedaTiempo) {
    var N = D.cartas.length
    while (I.van < N || (conTextos && I.vanTextos < N)) {
      var fin
      if (I.van < N) for (fin = Math.min(I.van + 40, N); I.van < fin; I.van++) indexarNombres(I.van)
      else for (fin = Math.min(I.vanTextos + 40, N); I.vanTextos < fin; I.vanTextos++) indexarTexto(I.vanTextos)
      if (quedaTiempo && !quedaTiempo()) return false
    }
    return true
  }
  function indexarNombres(i) {
    var c = D.cartas[i]
    // nombres: inglés, traducciones al español, nombre impreso, y cada cara por separado
    var lista = [c.n].concat(c.es || [])
    if (c.pn) lista.push(c.pn)
    var extra = []
    lista.forEach(function (n) {
      if (n && n.indexOf(" // ") >= 0) extra = extra.concat(n.split(" // "))
    })
    lista = lista.concat(extra)
    var vistos = new Set(), nn = [], nc = [], orig = []
    lista.forEach(function (n) {
      var x = norm(n)
      if (!x || vistos.has(x)) return
      vistos.add(x)
      nn.push(x)
      nc.push(x.replace(/ /g, ""))
      orig.push(n)
      x.split(" ").forEach(function (t) { I.nombre.agregar(t, i) })
    })
    I.nombres.push(orig)
    I.nombresNorm.push(nn)
    I.nombresComp.push(nc)
    var te = norm(c.t), tes = norm(c.te || "")
    I.tipoEN.push(te)
    var tt = new Set((te + " " + tes).split(" ").filter(Boolean))
    I.tipoToks.push(tt)
    tt.forEach(function (t) { I.tipo.agregar(t, i) })
  }
  function indexarTexto(i) {
    var c = D.cartas[i], xe = norm(c.x), xs = norm(c.xe || "")
    I.textoEN[i] = xe
    I.textoNorm[i] = xe + " | " + xs
    new Set((xe + " " + xs).split(" ").filter(Boolean)).forEach(function (t) { I.texto.agregar(t, i) })
  }

  // Los textos de reglas pesan la mitad del catálogo y viajan aparte (data/textos.js), en el mismo orden de
  // las cartas. Mientras llegan se busca por nombre y tipo; si no llegan o son de otro inventario, también.
  function ponerTextos(T) {
    if (T && T.inventario === D.generado) {
      hayTextos = true
      T.x.forEach(function (x, i) { if (x) D.cartas[i].x = x })
      T.xe.forEach(function (x, i) { if (x) D.cartas[i].xe = x })
    }
    conTextos = true
    voces = armando = null // el vocabulario de cada idioma también sale de los textos
  }

  /* ------------------------------------------------------ texto libre */

  // completas (opcional): marca con 1 las cartas en las que coincidieron todas las palabras útiles
  function puntuarCampo(campo, qs, todas, juntar, completas) {
    var N = D.cartas.length, n = qs.length, mejores = []
    for (var k = 0; k < n; k++) {
      var arr = new Float32Array(N), q = qs[k], z, y, post
      if (q.vacia) {
        var idx = campo.mapa.get(q.t)
        if (idx !== undefined) {
          post = campo.post[idx]
          for (z = 0; z < post.length; z++) arr[post[z]] = 1
        }
      } else {
        var m = campo.parecidas(q.t, q.ultimo)
        for (z = 0; z < m.length; z += 2) {
          post = campo.post[m[z]]
          var s = m[z + 1]
          for (y = 0; y < post.length; y++) if (arr[post[y]] < s) arr[post[y]] = s
        }
      }
      mejores.push(arr)
    }
    if (juntar) {
      // palabras separadas que en la carta van juntas: "contra hechizo" → "contrahechizo"
      for (k = 0; k + 1 < n; k++) {
        if (qs[k].vacia || qs[k + 1].vacia) continue
        var mm = campo.parecidas(qs[k].t + qs[k + 1].t, qs[k + 1].ultimo)
        for (z = 0; z < mm.length; z += 2) {
          post = campo.post[mm[z]]
          var sj = mm[z + 1]
          for (y = 0; y < post.length; y++) {
            var d = post[y]
            if (mejores[k][d] < sj) mejores[k][d] = sj
            if (mejores[k + 1][d] < sj) mejores[k + 1][d] = sj
          }
        }
      }
    }
    var out = new Float32Array(N)
    for (var doc = 0; doc < N; doc++) {
      var sum = 0, peso = 0, fuertes = 0, utiles = 0, falla = false
      for (k = 0; k < n; k++) {
        var w = qs[k].vacia ? 0.25 : 1, v = mejores[k][doc]
        sum += v * w
        peso += w
        if (!qs[k].vacia) {
          utiles++
          if (v >= 0.7) fuertes++
          // en tipo y texto, una palabra corta con un error ("burn" → "turn") no basta
          if (todas && v < (qs[k].t.length <= 5 ? 0.76 : 0.72)) falla = true
        }
      }
      if (!fuertes || falla) continue
      var sc = sum / peso
      if (sc >= 0.5) {
        out[doc] = sc
        if (completas && fuertes === utiles) completas[doc] = 1
      }
    }
    return out
  }

  // Búsqueda por efecto: "contrahechizo", "tutor", "rampa"… → frases del texto de reglas
  var conceptos = null
  function concepto(texto) {
    if (!M.conceptos) return null
    var q = norm(texto).replace(/ /g, "")
    if (q.length < 4) return null
    if (!conceptos) {
      conceptos = []
      M.conceptos.forEach(function (c) {
        c._frases = c.frases.map(norm)
        c.claves.forEach(function (k) {
          var kn = norm(k).replace(/ /g, "")
          conceptos.push({ k: kn, f: fon(kn), c: c })
        })
      })
    }
    var qf = fon(q)
    for (var i = 0; i < conceptos.length; i++) {
      var x = conceptos[i]
      if (x.k === q || (q.length >= 5 && x.f === qf) || (q.length >= 9 && dist(q, x.k, 1) <= 1)) return x.c
    }
    return null
  }
  function cumpleConcepto(c, d) {
    var t = I.textoNorm[d]
    for (var k = 0; k < c._frases.length; k++) if (t.indexOf(c._frases[k]) >= 0) return true
    return false
  }

  // Puntuación de cada carta para un texto libre. Devuelve {puntos, donde} o null.
  // donde: 1 = nombre, 2 = tipo, 3 = texto de reglas
  function puntuarTexto(texto) {
    var toks = tokens(texto)
    if (!toks.length) return null
    indexar()
    var soloVacias = toks.every(function (t) {
      return VACIAS.has(t)
    })
    var qs = toks.map(function (t, i) {
      return { t: t, vacia: !soloVacias && VACIAS.has(t), ultimo: i === toks.length - 1 }
    })
    var qNorm = toks.join(" "), qComp = toks.join("")
    var N = D.cartas.length, completas = new Uint8Array(N)
    var sN = puntuarCampo(I.nombre, qs, false, true, completas)
    var util = qs.filter(function (q) {
      return !q.vacia
    })
    var sT = util.length ? puntuarCampo(I.tipo, util, true, false) : null
    var sO = util.length ? puntuarCampo(I.texto, util, true, false) : null
    var con = concepto(texto)
    // dos versiones: la mejor coincidencia de cada carta, y la mejor que cubre todas las palabras.
    // Si alguna carta cubre todas las palabras, las coincidencias parciales se descartan.
    var pTodo = new Float32Array(N), dTodo = new Uint8Array(N), pComp = new Float32Array(N), dComp = new Uint8Array(N), hayCompleta = false
    for (var d = 0; d < N; d++) {
      var base = sN[d], bono = 0, compacta = false, nn = I.nombresNorm[d], nc = I.nombresComp[d]
      for (var j = 0; j < nn.length; j++) {
        var x = nn[j]
        if (x === qNorm) bono = Math.max(bono, 0.6)
        else if (x.lastIndexOf(qNorm, 0) === 0) bono = Math.max(bono, 0.3)
        else if (x.indexOf(" " + qNorm) >= 0) bono = Math.max(bono, 0.18)
        else if (qComp.length >= 5 && nc[j].indexOf(qComp) >= 0) {
          base = Math.max(base, 0.82)
          bono = Math.max(bono, 0.05)
          compacta = true
        }
      }
      var sNombre = base ? base + bono : 0
      var nombreCompleto = sNombre > 0 && (completas[d] === 1 || bono >= 0.18 || compacta)
      var sTipo = sT ? sT[d] * 0.62 : 0
      var sTexto = sO ? sO[d] * 0.5 : 0
      var sEfecto = con && cumpleConcepto(con, d) ? 0.55 : 0
      var m1 = sNombre, l1 = 1
      if (sTipo > m1) (m1 = sTipo), (l1 = 2)
      if (sTexto > m1) (m1 = sTexto), (l1 = 3)
      if (sEfecto > m1) (m1 = sEfecto), (l1 = 4)
      if (m1 > 0) (pTodo[d] = m1), (dTodo[d] = l1)
      var m2 = nombreCompleto ? sNombre : 0, l2 = 1
      if (sTipo > m2) (m2 = sTipo), (l2 = 2)
      if (sTexto > m2) (m2 = sTexto), (l2 = 3)
      if (sEfecto > m2) (m2 = sEfecto), (l2 = 4)
      if (m2 > 0) {
        pComp[d] = m2
        dComp[d] = l2
        hayCompleta = true
      }
    }
    // donde: 1 nombre, 2 tipo, 3 texto, 4 efecto (concepto)
    return hayCompleta ? { puntos: pComp, donde: dComp, concepto: con } : { puntos: pTodo, donde: dTodo, concepto: con }
  }

  /* ------------------------------------------- idioma de la búsqueda */

  // Casi todas las cartas son en inglés, así que la página las muestra en inglés salvo que la
  // búsqueda esté en español. Para saberlo, cada palabra se busca en el vocabulario de las cartas
  // (nombres, tipos, textos y jerga) de cada idioma y gana el que mejor la explica. Las palabras que
  // están en los dos (dragon, angel, jace…) no deciden nada: ante la duda, inglés.
  var SOLO_ES = new Set("de del la las el los y e o u al en un una unos unas con por para su sus se lo le les que".split(" "))
  var SOLO_EN = new Set("the of an and to in on for with from at by or".split(" "))
  var voces = null, armando = null
  function sumarVoces(set, s) {
    s.split(" ").forEach(function (t) { if (t && t !== "|") set.add(t) })
  }
  function vozDe(set, nombres) {
    return { set: set, lista: Array.from(set).sort(), nombres: nombres.sort(), fon: null }
  }
  // El vocabulario se arma de a 60 cartas mientras quedaTiempo() lo permita, para que la página no
  // se detenga; sin esa función, de una sola vez. Devuelve true cuando está completo.
  function prepararVoces(quedaTiempo) {
    if (!indexar(quedaTiempo)) return false
    if (voces) return true
    var v = armando, posesivos = /([a-z]+)['’]s\b/gi, k, m
    if (!v) {
      v = armando = { i: 0, en: new Set(), es: new Set(), nomEN: [], nomES: [] }
      sumarVoces(v.en, M.jergaEN)
      sumarVoces(v.es, M.jergaES)
      for (k in I.setNorm) sumarVoces(v.en, I.setNorm[k])
      ;[M.tiposES, M.clavesES].forEach(function (tabla) {
        for (var w in tabla) sumarVoces(v.es, norm(w)), sumarVoces(v.en, norm(tabla[w]))
      })
    }
    var nombre = function (set, lista) {
      return function (n) {
        n = norm(n)
        lista.push(n)
        sumarVoces(set, n)
      }
    }
    var nombreEN = nombre(v.en, v.nomEN), nombreES = nombre(v.es, v.nomES)
    do {
      for (var fin = Math.min(v.i + 60, D.cartas.length); v.i < fin; v.i++) {
        var c = D.cartas[v.i]
        c.n.split(" // ").forEach(nombreEN)
        ;(c.es || []).forEach(function (x) { x.split(" // ").forEach(nombreES) })
        sumarVoces(v.en, I.tipoEN[v.i])
        sumarVoces(v.en, I.textoEN[v.i])
        while ((m = posesivos.exec(c.n + " " + (c.x || "")))) sumarVoces(v.en, norm(m[1])) // Urza's → urza
        if (c.te) sumarVoces(v.es, norm(c.te))
        sumarVoces(v.es, I.textoNorm[v.i].slice(I.textoEN[v.i].length)) // textoNorm = inglés | español
      }
      if (v.i === D.cartas.length) {
        voces = { en: vozDe(v.en, v.nomEN), es: vozDe(v.es, v.nomES) }
        armando = null
        return true
      }
    } while (!quedaTiempo || quedaTiempo())
    return false
  }
  // ¿Algún texto de la lista (ordenada) empieza por q?
  function esComienzo(lista, q) {
    var a = 0, b = lista.length
    while (a < b) {
      var m = (a + b) >> 1
      if (lista[m] < q) a = m + 1
      else b = m
    }
    return a < lista.length && lista[a].lastIndexOf(q, 0) === 0
  }
  // Qué tan bien explica un idioma la palabra: 1 tal cual; algo menos si es el comienzo de otra
  function explica(voz, q) {
    if (voz.set.has(q) || (voz === voces.en && voz.set.has(q + "s"))) return 1
    if (q.length >= 3 && esComienzo(voz.lista, q)) return q.length > 3 ? 0.8 : 0.9
    // en español la palabra cambia de género: mágico / mágica, encantados / encantadas
    var g = voz === voces.es && q.length >= 4 && /^(.+)([oa])(s?)$/.exec(q)
    return g && voz.set.has(g[1] + (g[2] === "o" ? "a" : "o") + g[3]) ? 0.8 : 0
  }
  // Así no termina ni se escribe una palabra en español (ruby, moth, shock…), aunque no la conozcamos
  var PARECE_EN = /[bcfghkmpqtvwxy]$|th|sh|ck|gh|wh|oo|ee/
  // Con faltas de ortografía: 0,8 si suena igual; menos, según cuántas letras cambian
  function explicaMal(voz, q) {
    var tol = tolerancia(q.length), qf = fon(q), mejor = 0
    if (!tol) return 0
    if (!voz.fon) voz.fon = voz.lista.map(fon)
    for (var i = 0; i < voz.lista.length; i++) {
      if (voz.fon[i] === qf) return 0.8
      var d = dist(q, voz.lista[i], tol)
      if (d <= tol && 0.7 - d * 0.15 > mejor) mejor = 0.7 - d * 0.15
    }
    return mejor
  }
  // "es" si la búsqueda está en español (o pide cartas en español: lang:es); si no, "en"
  function idioma(q) {
    var en = 0, es = 0, pide = false, toks = []
    trocear(q || "").forEach(function (t) {
      if (t.tipo === "filtro" && t.clave === "idioma" && !t.neg && t.op !== "!=") {
        var v = norm(t.valor).replace(/ /g, "")
        if ((M.idiomaAlias[v] || v) === "es") pide = true
      }
      if (t.tipo !== "palabra" && t.tipo !== "frase") return
      toks = toks.concat(tokens(t.valor))
      // quien escribe tildes o eñes suele escribir en español (Séance o Jötun ganan igual: son palabras del inglés)
      if (/[áéíóúñ¿¡]/i.test(t.valor)) es += 0.3
    })
    if (pide) return "es"
    if (!toks.length) return "en"
    if (!voces) prepararVoces()
    // el nombre de una carta, o su comienzo, escrito tal cual
    if (toks.length > 1) {
      var todo = toks.join(" ")
      if (esComienzo(voces.en.nombres, todo)) en += 1
      if (esComienzo(voces.es.nombres, todo)) es += 1
    }
    toks.forEach(function (t, k) {
      if (VACIAS.has(t)) {
        // «de», «la», «the», «of»… son una pista; la última puede ser una palabra a medio escribir
        if (k < toks.length - 1) {
          if (SOLO_ES.has(t)) es += 0.3
          else if (SOLO_EN.has(t)) en += 0.3
        }
        return
      }
      var a = explica(voces.en, t), b = explica(voces.es, t)
      if (!a && !b) {
        a = explicaMal(voces.en, t)
        b = PARECE_EN.test(t) ? 0 : explicaMal(voces.es, t)
      }
      en += a
      es += b
    })
    return es > en + 0.15 ? "es" : "en"
  }

  // ¿A esta carta la encontraron por su nombre en español y no por el de inglés?
  function casa(q, t) {
    if (q === t) return true
    if (q.length < 3) return false
    return t.lastIndexOf(q, 0) === 0 || fon(t) === fon(q) || (q.length >= 4 && dist(q, t, 1) <= 1)
  }
  function porEspanol(ci, texto) {
    var c = D.cartas[ci]
    if (!c.es || !c.es.length) return false
    var toks = tokens(texto).filter(function (t) { return !VACIAS.has(t) })
    var alguna = function (nombres) {
      return nombres.some(function (n) {
        return tokens(n).some(function (t) {
          return toks.some(function (q) { return casa(q, t) })
        })
      })
    }
    return toks.length > 0 && !alguna([c.n]) && alguna(c.es)
  }

  // "¿Quisiste decir...?": nombres más parecidos por trigramas
  var unicos = null
  function sugerencias(texto, max) {
    var q = norm(texto).replace(/ /g, "")
    if (q.length < 3) return []
    indexar()
    if (!unicos) {
      unicos = []
      var vistos = new Set()
      I.nombres.forEach(function (lista, i) {
        lista.forEach(function (n, j) {
          var k = I.nombresComp[i][j]
          if (vistos.has(k)) return
          vistos.add(k)
          unicos.push({ n: n, k: k, g: trigramas(k), c: i })
        })
      })
    }
    var tq = trigramas(q), top = []
    for (var i = 0; i < unicos.length; i++) {
      var u = unicos[i], s = dice(tq, u.g)
      if (s >= 0.3) top.push({ n: u.n, s: s, c: u.c })
    }
    top.sort(function (a, b) {
      return b.s - a.s
    })
    return top.slice(0, max || 4)
  }

  /* --------------------------------------------------- sintaxis query */

  var ALIAS = {
    n: "nombre", nombre: "nombre", name: "nombre",
    c: "color", color: "color", colores: "color", colour: "color",
    id: "identidad", identidad: "identidad", identity: "identidad", ci: "identidad", ident: "identidad",
    t: "tipo", tipo: "tipo", type: "tipo", tipos: "tipo",
    o: "texto", texto: "texto", oracle: "texto", text: "texto", txt: "texto",
    mv: "mv", cmc: "mv", vm: "mv", cmm: "mv", manavalue: "mv", valor: "mv",
    pow: "fuerza", power: "fuerza", fue: "fuerza", fuerza: "fuerza",
    tou: "resistencia", toughness: "resistencia", res: "resistencia", resistencia: "resistencia",
    loy: "lealtad", loyalty: "lealtad", lealtad: "lealtad",
    r: "rareza", rarity: "rareza", rareza: "rareza", rar: "rareza",
    s: "set", set: "set", e: "set", edition: "set", edicion: "set", ed: "set", coleccion: "set", expansion: "set",
    cn: "numero", number: "numero", numero: "numero",
    f: "formato", format: "formato", formato: "formato", legal: "formato",
    banned: "prohibida", prohibida: "prohibida", baneada: "prohibida",
    restricted: "restringida", restringida: "restringida",
    a: "artista", artist: "artista", artista: "artista", ilustrador: "artista",
    k: "clave", kw: "clave", keyword: "clave", clave: "clave", habilidad: "clave",
    is: "es", es: "es", not: "noes", no: "noes",
    lang: "idioma", idioma: "idioma", lengua: "idioma",
    usd: "usd", precio: "precio", price: "precio", cop: "precio", vale: "precio",
    year: "anio", ano: "anio", anio: "anio", date: "fecha", fecha: "fecha",
    stock: "stock", cantidad: "stock", cant: "stock", qty: "stock", copias: "stock",
    produces: "produce", produce: "produce", genera: "produce",
    m: "mana", mana: "mana", coste: "mana", costo: "mana", cost: "mana",
    frame: "marco", marco: "marco", border: "borde", borde: "borde",
    finish: "acabado", acabado: "acabado", cond: "condicion", condicion: "condicion", estado: "condicion",
  }

  var NOMBRE_CLAVE = {
    nombre: "Nombre", color: "Color", identidad: "Identidad", tipo: "Tipo", texto: "Texto", mv: "Valor de maná",
    fuerza: "Fuerza", resistencia: "Resistencia", lealtad: "Lealtad", rareza: "Rareza", set: "Edición", numero: "Número",
    formato: "Legal en", prohibida: "Prohibida en", restringida: "Restringida en", artista: "Artista", clave: "Habilidad",
    es: "Es", noes: "No es", idioma: "Idioma", usd: "USD", precio: "Precio", anio: "Año", fecha: "Fecha", stock: "Stock",
    produce: "Produce", mana: "Coste", marco: "Marco", borde: "Borde", acabado: "Acabado", condicion: "Condición",
  }

  function trocear(q) {
    var out = [], i = 0, L = q.length, m
    while (i < L) {
      while (i < L && /\s/.test(q[i])) i++
      if (i >= L) break
      var ini = i, neg = false
      if ((q[i] === "-" || q[i] === "!") && i + 1 < L && !/\s/.test(q[i + 1])) {
        neg = true
        i++
      }
      while (i < L && q[i] === "(") i++
      m = /^([A-Za-zÀ-ÿ]+)(:|!=|>=|<=|=|>|<)/.exec(q.slice(i))
      var clave = m ? ALIAS[norm(m[1]).replace(/ /g, "")] : null
      if (m && clave) {
        i += m[0].length
        var val
        if (q[i] === '"') {
          var f = q.indexOf('"', i + 1)
          if (f < 0) f = L
          val = q.slice(i + 1, f)
          i = f + 1
        } else {
          var a = i
          while (i < L && !/\s/.test(q[i])) i++
          val = q.slice(a, i).replace(/\)+$/, "")
        }
        out.push({ tipo: "filtro", clave: clave, op: m[2], valor: val, neg: neg, raw: q.slice(ini, i) })
        continue
      }
      if (m && i + m[0].length < L && !/\s/.test(q[i + m[0].length])) {
        // clave desconocida con valor ("xyz:abc"): se avisa y no se busca como texto
        i += m[0].length
        if (q[i] === '"') {
          var f3 = q.indexOf('"', i + 1)
          i = f3 < 0 ? L : f3 + 1
        } else while (i < L && !/\s/.test(q[i])) i++
        out.push({ tipo: "invalido", raw: q.slice(ini, i) })
        continue
      }
      if (q[i] === '"') {
        var f2 = q.indexOf('"', i + 1)
        if (f2 < 0) f2 = L
        out.push({ tipo: "frase", valor: q.slice(i + 1, f2), neg: neg, raw: q.slice(ini, f2 + 1) })
        i = f2 + 1
        continue
      }
      var b = i
      while (i < L && !/\s/.test(q[i])) i++
      var palabra = q.slice(b, i).replace(/[()]/g, "")
      if (!neg && (palabra === "or" || palabra === "OR" || palabra === "O")) {
        out.push({ tipo: "or", raw: palabra })
        continue
      }
      if (!palabra) continue
      out.push({ tipo: neg ? "excluir" : "palabra", valor: palabra, neg: neg, raw: q.slice(ini, i) })
    }
    return out
  }

  function numero(v) {
    var s = String(v).toLowerCase().replace(/\s|\$|cop|usd/g, "")
    var mult = 1
    if (/k$/.test(s)) {
      mult = 1000
      s = s.slice(0, -1)
    } else if (/mil$/.test(s)) {
      mult = 1000
      s = s.slice(0, -3)
    }
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "")
    else s = s.replace(",", ".")
    var n = parseFloat(s)
    return isNaN(n) ? null : n * mult
  }
  function comparar(a, op, b) {
    if (a == null || typeof a !== "number" || isNaN(a) || b == null) return false
    switch (op) {
      case ":":
      case "=":
        return a === b
      case "!=":
        return a !== b
      case ">":
        return a > b
      case ">=":
        return a >= b
      case "<":
        return a < b
      case "<=":
        return a <= b
    }
    return false
  }
  function predNumero(get, op, v) {
    var b = numero(v)
    if (b == null) return null
    return function (p, c, i) {
      return comparar(get(p, c, i), op, b)
    }
  }
  function parseNum(x) {
    if (x == null) return null
    var n = parseFloat(x)
    return isNaN(n) ? null : n
  }

  function leerColores(vn) {
    var vc = vn.replace(/ /g, "")
    if (!vc) return null
    if (/^\d+$/.test(vc)) return { cuenta: +vc }
    if (/^(c|incoloro|incolora|incoloros|colorless|sincolor)$/.test(vc)) return { incoloro: true }
    if (/^(m|multicolor|multicolores|multi|dorado|dorada|gold)$/.test(vc)) return { multi: true }
    if (M.combinaciones[vc]) return { mask: mascara(M.combinaciones[vc]) }
    if (/^[wubrg]+$/.test(vc)) return { mask: mascara(vc.toUpperCase()) }
    // varias palabras: "azul negro", "blanco y verde"
    var m = 0, ok = false
    vn.split(" ").forEach(function (w) {
      if (M.combinaciones[w]) {
        m |= mascara(M.combinaciones[w])
        ok = true
      }
    })
    return ok ? { mask: m } : null
  }

  function predColor(identidad, op, info) {
    if (!info) return null
    return function (p, c) {
      var cm = identidad ? c._im : c._cm
      if (info.cuenta != null) return comparar(bits(cm), op === ":" ? "=" : op, info.cuenta)
      if (info.multi) return op === "!=" ? bits(cm) < 2 : bits(cm) >= 2
      if (info.incoloro) return op === "!=" ? cm !== 0 : cm === 0
      var m = info.mask, o = op
      if (o === ":") o = identidad ? "<=" : ">="
      switch (o) {
        case "=":
          return cm === m
        case "!=":
          return cm !== m
        case ">=":
          return (cm & m) === m
        case ">":
          return (cm & m) === m && cm !== m
        case "<=":
          return (cm & ~m) === 0
        case "<":
          return (cm & ~m) === 0 && cm !== m
      }
      return false
    }
  }

  // Traduce una palabra de tipo en español (con errores) a su equivalente en inglés
  var clavesTipos = null
  function tipoIngles(w) {
    if (M.tiposES[w]) return M.tiposES[w]
    if (!clavesTipos) clavesTipos = Object.keys(M.tiposES)
    var tol = tolerancia(w.length)
    if (!tol) return null
    var mejor = null, md = tol + 1
    for (var i = 0; i < clavesTipos.length; i++) {
      var d = dist(w, clavesTipos[i], tol)
      if (d < md) {
        md = d
        mejor = clavesTipos[i]
      }
    }
    return mejor ? M.tiposES[mejor] : null
  }

  function predTipo(vn) {
    var partes = vn.split(" ").filter(Boolean)
    if (!partes.length) return null
    if (partes.length > 1 && M.tiposES[partes.join("")]) partes = [partes.join("")]
    var objetivos = partes.map(function (w) {
      return { w: w, en: tipoIngles(w) }
    })
    return function (p, c, i) {
      var toks = I.tipoToks[i]
      for (var k = 0; k < objetivos.length; k++) {
        var o = objetivos[k]
        if (toks.has(o.w) || (o.en && toks.has(o.en))) continue
        var ok = false
        toks.forEach(function (t) {
          if (ok) return
          if (o.w.length >= 3 && t.lastIndexOf(o.w, 0) === 0) ok = true
          else if (o.w.length >= 5 && dist(o.w, t, 1) <= 1) ok = true
        })
        if (!ok) return false
      }
      return true
    }
  }

  function predEs(e) {
    function bandera(f) {
      return function (p, c) {
        return c._flags.indexOf(f) >= 0
      }
    }
    switch (e) {
      case "foil":
        return function (p) { return p.f !== "n" }
      case "nonfoil":
        return function (p) { return p.f === "n" }
      case "etched":
        return function (p) { return p.f === "e" }
      case "legendary":
        return function (p, c, i) { return I.tipoEN[i].indexOf("legendary") >= 0 }
      case "commander":
        return function (p, c, i) {
          var t = I.tipoEN[i]
          return (t.indexOf("legendary") >= 0 && (t.indexOf("creature") >= 0 || (t.indexOf("vehicle") >= 0 && false))) || I.textoEN[i].indexOf("can be your commander") >= 0
        }
      case "reserved":
        return bandera("rl")
      case "reprint":
        return bandera("rp")
      case "firstprint":
        return function (p, c) { return c._flags.indexOf("rp") < 0 }
      case "fullart":
        return bandera("fa")
      case "borderless":
        return function (p, c) { return c.b === "borderless" }
      case "showcase":
        return bandera("sc")
      case "extendedart":
        return bandera("ea")
      case "textless":
        return bandera("tl")
      case "promo":
        return bandera("pr")
      case "gamechanger":
        return bandera("gc")
      case "variation":
        return bandera("va")
      case "dfc":
        return function (p, c) { return /^(transform|modal_dfc|reversible_card|double_faced_token|meld)$/.test(c.lay || "") }
      case "mdfc":
        return function (p, c) { return c.lay === "modal_dfc" }
      case "split":
        return function (p, c) { return c.lay === "split" }
      case "adventure":
        return function (p, c) { return c.lay === "adventure" }
      case "spell":
        return function (p, c, i) { return !/\bland\b/.test(I.tipoEN[i]) }
      case "permanent":
        return function (p, c, i) { return /\b(creature|artifact|enchantment|land|planeswalker|battle)\b/.test(I.tipoEN[i]) }
      case "historic":
        return function (p, c, i) { return /\b(legendary|artifact|saga)\b/.test(I.tipoEN[i]) }
      case "vanilla":
        return function (p, c, i) { return hayTextos && /\bcreature\b/.test(I.tipoEN[i]) && !c.x }
      case "multicolor":
        return function (p, c) { return bits(c._cm) >= 2 }
      case "monocolor":
        return function (p, c) { return bits(c._cm) === 1 }
      case "colorless":
        return function (p, c) { return c._cm === 0 }
      case "token":
        return function (p, c, i) { return c.lay === "token" || /\btoken\b/.test(I.tipoEN[i]) }
      case "basic":
        return function (p, c, i) { return /\bbasic\b/.test(I.tipoEN[i]) && /\bland\b/.test(I.tipoEN[i]) }
    }
    return null
  }

  function simbolos(v) {
    var s = String(v).toUpperCase(), out = [], m
    var re = /\{([^}]+)\}|(\d+)|([WUBRGCXSE])/g
    while ((m = re.exec(s))) out.push("{" + (m[1] || m[2] || m[3]) + "}")
    return out
  }

  var STATS = {
    fuerza: "fuerza", fue: "fuerza", pow: "fuerza", power: "fuerza",
    resistencia: "resistencia", res: "resistencia", tou: "resistencia", toughness: "resistencia",
    lealtad: "lealtad", loy: "lealtad", loyalty: "lealtad", mv: "mv", cmc: "mv", vm: "mv", manavalue: "mv",
  }
  var LEER_STAT = {
    fuerza: function (c) { return parseNum(c.p) },
    resistencia: function (c) { return parseNum(c.to) },
    lealtad: function (c) { return parseNum(c.l) },
    mv: function (c) { return c.v },
  }

  function crearPredicado(f) {
    var v = f.valor, vn = norm(v), vc = vn.replace(/ /g, ""), op = f.op
    var r = null
    switch (f.clave) {
      case "nombre":
        r = function (p, c, i) {
          return I.nombresNorm[i].some(function (n) { return n.indexOf(vn) >= 0 })
        }
        break
      case "color":
      case "identidad":
        r = predColor(f.clave === "identidad", op, leerColores(vn))
        break
      case "tipo":
        r = predTipo(vn)
        break
      case "texto":
        if (vn)
          r = function (p, c, i) {
            return I.textoNorm[i].indexOf(vn) >= 0
          }
        break
      case "mv":
      case "fuerza":
      case "resistencia":
      case "lealtad":
        var propia = LEER_STAT[f.clave], otra = STATS[vc]
        if (otra && otra !== f.clave) {
          // comparar dos características: fuerza>resistencia, mv<fuerza…
          var ajena = LEER_STAT[otra]
          r = function (p, c) {
            return comparar(propia(c), op, ajena(c))
          }
        } else
          r = predNumero(function (p, c) { return propia(c) }, op, v)
        break
      case "rareza":
        var ra = M.rarezaAlias[vc]
        if (ra) {
          var rv = M.ordenRareza[ra]
          r = function (p, c) {
            var x = M.ordenRareza[c.r]
            return op === ":" ? c.r === ra : comparar(x, op, rv)
          }
        }
        break
      case "set":
        if (vc)
          r = function (p, c) {
            return c.s === vc || (vn.length >= 3 && (I.setNorm[c.s] || "").indexOf(vn) >= 0)
          }
        break
      case "numero":
        r = function (p, c) { return String(c.cn).toLowerCase() === v.toLowerCase() }
        break
      case "formato":
      case "prohibida":
      case "restringida":
        var fk = M.formatoAlias[vc] || vc, fi = D.formatos.indexOf(fk)
        if (fi >= 0) {
          var esperado = f.clave === "formato" ? "lr" : f.clave === "prohibida" ? "b" : "r"
          r = function (p, c) {
            return esperado.indexOf(c.lg.charAt(fi)) >= 0
          }
        }
        break
      case "artista":
        if (vn)
          r = function (p, c) {
            return norm(c.a).indexOf(vn) >= 0
          }
        break
      case "clave":
        var en = M.clavesES[vc] || vn
        if (en)
          r = function (p, c) {
            for (var k = 0; k < (c.k || []).length; k++) {
              var kk = c.k[k].toLowerCase()
              if (kk === en || kk.lastIndexOf(en, 0) === 0) return true
            }
            return false
          }
        break
      case "es":
      case "noes":
        r = predEs(M.esAlias[vc] || vc)
        if (r && f.clave === "noes") {
          var base = r
          r = function (p, c, i) {
            return !base(p, c, i)
          }
        }
        break
      case "idioma":
        var lg = M.idiomaAlias[vc] || vc
        r = function (p) { return p.lg === lg }
        break
      case "usd":
        r = predNumero(function (p) { return p.u }, op, v)
        break
      case "precio":
        r = predNumero(function (p) { return precioVenta(p) }, op, v)
        break
      case "anio":
        r = predNumero(function (p, c) { return c.y ? +c.y.slice(0, 4) : null }, op, v)
        break
      case "fecha":
        if (/^\d{4}(-\d{2}){0,2}$/.test(v))
          r = function (p, c) {
            var y = (c.y || "").slice(0, v.length)
            if (!y) return false
            switch (op) {
              case ">": return y > v
              case ">=": return y >= v
              case "<": return y < v
              case "<=": return y <= v
              case "!=": return y !== v
              default: return y === v
            }
          }
        break
      case "stock":
        r = predNumero(function (p) { return p.q }, op, v)
        break
      case "produce":
        var info = leerColores(vn), letras = ""
        if (vc === "c" || vc === "incoloro") letras = "C"
        else if (info && info.mask) M.ordenColores.forEach(function (k) { if (info.mask & BIT[k]) letras += k })
        else if (/^[wubrgc]+$/.test(vc)) letras = vc.toUpperCase()
        if (letras)
          r = function (p, c) {
            var pm = c.pm || ""
            for (var k = 0; k < letras.length; k++) if (pm.indexOf(letras[k]) < 0) return false
            return true
          }
        break
      case "mana":
        if (/^\d+$/.test(vc)) {
          r = predNumero(function (p, c) { return c.v }, op, v)
          break
        }
        var sims = simbolos(v)
        if (sims.length)
          r = function (p, c) {
            var m = (c.m || "").toUpperCase()
            var cuenta = {}
            for (var k = 0; k < sims.length; k++) {
              var s = sims[k]
              cuenta[s] = (cuenta[s] || 0) + 1
              if (m.split(s).length - 1 < cuenta[s]) return false
            }
            return true
          }
        break
      case "marco":
        var fr = { antiguo: "old", clasico: "old", viejo: "old", old: "old", moderno: "2003", nuevo: "2015", actual: "2015", futuro: "future", futurista: "future" }[vc] || vc
        r = function (p, c) {
          return fr === "old" ? c.fr === "1993" || c.fr === "1997" : c.fr === fr
        }
        break
      case "borde":
        var bo = M.bordeAlias[vc] || vc
        r = function (p, c) { return c.b === bo }
        break
      case "acabado":
        var ac = { normal: "n", nonfoil: "n", nofoil: "n", foil: "f", brillante: "f", etched: "e", grabado: "e" }[vc]
        if (ac) r = function (p) { return p.f === ac }
        break
      case "condicion":
        var cd = vc.toUpperCase()
        r = function (p) { return p.cd === cd }
        break
    }
    if (!r) return null
    if (f.neg || (op === "!=" && /^(tipo|texto|set|artista|clave|idioma|nombre|formato|acabado|borde|marco)$/.test(f.clave))) {
      var orig = r
      r = function (p, c, i) {
        return !orig(p, c, i)
      }
    }
    return r
  }

  function listaColores(mask) {
    var n = M.ordenColores.filter(function (k) { return mask & BIT[k] }).map(function (k) { return M.colores[k].toLowerCase() })
    return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : n[0] || ""
  }
  var ES_ETIQUETA = {
    foil: "foil", nonfoil: "no foil", etched: "foil grabado", spell: "hechizo", permanent: "permanente", historic: "histórica",
    multicolor: "multicolor", monocolor: "monocolor", colorless: "incolora", mdfc: "doble cara modal", split: "dividida",
    adventure: "aventura", variation: "variación", textless: "sin texto",
  }
  var BORDE_ETIQUETA = { black: "negro", white: "blanco", borderless: "sin bordes", silver: "plateado", gold: "dorado", yellow: "amarillo" }

  function etiquetaValor(f) {
    var vn = norm(f.valor), vc = vn.replace(/ /g, "")
    switch (f.clave) {
      case "rareza":
        return M.rarezas[M.rarezaAlias[vc]] || f.valor
      case "formato":
      case "prohibida":
      case "restringida":
        return M.formatos[M.formatoAlias[vc] || vc] || f.valor
      case "idioma":
        return M.idiomas[M.idiomaAlias[vc] || vc] || f.valor
      case "set":
        return D && D.sets[vc] ? D.sets[vc].n : "“" + f.valor + "”"
      case "clave":
        var en = M.clavesES[vc]
        if (en) {
          for (var k in M.claves) if (k.toLowerCase() === en) return M.claves[k]
        }
        return f.valor
      case "color":
      case "identidad":
        var info = leerColores(vn)
        if (!info) return f.valor
        if (info.cuenta != null) return info.cuenta + (info.cuenta === 1 ? " color" : " colores")
        if (info.incoloro) return "incoloro"
        if (info.multi) return "multicolor"
        var lista = listaColores(info.mask)
        var nombre = M.combinaciones[vc] && vc.length > 2 && !/^(blanc|azul|negr|roj|verde|white|blue|black|red|green)/.test(vc)
        return nombre ? vc.charAt(0).toUpperCase() + vc.slice(1) + " (" + lista + ")" : lista
      case "produce":
        if (vc === "c" || vc === "incoloro") return "maná incoloro"
        var pi = leerColores(vn)
        return pi && pi.mask ? listaColores(pi.mask) : f.valor
      case "es":
      case "noes":
        var e = M.esAlias[vc] || vc
        var x = M.especiales.filter(function (z) { return z[0] === e })[0]
        return x ? x[1].toLowerCase() : ES_ETIQUETA[e] || f.valor
      case "borde":
        return BORDE_ETIQUETA[M.bordeAlias[vc] || vc] || f.valor
      case "marco":
        return M.marcos[vc] || f.valor
      case "acabado":
        var ac = { normal: "n", nonfoil: "n", nofoil: "n", foil: "f", brillante: "f", etched: "e", grabado: "e" }[vc]
        return ac ? M.acabados[ac] : f.valor
      case "condicion":
        return M.condiciones[vc.toUpperCase()] ? M.condiciones[vc.toUpperCase()] + " (" + vc.toUpperCase() + ")" : f.valor
      case "mv":
      case "fuerza":
      case "resistencia":
      case "lealtad":
        var otra = STATS[vc]
        return otra && otra !== f.clave ? NOMBRE_CLAVE[otra].toLowerCase() : f.valor
    }
    return f.valor
  }

  // Analiza el texto del buscador → { grupos: [{texto, frases, excluir, filtros}], chips, invalidos }
  function analizar(q) {
    var partes = trocear(q || "")
    var grupos = [], g = nuevo(), chips = [], invalidos = []
    function nuevo() {
      return { libre: [], frases: [], excluir: [], filtros: [] }
    }
    partes.forEach(function (t) {
      if (t.tipo === "or") {
        grupos.push(g)
        g = nuevo()
        return
      }
      if (t.tipo === "palabra") g.libre.push(t.valor)
      else if (t.tipo === "invalido") invalidos.push(t.raw)
      else if (t.tipo === "frase") {
        if (t.neg) g.excluir.push(norm(t.valor))
        else g.frases.push(norm(t.valor))
        chips.push({ raw: t.raw, texto: (t.neg ? "Sin " : "Frase ") + "“" + t.valor + "”" })
      } else if (t.tipo === "excluir") {
        g.excluir.push(norm(t.valor))
        chips.push({ raw: t.raw, texto: "Sin “" + t.valor + "”" })
      } else if (t.tipo === "filtro") {
        var pred = crearPredicado(t)
        if (pred) {
          g.filtros.push(pred)
          var opTxt = t.op === ":" || t.op === "=" ? ": " : " " + t.op.replace(">=", "≥").replace("<=", "≤").replace("!=", "≠") + " "
          chips.push({ raw: t.raw, texto: (t.neg ? "No · " : "") + NOMBRE_CLAVE[t.clave] + opTxt + etiquetaValor(t) })
        } else {
          invalidos.push(t.raw)
        }
      }
    })
    grupos.push(g)
    grupos.forEach(function (gr) {
      gr.texto = gr.libre.join(" ")
    })
    return { grupos: grupos, chips: chips, invalidos: invalidos, vacio: !partes.length }
  }

  /* ---------------------------------------------- filtros del panel */

  function filtrosPanel(e) {
    var preds = []
    if (!e) return preds
    if (e.colores && e.colores.length) {
      var incol = e.colores.indexOf("C") >= 0
      var m = mascara(e.colores.filter(function (x) { return x !== "C" }).join(""))
      var ident = e.campoColor === "id"
      preds.push(function (p, c) {
        var cm = ident ? c._im : c._cm
        if (incol && !m) return cm === 0
        var ok
        if (e.modoColor === "exacto") ok = cm === m
        else if (e.modoColor === "maximo") ok = (cm & ~m) === 0
        else ok = m ? (cm & m) !== 0 : false // "incluye": tiene alguno de los colores elegidos
        if (e.modoColor === "todos") ok = (cm & m) === m
        return ok || (incol && cm === 0)
      })
    }
    if (e.multicolor) preds.push(function (p, c) { return bits(c._cm) >= 2 })
    if (e.tipos && e.tipos.length)
      preds.push(function (p, c, i) {
        var t = I.tipoToks[i]
        return e.tipos.some(function (x) { return t.has(x) })
      })
    if (e.supertipos && e.supertipos.length)
      preds.push(function (p, c, i) {
        var t = I.tipoToks[i]
        return e.supertipos.every(function (x) { return t.has(x) })
      })
    if (e.subtipo && norm(e.subtipo)) {
      var pt = predTipo(norm(e.subtipo))
      if (pt) preds.push(pt)
    }
    if (e.rarezas && e.rarezas.length) preds.push(function (p, c) { return e.rarezas.indexOf(c.r) >= 0 })
    if (e.mvs && e.mvs.length)
      preds.push(function (p, c) {
        var v = Math.floor(c.v || 0)
        return e.mvs.some(function (n) { return n >= 7 ? v >= 7 : v === n })
      })
    if (e.mvMin != null) preds.push(function (p, c) { return c.v >= e.mvMin })
    if (e.mvMax != null) preds.push(function (p, c) { return c.v <= e.mvMax })
    if (e.sets && e.sets.length) preds.push(function (p, c) { return e.sets.indexOf(c.s) >= 0 })
    if (e.formato) {
      var fi = D.formatos.indexOf(e.formato)
      if (fi >= 0) preds.push(function (p, c) { return "lr".indexOf(c.lg.charAt(fi)) >= 0 })
    }
    function rango(min, max, get) {
      if (min != null) preds.push(function (p, c) { var x = get(p, c); return x != null && x >= min })
      if (max != null) preds.push(function (p, c) { var x = get(p, c); return x != null && x <= max })
    }
    rango(e.fuerzaMin, e.fuerzaMax, function (p, c) { return parseNum(c.p) })
    rango(e.resMin, e.resMax, function (p, c) { return parseNum(c.to) })
    rango(e.precioMin, e.precioMax, function (p) { return precioVenta(p) })
    rango(e.anioMin, e.anioMax, function (p, c) { return c.y ? +c.y.slice(0, 4) : null })
    if (e.claves && e.claves.length)
      preds.push(function (p, c) {
        var ks = (c.k || []).map(function (k) { return k.toLowerCase() })
        return e.claves.every(function (k) { return ks.indexOf(k) >= 0 })
      })
    if (e.acabados && e.acabados.length) preds.push(function (p) { return e.acabados.indexOf(p.f) >= 0 })
    if (e.idiomas && e.idiomas.length) preds.push(function (p) { return e.idiomas.indexOf(p.lg) >= 0 })
    if (e.artista && norm(e.artista)) {
      var an = norm(e.artista)
      preds.push(function (p, c) { return norm(c.a).indexOf(an) >= 0 })
    }
    if (e.texto && norm(e.texto)) {
      var tn = norm(e.texto)
      preds.push(function (p, c, i) { return I.textoNorm[i].indexOf(tn) >= 0 })
    }
    ;(e.especiales || []).forEach(function (k) {
      var pr = predEs(k)
      if (pr) preds.push(pr)
    })
    if (e.produce && e.produce.length)
      preds.push(function (p, c) {
        var pm = c.pm || ""
        return e.produce.every(function (x) { return pm.indexOf(x) >= 0 })
      })
    if (e.bordes && e.bordes.length) preds.push(function (p, c) { return e.bordes.indexOf(c.b) >= 0 })
    if (e.marcos && e.marcos.length) preds.push(function (p, c) { return e.marcos.indexOf(c.fr) >= 0 })
    if (e.stockMin) preds.push(function (p) { return p.q >= e.stockMin })
    return preds
  }

  /* --------------------------------------------------------- ejecutar */

  // Devuelve [{i: índice de producto, s: puntuación, d: dónde coincidió}]
  function ejecutar(analisis, estadoPanel) {
    var P = D.productos, C = D.cartas
    var panel = filtrosPanel(estadoPanel)
    // el catálogo completo, sin buscar ni filtrar, no necesita las palabras
    if (panel.length || analisis.grupos.some(function (g) { return g.texto || g.filtros.length || g.frases.length || g.excluir.length })) indexar()
    var grupos = analisis.grupos.map(function (g) {
      return { g: g, sc: g.texto ? puntuarTexto(g.texto) : null }
    })
    var out = []
    for (var i = 0; i < P.length; i++) {
      var p = P[i], ci = p.c, c = C[ci], ok = true, k
      for (k = 0; k < panel.length; k++)
        if (!panel[k](p, c, ci)) {
          ok = false
          break
        }
      if (!ok) continue
      var mejor = -1, donde = 0
      for (var gi = 0; gi < grupos.length; gi++) {
        var G = grupos[gi].g, sc = grupos[gi].sc, s = 0
        if (sc) {
          s = sc.puntos[ci]
          if (!s) continue
        }
        var pasa = true
        for (k = 0; k < G.filtros.length; k++)
          if (!G.filtros[k](p, c, ci)) {
            pasa = false
            break
          }
        if (!pasa) continue
        for (k = 0; k < G.frases.length; k++) {
          var fr = G.frases[k]
          if (!I.nombresNorm[ci].some(function (n) { return n.indexOf(fr) >= 0 }) && I.textoNorm[ci].indexOf(fr) < 0) {
            pasa = false
            break
          }
        }
        if (!pasa) continue
        for (k = 0; k < G.excluir.length; k++) {
          var ex = G.excluir[k]
          if (I.nombresNorm[ci].some(function (n) { return n.indexOf(ex) >= 0 })) {
            pasa = false
            break
          }
        }
        if (!pasa) continue
        if (s > mejor || mejor < 0) {
          mejor = s
          donde = sc ? sc.donde[ci] : 0
        }
      }
      if (mejor < 0) continue
      out.push({ i: i, s: mejor, d: donde })
    }
    return out
  }

  // Sugerencias para el autocompletado: cartas distintas con mejor coincidencia de nombre
  function autocompletar(q, max) {
    var a = analizar(q)
    var g = a.grupos[0]
    if (!g || !g.texto || norm(g.texto).length < 2) return []
    var sc = puntuarTexto(g.texto)
    if (!sc) return []
    var cand = []
    for (var i = 0; i < D.cartas.length; i++) if (sc.puntos[i] && sc.donde[i] === 1) cand.push(i)
    cand.sort(function (x, y) {
      return sc.puntos[y] - sc.puntos[x] || (D.cartas[x].er || 1e9) - (D.cartas[y].er || 1e9)
    })
    var vistos = new Set(), out = []
    for (var k = 0; k < cand.length && out.length < (max || 8); k++) {
      var g2 = D.cartas[cand[k]]._g
      if (vistos.has(g2)) continue
      vistos.add(g2)
      out.push({ carta: cand[k], s: sc.puntos[cand[k]], productos: I.impresiones[g2] })
    }
    return out
  }

  root.AC_BUSQUEDA = {
    norm: norm, fon: fon, dist: dist, tokens: tokens, numero: numero,
    iniciar: iniciar, ponerTextos: ponerTextos, analizar: analizar, ejecutar: ejecutar, autocompletar: autocompletar,
    sugerencias: sugerencias, puntuarTexto: puntuarTexto, concepto: concepto,
    idioma: idioma, porEspanol: porEspanol,
    // indexa y arma el vocabulario de a poco (ver indexar); devuelve true cuando no falta nada por ahora. El
    // vocabulario espera a los textos, para no armarlo dos veces
    preparar: function (quedaTiempo) { return indexar(quedaTiempo) && (!conTextos || prepararVoces(quedaTiempo)) },
    // los productos de la misma carta en todas sus impresiones
    impresiones: function (c) { return I.impresiones[c._g].slice() },
  }
})(typeof window !== "undefined" ? window : globalThis)
