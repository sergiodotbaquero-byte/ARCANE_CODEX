/* Arcane Codex — la tienda: catálogo, buscador, filtros, ficha de carta, carrito,
   destacadas, ediciones y piezas visuales (paletas por color de maná, tema claro/oscuro). */
(function () {
  "use strict"

  var CFG = window.AC_CONFIG || {}
  var M = window.AC_MTG
  var D = window.AC_DATA
  var B = window.AC_BUSQUEDA
  var V = window.AC_VISUAL
  var esc = V.esc
  var raiz = document.getElementById("raiz")
  function $(s, r) {
    return (r || document).querySelector(s)
  }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s))
  }
  var almacen = {
    leer: function (k, d) {
      try {
        var v = localStorage.getItem(k)
        return v == null ? d : JSON.parse(v)
      } catch (e) {
        return d
      }
    },
    guardar: function (k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v))
      } catch (e) {}
    },
  }
  function debounce(fn, ms) {
    var t
    return function () {
      var a = arguments, self = this
      clearTimeout(t)
      t = setTimeout(function () {
        fn.apply(self, a)
      }, ms)
    }
  }

  /* ============================================================ paletas */

  var PALETAS = [
    { id: "W", nombre: "Llanura", color: "blanco", accent: "#946000", frame: "#f1d27e", colors: ["#f2a900", "#e08e00", "#ffc23a", "#ffd76b", "#ffe9a8", "#fff6d6", "#f7b733", "#ffcf4d", "#c98200", "#ffdf8c", "#ff9f1c", "#fff1c1"] },
    { id: "U", nombre: "Isla", color: "azul", accent: "#2233ff", frame: "#8d9cff", colors: ["#2f47ff", "#1a2cff", "#3d63ff", "#1e88ff", "#27b4f5", "#12d0ff", "#1fe3c0", "#41ef96", "#7f93ff", "#b5c3ff", "#dfe6ff", "#0f1fc4", "#5a46ff"] },
    { id: "B", nombre: "Pantano", color: "negro", accent: "#6a22ff", frame: "#c3a8ff", colors: ["#6f3cff", "#4b1fd6", "#8f5bff", "#c04dff", "#ff4fd2", "#ff8ad9", "#3d6bff", "#b8a4ff", "#ead9ff", "#2a118f", "#ff6f91", "#7cd3ff"] },
    { id: "R", nombre: "Montaña", color: "rojo", accent: "#e23d00", frame: "#ffb48c", colors: ["#ff5a1f", "#e23d00", "#ff7a00", "#ffa400", "#ffd23f", "#ff3d6e", "#ff8f6b", "#ffe08a", "#fff1cc", "#b52a00", "#ff5fa2", "#ffc2a1"] },
    { id: "G", nombre: "Bosque", color: "verde", accent: "#00876a", frame: "#86dcc2", colors: ["#00a884", "#007a63", "#00c49a", "#25e0a7", "#7ef5c4", "#00b3c7", "#1f8fff", "#a8f0d8", "#d9fff1", "#00594a", "#5be37f", "#c6f86a"] },
  ]
  var paleta = PALETAS.filter(function (p) { return p.id === almacen.leer("ac-paleta", "U") })[0] || PALETAS[1]
  var campos = []
  var alCambiarPaleta = []

  function aplicarPaleta(p, guardar) {
    paleta = p
    raiz.style.setProperty("--ac-accent", p.accent)
    raiz.style.setProperty("--ac-frame", p.frame)
    campos.forEach(function (f) { f.colores(p.colors) })
    $$("[data-paletas] .ac-sw").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.id === p.id)) })
    var meta = $('meta[name="theme-color"]')
    if (meta) meta.content = p.accent
    alCambiarPaleta.forEach(function (fn) { fn() })
    if (guardar) almacen.guardar("ac-paleta", p.id)
  }
  $$("[data-paletas]").forEach(function (cont) {
    cont.innerHTML = PALETAS.map(function (p) {
      return '<button type="button" role="radio" class="ac-sw" data-id="' + p.id + '" aria-checked="false" aria-label="Paleta ' + p.nombre + " (" + p.color + ')" title="' + p.nombre + '" style="background:conic-gradient(' + [p.colors[1], p.colors[4], p.colors[6], p.colors[1]].join(",") + ')"></button>'
    }).join("")
    cont.addEventListener("click", function (e) {
      var b = e.target.closest(".ac-sw")
      if (b) aplicarPaleta(PALETAS.filter(function (p) { return p.id === b.dataset.id })[0], true)
    })
  })

  /* =============================================================== tema */

  function iconoTema(oscuro) {
    return oscuro
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg>'
  }
  var mqOscuro = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null
  function aplicarTema(t) {
    raiz.dataset.theme = t
    document.documentElement.style.colorScheme = t
    document.body.style.background = t === "dark" ? "#060821" : "#ffffff"
    $$("[data-tema]").forEach(function (b) {
      b.innerHTML = iconoTema(t === "dark")
      b.setAttribute("aria-label", t === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro")
    })
  }
  var temaElegido = almacen.leer("ac-tema", null)
  aplicarTema(temaElegido || (mqOscuro && mqOscuro.matches ? "dark" : "light"))
  if (mqOscuro && mqOscuro.addEventListener)
    mqOscuro.addEventListener("change", function () {
      if (!temaElegido) aplicarTema(mqOscuro.matches ? "dark" : "light")
    })
  $$("[data-tema]").forEach(function (b) {
    b.addEventListener("click", function () {
      temaElegido = raiz.dataset.theme === "dark" ? "light" : "dark"
      almacen.guardar("ac-tema", temaElegido)
      aplicarTema(temaElegido)
    })
  })

  /* ====================================================== piezas fijas */

  $$("[data-logo]").forEach(function (el) {
    el.outerHTML = V.logo({
      tam: +el.dataset.logo,
      seguir: el.hasAttribute("data-seguir"),
      color: el.hasAttribute("data-color"),
      titulo: el.dataset.titulo,
      hueco: el.dataset.hueco,
    })
  })
  function asterisco(t) {
    return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/></svg>'
  }
  $$("[data-asterisco]").forEach(function (el) {
    var b = document.createElement("button")
    b.type = "button"
    b.className = "ac-ast"
    b.tabIndex = -1
    b.setAttribute("aria-label", "Girar")
    b.innerHTML = asterisco(el.dataset.asterisco)
    var vueltas = 0
    b.addEventListener("click", function () {
      vueltas++
      b.style.transform = "rotate(" + vueltas * 120 + "deg)"
    })
    el.replaceWith(b)
  })
  // gemas en la órbita del inicio
  ;(function () {
    var g = $("#orbitaGemas g")
    if (!g) return
    var html = '<circle cx="50" cy="1" r="1.4" fill="var(--mana-U)"/>'
    for (var i = 0; i < 14; i++) {
      var a = Math.PI * 0.62 + i * 0.075
      html += '<circle cx="' + (50 + Math.cos(a) * 44).toFixed(2) + '" cy="' + (50 + Math.sin(a) * 44).toFixed(2) + '" r="' + (0.35 + (14 - i) * 0.06).toFixed(2) + '" fill="var(--mana-' + "WUBRG"[i % 5] + ')" opacity="' + (0.4 + (14 - i) / 28).toFixed(2) + '"/>'
    }
    g.insertAdjacentHTML("beforeend", html)
  })()

  // cintas con texto
  $$('[data-cinta="texto"]').forEach(function (el) {
    el.innerHTML = V.marquesina(el.dataset.texto, { grande: el.hasAttribute("data-grande"), reversa: el.hasAttribute("data-reversa"), duracion: el.hasAttribute("data-grande") ? 30 : 22 })
  })
  $("#tarjetaCinta").innerHTML = V.marquesina("arcane codex", { duracion: 18 })

  // las cintas se inclinan con el puntero
  var escenario = $("#escenario")
  if (escenario && !V.reducido) {
    escenario.addEventListener("pointermove", function (e) {
      var r = escenario.getBoundingClientRect()
      escenario.style.setProperty("--mx", (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3))
      escenario.style.setProperty("--my", (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3))
    })
    escenario.addEventListener("pointerleave", function () {
      escenario.style.setProperty("--mx", "0")
      escenario.style.setProperty("--my", "0")
    })
  }

  /* ========================================================== burbujas */

  var FUENTE = getComputedStyle(raiz).getPropertyValue("--ac-display").trim() || "Poppins, sans-serif"
  var shell = $("#shell")
  var ancho = shell.clientWidth >= 640
  var explotadas = 0
  function alExplotar() {
    explotadas++
    $("#explotadas").textContent = explotadas + (explotadas === 1 ? " explotada" : " explotadas")
  }
  function mascaraMarca() {
    return { tipo: "texto", texto: "Arcane", fuente: FUENTE, ajuste: ancho ? 0.9 : 1.04, x: ancho ? -0.025 : -0.03, base: 0.8 }
  }
  function mascaraBanda() {
    return { tipo: "logo", cx: ancho ? 0.5 : 0.66, cy: 0.5, tam: 0.92, barra: ancho }
  }
  var fMarca = new V.CampoBurbujas($("#marca"), { seed: 102, colores: paleta.colors, densidad: 2, escala: 0.4, mascara: mascaraMarca(), alExplotar: alExplotar })
  var fBanda = new V.CampoBurbujas($("#banda"), { seed: 103, colores: paleta.colors, densidad: 2, escala: 0.42, mascara: mascaraBanda(), alExplotar: alExplotar })
  campos.push(fMarca, fBanda)
  $$('[data-cinta="burbujas"]').forEach(function (el, i) {
    campos.push(new V.CampoBurbujas(el, { seed: 104 + i, colores: paleta.colors, densidad: 1.8, escala: 0.7, interactivo: false }))
  })
  campos.push(new V.CampoBurbujas($("#bandaPie"), { seed: 106, colores: paleta.colors, densidad: 2, escala: 0.5, mascara: { tipo: "logo", cx: 0.52, cy: 0.88, tam: 1.9 }, alExplotar: alExplotar }))
  campos.push(new V.CampoBurbujas($("#carritoCabeza"), { seed: 107, colores: paleta.colors, densidad: 1.6, escala: 0.6 }))

  function ajustarAncho() {
    $$("[data-solo-ancho]").forEach(function (el) { el.hidden = !ancho })
    $$("[data-solo-angosto]").forEach(function (el) { el.hidden = ancho })
  }
  ajustarAncho()
  if (typeof ResizeObserver === "function")
    new ResizeObserver(function () {
      var a = shell.clientWidth >= 640
      if (a === ancho) return
      ancho = a
      fMarca.mascara(mascaraMarca())
      fBanda.mascara(mascaraBanda())
      ajustarAncho()
    }).observe(shell)

  /* ========================================================= navegación */

  var menuBtn = $("#btnMenu"), menu = $("#menuMovil")
  function cerrarMenu() {
    menu.hidden = true
    menuBtn.setAttribute("aria-expanded", "false")
    menuBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 5h11M2.5 11h11"/></svg>'
  }
  menuBtn.addEventListener("click", function () {
    var abrir = menu.hidden
    menu.hidden = !abrir
    menuBtn.setAttribute("aria-expanded", String(abrir))
    menuBtn.innerHTML = abrir
      ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 5h11M2.5 11h11"/></svg>'
  })
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-ir]")
    if (a) cerrarMenu()
  })
  if (typeof IntersectionObserver === "function") {
    var ioNav = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return
          var s = e.target.dataset.seccion
          $$(".ac-link[data-ir]").forEach(function (l) {
            if (l.dataset.ir === s) l.setAttribute("aria-current", "true")
            else l.removeAttribute("aria-current")
          })
        })
      },
      { rootMargin: "-40% 0px -55% 0px" },
    )
    $$("[data-seccion]").forEach(function (s) { ioNav.observe(s) })
  }

  aplicarPaleta(paleta, false)
  V.revelar()

  // imágenes que no cargan (íconos de ediciones muy nuevas, cartas sin imagen): se ocultan en vez de mostrarse rotas
  document.addEventListener(
    "error",
    function (e) {
      var t = e.target
      if (t && t.tagName === "IMG") t.style.visibility = "hidden"
    },
    true,
  )

  /* ===================================================================
     A partir de aquí todo depende del inventario (data/inventario.js)
     =================================================================== */
  if (!D || !D.productos || !D.cartas) {
    $("#conteo").textContent = "Falta el inventario"
    var v0 = $("#vacio")
    v0.hidden = false
    v0.innerHTML = "<h3>No encontré el inventario.</h3><p>Genera <code>data/inventario.js</code> ejecutando <code>python scripts/construir_inventario.py</code> en la carpeta del proyecto.</p>"
    return
  }

  var P = D.productos, C = D.cartas, SETS = D.sets || {}

  /* ------------------------------------------------------------ precios */

  var formato = (function () {
    var dec = /^(COP|CLP|JPY|KRW|PYG|VND)$/.test(CFG.moneda || "USD") ? 0 : 2
    try {
      var nf = new Intl.NumberFormat(CFG.locale || "es-CO", { style: "currency", currency: CFG.moneda || "USD", minimumFractionDigits: 0, maximumFractionDigits: dec })
      return function (v) { return nf.format(v) }
    } catch (e) {
      return function (v) { return "$" + Math.round(v).toLocaleString("es-CO") }
    }
  })()
  function calcularPrecio(p) {
    var c = C[p.c], min = (CFG.minimos && CFG.minimos[c.r]) || 0, v = 0
    if (p.u != null) {
      v = p.u * (CFG.moneda === "USD" ? 1 : CFG.tasaUSD || 1) * (CFG.margen || 1)
      if (p.f !== "n") v *= CFG.recargoFoil || 1
    }
    v = Math.max(v, min)
    if (CFG.redondeo) v = Math.ceil(v / CFG.redondeo - 1e-9) * CFG.redondeo
    return v
  }
  var porClave = {}
  P.forEach(function (p, i) {
    p.k = C[p.c].id + "|" + p.f + "|" + p.cd + "|" + p.lg
    p.$ = calcularPrecio(p)
    porClave[p.k] = i
  })

  B.iniciar(D, { precio: function (p) { return p.$ } })

  /* ------------------------------------------------- utilidades de carta */

  var idiomaNombres = almacen.leer("ac-nombres", "es") === "en" ? "en" : "es"
  function nombre(c) {
    if (idiomaNombres === "es" && c.es && c.es[0]) return c.es[0]
    return c.n
  }
  function subnombre(c) {
    var n = nombre(c)
    if (n !== c.n) return c.n
    if (c.es && c.es[0] && c.es[0] !== c.n) return c.es[0]
    return ""
  }
  function imagen(c, tam, cara) {
    if (!c.img) return ""
    var id = c.id
    return "https://cards.scryfall.io/" + tam + "/" + (cara || "front") + "/" + id[0] + "/" + id[1] + "/" + id + ".jpg"
  }
  function iconoSet(code) {
    var s = SETS[code]
    return s && s.i ? s.i : ""
  }
  function nombreSet(code) {
    return SETS[code] ? SETS[code].n : String(code).toUpperCase()
  }
  function simbolo(s) {
    var limpio = s.replace(/\//g, "").toUpperCase()
    return '<img class="ac-ms" src="https://svgs.scryfall.io/card-symbols/' + encodeURIComponent(limpio) + '.svg" alt="{' + esc(s) + '}" loading="lazy">'
  }
  function conSimbolos(txt) {
    return esc(txt).replace(/\{([^}]+)\}/g, function (_, s) { return simbolo(s) })
  }
  function textoReglas(txt) {
    if (!txt) return ""
    return txt.split("\n//\n").map(function (cara) {
      return "<p>" + conSimbolos(cara).replace(/\(([^()]*)\)/g, "<i>($1)</i>") + "</p>"
    }).join("<hr>")
  }
  function marcador(c, tam) {
    return '<div class="ac-ph" style="background:' + V.burbujasCss(V.hashStr(c.id), paleta.colors, 20, 40) + '"><span>' + esc(nombre(c)) + "</span></div>"
  }
  function cantidadTxt(n) {
    return n + (n === 1 ? " copia" : " copias")
  }
  function cartasTxt(n) {
    return n.toLocaleString("es-CO") + (n === 1 ? " carta" : " cartas")
  }
  var MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"]
  function fechaLarga(iso) {
    if (!iso) return ""
    var d = new Date(iso)
    if (isNaN(d)) return iso
    return d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })
  }

  /* ---------------------------------------------------------- resumen */

  var total = 0, raras = 0, oracles = new Set(), foils = 0
  P.forEach(function (p) {
    total += p.q
    var c = C[p.c]
    oracles.add(c.o || c.id)
    if (c.r === "r" || c.r === "m") raras += p.q
    if (p.f !== "n") foils += p.q
  })
  var nSets = Object.keys(SETS).length
  $("#heroNumero").textContent = "#" + total
  $("#navNumero").textContent = "#" + total
  $("#escenarioNumero").textContent = oracles.size
  $("#credito").textContent = "Arcane Codex · Inventario del " + fechaLarga(D.generado)
  $("#catalogoTotal").textContent = cartasTxt(total) + " en stock"
  $("#catalogoFecha").textContent = "Actualizado " + fechaLarga(D.generado)
  $("#copy").textContent = "© " + new Date().getFullYear() + " Arcane Codex"
  var stats = [
    [total, "Cartas en stock"],
    [oracles.size, "Cartas distintas"],
    [nSets, "Ediciones"],
    [raras, "Raras y míticas"],
  ]
  var dl = $("#estadisticas")
  dl.innerHTML = stats.map(function (s) {
    return '<div class="ac-stat"><dt data-final="' + s[0] + '">0</dt><dd class="ac-mono">' + s[1] + "</dd></div>"
  }).join("")
  $("#mision").addEventListener("ac-visible", function () {
    $$("dt[data-final]", dl).forEach(function (el) { V.contar(el, +el.dataset.final) })
  })
  if ($("#mision").dataset.in === "true") $$("dt[data-final]", dl).forEach(function (el) { V.contar(el, +el.dataset.final) })

  /* ====================================================== estado y URL */

  function panelVacio() {
    return {
      colores: [], modoColor: "alguno", campoColor: "c", multicolor: false, tipos: [], supertipos: [], subtipo: "",
      rarezas: [], mvs: [], sets: [], formato: "", fuerzaMin: null, fuerzaMax: null, resMin: null, resMax: null,
      claves: [], acabados: [], idiomas: [], precioMin: null, precioMax: null, artista: "", texto: "",
      especiales: [], produce: [], bordes: [], marcos: [], anioMin: null, anioMax: null, stockMin: null,
    }
  }
  var estado = { q: "", orden: "relevancia", panel: panelVacio(), res: [], analisis: null, mostrados: 0 }
  try {
    var qs = new URLSearchParams(location.search)
    if (qs.get("q")) estado.q = qs.get("q")
    if (qs.get("orden")) estado.orden = qs.get("orden")
  } catch (e) {}

  var inputQ = $("#q"), inputInicio = $("#qInicio")
  inputQ.value = estado.q
  $("#orden").value = estado.orden

  /* =========================================================== catálogo */

  var grid = $("#grid"), vacio = $("#vacio"), masBtn = $("#masBtn"), conteo = $("#conteo")
  var PAG = CFG.porPagina || 48

  function popularidad(c) {
    return c.er || 1e9
  }
  function ordenar(r, analisis) {
    var hayTexto = analisis.grupos.some(function (g) { return g.texto })
    var nom = function (i) { return nombre(C[P[i].c]) }
    var porPrecio = function (x, y) { return P[y.i].$ - P[x.i].$ }
    var cmp
    switch (estado.orden) {
      case "precio-desc": cmp = porPrecio; break
      case "precio-asc": cmp = function (x, y) { return P[x.i].$ - P[y.i].$ }; break
      case "nombre": cmp = function (x, y) { return nom(x.i).localeCompare(nom(y.i), "es") }; break
      case "mv": cmp = function (x, y) { return C[P[x.i].c].v - C[P[y.i].c].v || nom(x.i).localeCompare(nom(y.i), "es") }; break
      case "rareza": cmp = function (x, y) { return M.ordenRareza[C[P[y.i].c].r] - M.ordenRareza[C[P[x.i].c].r] || porPrecio(x, y) }; break
      case "edicion": cmp = function (x, y) {
          var a = C[P[x.i].c], b = C[P[y.i].c]
          return (b.y || "").localeCompare(a.y || "") || a.s.localeCompare(b.s) || (parseInt(a.cn, 10) || 0) - (parseInt(b.cn, 10) || 0)
        }; break
      case "popularidad": cmp = function (x, y) { return popularidad(C[P[x.i].c]) - popularidad(C[P[y.i].c]) || porPrecio(x, y) }; break
      case "stock": cmp = function (x, y) { return P[y.i].q - P[x.i].q || porPrecio(x, y) }; break
      case "nuevas": cmp = function (x, y) { return (P[y.i].ad || "").localeCompare(P[x.i].ad || "") || porPrecio(x, y) }; break
      default:
        cmp = hayTexto
          ? function (x, y) { return y.s - x.s || popularidad(C[P[x.i].c]) - popularidad(C[P[y.i].c]) || porPrecio(x, y) }
          : porPrecio
    }
    if (hayTexto && estado.orden !== "relevancia") {
      // con texto buscado, las coincidencias por nombre van primero en cualquier orden
      var base = cmp
      cmp = function (x, y) { return (x.d === 1 ? 0 : 1) - (y.d === 1 ? 0 : 1) || base(x, y) }
    }
    r.sort(cmp)
  }

  function etiquetas(p, c, donde) {
    var t = []
    if (p.f === "f") t.push('<span class="ac-tag ac-tag-foil">Foil</span>')
    if (p.f === "e") t.push('<span class="ac-tag ac-tag-foil">Foil grabado</span>')
    if (p.lg !== "en") t.push('<span class="ac-tag" title="' + esc(M.idiomas[p.lg] || p.lg) + '">' + esc(p.lg.toUpperCase()) + "</span>")
    if (p.cd !== "NM") t.push('<span class="ac-tag" title="' + esc(M.condiciones[p.cd] || p.cd) + '">' + esc(p.cd) + "</span>")
    if (donde === 2) t.push('<span class="ac-tag ac-tag-match">en el tipo</span>')
    if (donde === 3) t.push('<span class="ac-tag ac-tag-match">en el texto</span>')
    if (donde === 4) t.push('<span class="ac-tag ac-tag-match">por su efecto</span>')
    return t.join("")
  }

  function tarjeta(i, k) {
    var p = P[i], c = C[p.c], n = nombre(c), sub = subnombre(c), src = imagen(c, "normal")
    var enCarrito = carrito[p.k] || 0
    var icono = iconoSet(c.s)
    return (
      '<article class="ac-tile" style="animation-delay:' + (k % 12) * 28 + 'ms">' +
      '<button type="button" class="ac-tile-img" data-ficha="' + i + '" data-foil="' + (p.f !== "n") + '" aria-label="Ver ficha de ' + esc(n) + '">' +
      (src ? '<img src="' + src + '" alt="" loading="lazy" decoding="async" width="244" height="340">' : marcador(c)) +
      "</button>" +
      '<div class="ac-tile-body">' +
      '<div class="ac-tile-top"><span class="ac-set" title="' + esc(nombreSet(c.s)) + '">' + (icono ? '<img src="' + icono + '" alt="" loading="lazy">' : "") + "<span>" + esc(c.s) + " · " + esc(c.cn) + '</span></span><span class="ac-rar" data-r="' + c.r + '" title="' + M.rarezas[c.r] + '"></span></div>' +
      '<h3 class="ac-tile-name"><button type="button" data-ficha="' + i + '">' + esc(n) + "</button></h3>" +
      (sub ? '<p class="ac-tile-sub">' + esc(sub) + "</p>" : "") +
      '<div class="ac-tags">' + etiquetas(p, c, estado.dondeDe ? estado.dondeDe[i] : 0) + "</div>" +
      '<div class="ac-tile-foot"><span class="ac-price">' + formato(p.$) + '</span><span class="ac-stock">' + cantidadTxt(p.q) + "</span>" +
      '<button type="button" class="ac-add" data-agregar="' + i + '" data-en-carrito="' + (enCarrito > 0) + '"' + (enCarrito >= p.q ? " disabled" : "") + ' aria-label="Agregar ' + esc(n) + ' al carrito">' + (enCarrito ? enCarrito + "/" + p.q : "+") + "</button></div>" +
      "</div></article>"
    )
  }

  function mostrarMas() {
    var desde = estado.mostrados, hasta = Math.min(estado.res.length, desde + PAG)
    var html = ""
    for (var k = desde; k < hasta; k++) html += tarjeta(estado.res[k].i, k)
    grid.insertAdjacentHTML("beforeend", html)
    estado.mostrados = hasta
    masBtn.hidden = hasta >= estado.res.length
    masBtn.textContent = "Cargar más (" + (estado.res.length - hasta).toLocaleString("es-CO") + ")"
  }

  function buscar() {
    var a = B.analizar(estado.q)
    var r = B.ejecutar(a, estado.panel)
    ordenar(r, a)
    estado.analisis = a
    estado.res = r
    estado.mostrados = 0
    estado.dondeDe = {}
    r.forEach(function (x) { if (x.d) estado.dondeDe[x.i] = x.d })
    grid.innerHTML = ""
    var copias = 0
    r.forEach(function (x) { copias += P[x.i].q })
    conteo.textContent = r.length
      ? r.length.toLocaleString("es-CO") + (r.length === 1 ? " resultado" : " resultados") + " · " + cartasTxt(copias)
      : "Sin resultados"
    $("#verResultados").textContent = "Ver " + r.length.toLocaleString("es-CO") + " resultados"
    interpretar(a, r)
    pintarActivos(a)
    if (r.length) {
      vacio.hidden = true
      mostrarMas()
    } else {
      masBtn.hidden = true
      pintarVacio(a)
    }
    $("#limpiarQ").hidden = !estado.q
    try {
      var url = new URL(location.href)
      if (estado.q) url.searchParams.set("q", estado.q)
      else url.searchParams.delete("q")
      if (estado.orden !== "relevancia") url.searchParams.set("orden", estado.orden)
      else url.searchParams.delete("orden")
      history.replaceState(null, "", url.pathname + url.search + url.hash)
    } catch (e) {}
  }

  function interpretar(a, r) {
    var el = $("#interpretacion"), g = a.grupos[0]
    if (!g || !g.texto || !r.length) {
      el.textContent = ""
      return
    }
    var nombreCoincide = 0, efecto = 0
    r.forEach(function (x) {
      if (x.d === 1) nombreCoincide++
      else if (x.d === 4) efecto++
    })
    var otras = r.length - nombreCoincide - efecto
    var con = B.concepto(g.texto)
    var partes = []
    if (otras) partes.push(otras + " por tipo o texto")
    if (efecto && con) partes.push(efecto + " que " + con.etiqueta)
    el.textContent = nombreCoincide
      ? "Buscando “" + g.texto + "” en nombres en español e inglés" + (partes.length ? " · también " + partes.join(" y ") : "")
      : efecto && con
        ? "Mostrando cartas que " + con.etiqueta + " (“" + g.texto + "”)" + (otras ? " · " + otras + " más por tipo o texto" : "")
        : "Ningún nombre coincide con “" + g.texto + "”: mostrando cartas que lo tienen en el tipo o el texto"
  }

  function pintarVacio(a) {
    var g = a.grupos[0], texto = g && g.texto
    var html = '<span data-asterisco-v></span><h3>No encontramos esa carta.</h3>'
    var sug = texto ? B.sugerencias(texto, 5) : []
    if (sug.length) {
      html += "<p>¿Quisiste decir…?</p><div class=\"ac-filters\">" + sug.map(function (s) {
        return '<button type="button" class="ac-filter" data-sugerencia="' + esc(s.n) + '">' + esc(s.n) + "</button>"
      }).join("") + "</div>"
    } else {
      html += "<p>Prueba con menos filtros o con otra forma de escribir el nombre.</p>"
    }
    if (a.invalidos.length) html += '<p class="ac-mini">No entendí: ' + a.invalidos.map(esc).join(", ") + " — revisa la sintaxis.</p>"
    var hayFiltros = cuentaPanel() > 0
    html += '<div class="ac-ctas">'
    if (hayFiltros) html += '<button type="button" class="ac-btn ac-btn-line" data-limpiar-filtros>Quitar filtros</button>'
    if (texto) html += '<button type="button" class="ac-btn ac-btn-solid" data-encargar="' + esc(texto) + '">Pedir que la consigamos</button>'
    html += "</div>"
    vacio.innerHTML = html
    vacio.hidden = false
  }

  var buscarPronto = debounce(buscar, 140)

  inputQ.addEventListener("input", function () {
    estado.q = inputQ.value
    buscarPronto()
  })
  $("#limpiarQ").addEventListener("click", function () {
    estado.q = ""
    inputQ.value = ""
    buscar()
    inputQ.focus()
  })
  $("#orden").addEventListener("change", function () {
    estado.orden = this.value
    buscar()
  })
  masBtn.addEventListener("click", mostrarMas)
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(
      function (es) {
        if (es[0].isIntersecting && estado.mostrados < estado.res.length && estado.mostrados > 0) mostrarMas()
      },
      { rootMargin: "700px 0px" },
    ).observe($("#centinela"))
  }

  // nombres en español / inglés
  function pintarIdiomaNombres() {
    $$("[data-idioma-nombres]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.idiomaNombres === idiomaNombres)) })
  }
  pintarIdiomaNombres()
  $$("[data-idioma-nombres]").forEach(function (b) {
    b.addEventListener("click", function () {
      idiomaNombres = b.dataset.idiomaNombres
      almacen.guardar("ac-nombres", idiomaNombres)
      pintarIdiomaNombres()
      buscar()
      pintarDestacadas()
      pintarCarrito()
    })
  })

  /* --------------------------------------------------------- ayuda */

  var EJEMPLOS = [
    ["esqueleto reensamblable", "Nombre en español (o inglés), aunque tenga errores"],
    ["contra hechiso", "Palabras separadas y faltas de ortografía"],
    ["t:criatura c:verde mv<=3", "Criaturas verdes de valor de maná 3 o menos"],
    ['o:"roba una carta"', "Texto de reglas en español o en inglés"],
    ["id:golgari f:commander", "Cabe en un mazo Golgari de Commander"],
    ["k:vuela fue>=4", "Con la habilidad vuela y fuerza 4 o más"],
    ["r>=rara año>=2020", "Raras y míticas impresas desde 2020"],
    ["es:foil precio<10000", "Foils por menos de $10.000"],
    ["-t:tierra c:m", "Multicolores que no sean tierras"],
    ["t:dragon or t:angel", "Una cosa u otra"],
    ["es:comandante", "Pueden ser tu comandante"],
    ['a:"john avon"', "Por ilustrador"],
    ["lang:es", "Cartas físicas impresas en español"],
    ["e:fdn r:mitica", "Míticas de una edición (código o nombre)"],
    ["produce:g t:tierra", "Tierras que producen maná verde"],
    ["no:reimpresion", "Primeras impresiones"],
  ]
  var CLAVES_AYUDA = [
    ["c: color:", "color (W U B R G, blanco, azul, golgari…)"], ["id: identidad:", "identidad de color (Commander)"],
    ["t: tipo:", "tipo o subtipo, en español o inglés"], ["o: texto:", "texto de reglas"], ["mv: cmc:", "valor de maná"],
    ["fue: res: lealtad:", "fuerza, resistencia, lealtad"], ["r: rareza:", "común, infrecuente, rara, mítica"],
    ["e: s: edicion:", "edición (código o nombre)"], ["f: formato:", "legal en un formato"], ["prohibida:", "prohibida en un formato"],
    ["k: habilidad:", "palabra clave (vuela, prisa…)"], ["a: artista:", "ilustrador"], ["es: / no:", "foil, legendaria, comandante, reimpresion…"],
    ["idioma: lang:", "idioma de la carta física"], ["precio: usd:", "precio de venta o de mercado en USD"], ["año: fecha:", "fecha de impresión"],
    ["stock:", "copias disponibles"], ["produce:", "maná que produce"], ["m: coste:", "símbolos de coste ({G}{G})"], ["borde: marco: acabado:", "detalles de impresión"],
  ]
  var ayuda = $("#ayuda"), btnAyuda = $("#btnAyuda")
  ayuda.innerHTML =
    "<h3>Busca como en Scryfall, también en español.</h3>" +
    "<p>Escribe el nombre de la carta en español o en inglés: no importan las tildes, las mayúsculas ni los errores de una o dos letras. Combina filtros con <code>clave:valor</code>, usa <code>&lt; &lt;= &gt; &gt;= = !=</code> para números, <code>-</code> para excluir, comillas para frases y <code>or</code> para alternativas. Toca un ejemplo para probarlo.</p>" +
    '<div class="ac-ayuda-grid">' + EJEMPLOS.map(function (e) {
      return '<button type="button" data-ejemplo="' + esc(e[0]) + '"><code>' + esc(e[0]) + "</code><span>" + esc(e[1]) + "</span></button>"
    }).join("") + "</div>" +
    '<p style="margin:16px 0 8px">Claves disponibles:</p><div class="ac-ayuda-grid">' + CLAVES_AYUDA.map(function (e) {
      return '<div style="display:grid;grid-template-columns:minmax(0,auto) 1fr;gap:10px;padding:4px 8px"><code>' + esc(e[0]) + "</code><span>" + esc(e[1]) + "</span></div>"
    }).join("") + "</div>"
  btnAyuda.addEventListener("click", function () {
    var abrir = ayuda.hidden
    ayuda.hidden = !abrir
    btnAyuda.setAttribute("aria-expanded", String(abrir))
    btnAyuda.setAttribute("aria-pressed", String(abrir))
  })
  ayuda.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ejemplo]")
    if (!b) return
    fijarConsulta(b.dataset.ejemplo)
    inputQ.focus()
  })
  function fijarConsulta(q) {
    estado.q = q
    inputQ.value = q
    buscar()
  }

  /* ------------------------------------------------- filtros: datos */

  function contar(get) {
    var m = new Map()
    P.forEach(function (p) {
      var vals = get(p, C[p.c])
      if (!Array.isArray(vals)) vals = [vals]
      vals.forEach(function (v) {
        if (v == null || v === "") return
        m.set(v, (m.get(v) || 0) + 1)
      })
    })
    return m
  }
  var cuentaSets = contar(function (p, c) { return c.s })
  var listaSets = Array.from(cuentaSets.keys()).sort(function (a, b) {
    return ((SETS[b] || {}).y || "").localeCompare((SETS[a] || {}).y || "") || a.localeCompare(b)
  })
  var cuentaClaves = contar(function (p, c) { return c.k || [] })
  var listaClaves = Array.from(cuentaClaves.keys()).sort(function (a, b) { return cuentaClaves.get(b) - cuentaClaves.get(a) })
  var cuentaAcabados = contar(function (p) { return p.f })
  var cuentaIdiomas = contar(function (p) { return p.lg })
  var cuentaBordes = contar(function (p, c) { return c.b })
  var cuentaMarcos = contar(function (p, c) { return c.fr })
  var cuentaFormatos = {}
  D.formatos.forEach(function (f, fi) {
    var n = 0
    P.forEach(function (p) { if ("lr".indexOf(C[p.c].lg.charAt(fi)) >= 0) n++ })
    cuentaFormatos[f] = n
  })
  function claveES(k) {
    for (var en in M.claves) if (en.toLowerCase() === k.toLowerCase()) return M.claves[en]
    return k
  }
  var BORDES = { black: "Negro", white: "Blanco", borderless: "Sin bordes", silver: "Plateado", gold: "Dorado", yellow: "Amarillo" }
  var COLORES = ["W", "U", "B", "R", "G", "C"]

  /* ------------------------------------------------- filtros: panel */

  function pip(c, f, extra) {
    return '<button type="button" class="ac-pip" data-c="' + c + '" data-f="' + f + '" data-v="' + c + '" aria-pressed="false" title="' + M.colores[c] + '" aria-label="' + M.colores[c] + '" style="--mana:var(--mana-' + c + ')">' + (extra || c) + "</button>"
  }
  function chip(f, v, txt, n) {
    return '<button type="button" class="ac-filter" data-f="' + f + '" data-v="' + esc(v) + '" aria-pressed="false">' + esc(txt) + (n != null ? "<small>" + n + "</small>" : "") + "</button>"
  }
  function grupo(id, titulo, cuerpo, abierto) {
    return '<details class="ac-grp" data-grupo="' + id + '"' + (abierto ? " open" : "") + "><summary>" + titulo + '<b class="ac-count" data-cuenta-grupo="' + id + '"></b></summary><div class="ac-grp-body">' + cuerpo + "</div></details>"
  }
  function rangoNum(a, b, ph1, ph2, paso) {
    return '<div class="ac-row"><input class="ac-num" type="number" inputmode="decimal" step="' + (paso || 1) + '" data-fnum="' + a + '" placeholder="' + ph1 + '" aria-label="' + ph1 + '"><span>a</span><input class="ac-num" type="number" inputmode="decimal" step="' + (paso || 1) + '" data-fnum="' + b + '" placeholder="' + ph2 + '" aria-label="' + ph2 + '"></div>'
  }

  var panelCuerpo = $("#panelCuerpo")
  panelCuerpo.innerHTML = [
    grupo("color", "Color",
      '<div class="ac-pips">' + COLORES.map(function (c) { return pip(c, "colores") }).join("") + "</div>" +
      '<label class="ac-select"><span class="ac-sr">Cómo combinar los colores</span><select data-fsel="modoColor">' +
      '<option value="alguno">Tiene alguno de estos colores</option><option value="todos">Tiene todos estos colores</option>' +
      '<option value="exacto">Exactamente estos colores</option><option value="maximo">Como máximo estos (cabe en el mazo)</option></select></label>' +
      '<div class="ac-seg" role="group" aria-label="Qué color mirar"><button type="button" data-fset="campoColor" data-v="c" aria-pressed="true">Color</button><button type="button" data-fset="campoColor" data-v="id" aria-pressed="false">Identidad (Commander)</button></div>' +
      '<label class="ac-check ac-check-nb"><input type="checkbox" data-fbool="multicolor"><span>Solo multicolores</span><em></em></label>', true),
    grupo("tipo", "Tipo",
      '<div class="ac-filters">' + M.tipos.map(function (t) { return chip("tipos", t[1].toLowerCase(), t[0]) }).join("") + "</div>" +
      '<div class="ac-filters">' + M.supertipos.map(function (t) { return chip("supertipos", t[1].toLowerCase(), t[0]) }).join("") + "</div>" +
      '<input class="ac-txt" data-ftxt="subtipo" placeholder="Subtipo: elfo, dragón, equipo, aura…" aria-label="Subtipo">', true),
    grupo("mv", "Valor de maná",
      '<div class="ac-filters">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (n) { return chip("mvs", String(n), n === 7 ? "7+" : String(n)) }).join("") + "</div>", true),
    grupo("rareza", "Rareza",
      '<div class="ac-filters">' + ["c", "u", "r", "m", "s"].map(function (r) { return chip("rarezas", r, M.rarezas[r]) }).join("") + "</div>", true),
    grupo("precio", "Precio (" + esc(CFG.moneda || "USD") + ")", rangoNum("precioMin", "precioMax", "Desde", "Hasta", CFG.redondeo || 1)),
    grupo("formato", "Formato",
      '<label class="ac-select" style="width:100%"><span class="ac-sr">Legal en</span><select data-fsel="formato" style="width:100%"><option value="">Cualquier formato</option>' +
      D.formatos.filter(function (f) { return cuentaFormatos[f] && f !== "future" }).map(function (f) {
        return '<option value="' + f + '">Legal en ' + esc(M.formatos[f] || f) + " (" + cuentaFormatos[f] + ")</option>"
      }).join("") + "</select></label>"),
    grupo("edicion", "Edición",
      '<input class="ac-txt" data-buscar-lista="sets" placeholder="Filtrar ediciones…" aria-label="Filtrar ediciones">' +
      '<div class="ac-checklist" data-lista="sets">' + listaSets.map(function (s) {
        var ic = iconoSet(s)
        return '<label class="ac-check" data-texto="' + esc(B.norm(s + " " + nombreSet(s))) + '"><input type="checkbox" data-f="sets" data-v="' + esc(s) + '">' + (ic ? '<img src="' + ic + '" alt="" loading="lazy">' : "<i></i>") + "<span>" + esc(nombreSet(s)) + "</span><em>" + cuentaSets.get(s) + "</em></label>"
      }).join("") + "</div>"),
    grupo("pt", "Fuerza y resistencia",
      '<span class="ac-mini">Fuerza</span>' + rangoNum("fuerzaMin", "fuerzaMax", "Mín.", "Máx.") +
      '<span class="ac-mini">Resistencia</span>' + rangoNum("resMin", "resMax", "Mín.", "Máx.")),
    grupo("claves", "Habilidades",
      '<input class="ac-txt" data-buscar-lista="claves" placeholder="Filtrar: vuela, prisa, arrollar…" aria-label="Filtrar habilidades">' +
      '<div class="ac-checklist" data-lista="claves">' + listaClaves.map(function (k) {
        var es = claveES(k)
        return '<label class="ac-check ac-check-nb" data-texto="' + esc(B.norm(es + " " + k)) + '"><input type="checkbox" data-f="claves" data-v="' + esc(k.toLowerCase()) + '"><span>' + esc(es) + (es !== k ? ' <small style="color:var(--ac-muted)">· ' + esc(k) + "</small>" : "") + "</span><em>" + cuentaClaves.get(k) + "</em></label>"
      }).join("") + "</div>"),
    grupo("acabado", "Acabado e idioma",
      '<div class="ac-filters">' + ["n", "f", "e"].filter(function (f) { return cuentaAcabados.get(f) }).map(function (f) { return chip("acabados", f, M.acabados[f], cuentaAcabados.get(f)) }).join("") + "</div>" +
      '<div class="ac-filters">' + Array.from(cuentaIdiomas.keys()).map(function (l) { return chip("idiomas", l, M.idiomas[l] || l, cuentaIdiomas.get(l)) }).join("") + "</div>"),
    grupo("especiales", "Características",
      '<div class="ac-filters">' + M.especiales.map(function (e) { return chip("especiales", e[0], e[1]) }).join("") + "</div>"),
    grupo("produce", "Produce maná",
      '<div class="ac-pips">' + COLORES.map(function (c) { return pip(c, "produce") }).join("") + "</div>"),
    grupo("texto", "Texto y artista",
      '<input class="ac-txt" data-ftxt="texto" placeholder="El texto dice… (ej. roba una carta)" aria-label="Texto de reglas">' +
      '<input class="ac-txt" data-ftxt="artista" placeholder="Artista" aria-label="Artista" list="listaArtistas"><datalist id="listaArtistas">' +
      Array.from(new Set(C.map(function (c) { return c.a }).filter(Boolean))).sort().map(function (a) { return '<option value="' + esc(a) + '">' }).join("") + "</datalist>"),
    grupo("anio", "Año de impresión", rangoNum("anioMin", "anioMax", "Desde", "Hasta")),
    grupo("borde", "Borde y marco",
      '<div class="ac-filters">' + Array.from(cuentaBordes.keys()).map(function (b) { return chip("bordes", b, BORDES[b] || b, cuentaBordes.get(b)) }).join("") + "</div>" +
      '<div class="ac-filters">' + Array.from(cuentaMarcos.keys()).sort().map(function (f) { return chip("marcos", f, M.marcos[f] || f, cuentaMarcos.get(f)) }).join("") + "</div>"),
    grupo("stock", "Disponibilidad", '<label class="ac-check ac-check-nb"><input type="checkbox" data-fstock><span>Con 2 o más copias</span><em></em></label>'),
  ].join("")

  // filtros rápidos sobre el catálogo
  $("#rapidos").innerHTML =
    '<div class="ac-pips" role="group" aria-label="Colores">' + COLORES.map(function (c) { return pip(c, "colores") }).join("") +
    '<button type="button" class="ac-pip ac-pip-m" data-fbool="multicolor" aria-pressed="false" title="Multicolor" aria-label="Multicolor">M</button></div>' +
    '<span class="ac-sep" aria-hidden="true"></span><div class="ac-filters">' +
    M.tipos.slice(0, 7).map(function (t) { return chip("tipos", t[1].toLowerCase(), t[0]) }).join("") +
    chip("acabados", "f", "Foil") + "</div>"

  function alternar(lista, v) {
    var i = lista.indexOf(v)
    if (i >= 0) lista.splice(i, 1)
    else lista.push(v)
  }
  function valorFiltro(f, v) {
    return f === "mvs" ? +v : v
  }
  function alCambiarFiltros() {
    sincronizarPanel()
    buscar()
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-f]")
    if (b && (b.closest("#panel") || b.closest("#rapidos"))) {
      alternar(estado.panel[b.dataset.f], valorFiltro(b.dataset.f, b.dataset.v))
      alCambiarFiltros()
      return
    }
    var s = e.target.closest("button[data-fset]")
    if (s) {
      estado.panel[s.dataset.fset] = s.dataset.v
      alCambiarFiltros()
      return
    }
    var bb = e.target.closest("button[data-fbool]")
    if (bb) {
      estado.panel[bb.dataset.fbool] = !estado.panel[bb.dataset.fbool]
      alCambiarFiltros()
    }
  })
  panelCuerpo.addEventListener("change", function (e) {
    var t = e.target
    if (t.matches('input[type="checkbox"][data-f]')) {
      alternar(estado.panel[t.dataset.f], t.dataset.v)
      alCambiarFiltros()
    } else if (t.matches("input[data-fbool]")) {
      estado.panel[t.dataset.fbool] = t.checked
      alCambiarFiltros()
    } else if (t.matches("input[data-fstock]")) {
      estado.panel.stockMin = t.checked ? 2 : null
      alCambiarFiltros()
    } else if (t.matches("select[data-fsel]")) {
      estado.panel[t.dataset.fsel] = t.value
      alCambiarFiltros()
    }
  })
  var textoPronto = debounce(alCambiarFiltros, 220)
  panelCuerpo.addEventListener("input", function (e) {
    var t = e.target
    if (t.matches("[data-fnum]")) {
      var n = t.value === "" ? null : B.numero(t.value)
      estado.panel[t.dataset.fnum] = n
      textoPronto()
    } else if (t.matches("[data-ftxt]")) {
      estado.panel[t.dataset.ftxt] = t.value
      textoPronto()
    } else if (t.matches("[data-buscar-lista]")) {
      var q = B.norm(t.value)
      $$('[data-lista="' + t.dataset.buscarLista + '"] .ac-check', panelCuerpo).forEach(function (l) {
        l.hidden = q && l.dataset.texto.indexOf(q) < 0
      })
    }
  })

  function cuentaPanel(grupoId) {
    var e = estado.panel, n = 0
    var GR = {
      color: function () { return e.colores.length + (e.multicolor ? 1 : 0) },
      tipo: function () { return e.tipos.length + e.supertipos.length + (e.subtipo.trim() ? 1 : 0) },
      mv: function () { return e.mvs.length },
      rareza: function () { return e.rarezas.length },
      precio: function () { return (e.precioMin != null) + (e.precioMax != null) },
      formato: function () { return e.formato ? 1 : 0 },
      edicion: function () { return e.sets.length },
      pt: function () { return (e.fuerzaMin != null) + (e.fuerzaMax != null) + (e.resMin != null) + (e.resMax != null) },
      claves: function () { return e.claves.length },
      acabado: function () { return e.acabados.length + e.idiomas.length },
      especiales: function () { return e.especiales.length },
      produce: function () { return e.produce.length },
      texto: function () { return (e.texto.trim() ? 1 : 0) + (e.artista.trim() ? 1 : 0) },
      anio: function () { return (e.anioMin != null) + (e.anioMax != null) },
      borde: function () { return e.bordes.length + e.marcos.length },
      stock: function () { return e.stockMin ? 1 : 0 },
    }
    if (grupoId) return GR[grupoId] ? GR[grupoId]() : 0
    for (var k in GR) n += GR[k]()
    return n
  }

  function sincronizarPanel() {
    var e = estado.panel
    $$("button[data-f]").forEach(function (b) {
      var lista = e[b.dataset.f]
      if (Array.isArray(lista)) b.setAttribute("aria-pressed", String(lista.indexOf(valorFiltro(b.dataset.f, b.dataset.v)) >= 0))
    })
    $$('input[type="checkbox"][data-f]', panelCuerpo).forEach(function (c) { c.checked = e[c.dataset.f].indexOf(c.dataset.v) >= 0 })
    $$("button[data-fset]").forEach(function (b) { b.setAttribute("aria-pressed", String(e[b.dataset.fset] === b.dataset.v)) })
    $$("[data-fbool]").forEach(function (x) {
      if (x.tagName === "INPUT") x.checked = !!e[x.dataset.fbool]
      else x.setAttribute("aria-pressed", String(!!e[x.dataset.fbool]))
    })
    var st = $("input[data-fstock]", panelCuerpo)
    if (st) st.checked = !!e.stockMin
    $$("select[data-fsel]", panelCuerpo).forEach(function (s) { s.value = e[s.dataset.fsel] })
    $$("[data-fnum]", panelCuerpo).forEach(function (i) {
      if (document.activeElement !== i) i.value = e[i.dataset.fnum] == null ? "" : e[i.dataset.fnum]
    })
    $$("[data-ftxt]", panelCuerpo).forEach(function (i) {
      if (document.activeElement !== i) i.value = e[i.dataset.ftxt] || ""
    })
    $$("[data-cuenta-grupo]", panelCuerpo).forEach(function (b) {
      var n = cuentaPanel(b.dataset.cuentaGrupo)
      b.textContent = n ? n : ""
    })
    var total = cuentaPanel()
    $("#nFiltros").textContent = total ? total : ""
  }

  // chips de filtros activos (panel + búsqueda)
  function pintarActivos(a) {
    var e = estado.panel, chips = []
    function add(txt, quitar) {
      chips.push({ txt: txt, quitar: quitar })
    }
    var campo = e.campoColor === "id" ? "Identidad" : "Color"
    e.colores.forEach(function (c) { add(campo + ": " + M.colores[c], function () { alternar(e.colores, c) }) })
    if (e.multicolor) add("Multicolor", function () { e.multicolor = false })
    e.tipos.forEach(function (t) {
      var es = M.tipos.filter(function (x) { return x[1].toLowerCase() === t })[0]
      add("Tipo: " + (es ? es[0] : t), function () { alternar(e.tipos, t) })
    })
    e.supertipos.forEach(function (t) {
      var es = M.supertipos.filter(function (x) { return x[1].toLowerCase() === t })[0]
      add(es ? es[0] : t, function () { alternar(e.supertipos, t) })
    })
    if (e.subtipo.trim()) add("Subtipo: " + e.subtipo.trim(), function () { e.subtipo = "" })
    e.mvs.forEach(function (n) { add("Valor de maná " + (n === 7 ? "7+" : n), function () { alternar(e.mvs, n) }) })
    e.rarezas.forEach(function (r) { add(M.rarezas[r], function () { alternar(e.rarezas, r) }) })
    if (e.precioMin != null) add("Desde " + formato(e.precioMin), function () { e.precioMin = null })
    if (e.precioMax != null) add("Hasta " + formato(e.precioMax), function () { e.precioMax = null })
    if (e.formato) add("Legal en " + (M.formatos[e.formato] || e.formato), function () { e.formato = "" })
    e.sets.forEach(function (s) { add(nombreSet(s), function () { alternar(e.sets, s) }) })
    if (e.fuerzaMin != null) add("Fuerza ≥ " + e.fuerzaMin, function () { e.fuerzaMin = null })
    if (e.fuerzaMax != null) add("Fuerza ≤ " + e.fuerzaMax, function () { e.fuerzaMax = null })
    if (e.resMin != null) add("Resistencia ≥ " + e.resMin, function () { e.resMin = null })
    if (e.resMax != null) add("Resistencia ≤ " + e.resMax, function () { e.resMax = null })
    e.claves.forEach(function (k) { add(claveES(k), function () { alternar(e.claves, k) }) })
    e.acabados.forEach(function (f) { add(M.acabados[f], function () { alternar(e.acabados, f) }) })
    e.idiomas.forEach(function (l) { add(M.idiomas[l] || l, function () { alternar(e.idiomas, l) }) })
    e.especiales.forEach(function (k) {
      var x = M.especiales.filter(function (z) { return z[0] === k })[0]
      add(x ? x[1] : k, function () { alternar(e.especiales, k) })
    })
    e.produce.forEach(function (c) { add("Produce " + M.colores[c].toLowerCase(), function () { alternar(e.produce, c) }) })
    if (e.texto.trim()) add("Texto: “" + e.texto.trim() + "”", function () { e.texto = "" })
    if (e.artista.trim()) add("Artista: " + e.artista.trim(), function () { e.artista = "" })
    if (e.anioMin != null) add("Desde " + e.anioMin, function () { e.anioMin = null })
    if (e.anioMax != null) add("Hasta " + e.anioMax, function () { e.anioMax = null })
    e.bordes.forEach(function (b) { add("Borde " + (BORDES[b] || b).toLowerCase(), function () { alternar(e.bordes, b) }) })
    e.marcos.forEach(function (f) { add("Marco " + (M.marcos[f] || f), function () { alternar(e.marcos, f) }) })
    if (e.stockMin) add("2+ copias", function () { e.stockMin = null })

    var cont = $("#activos")
    activosQuitar = chips.map(function (c) { return c.quitar })
    var html = chips.map(function (c, i) {
      return '<span class="ac-tagx" data-origen="panel">' + esc(c.txt) + '<button type="button" data-quitar="' + i + '" aria-label="Quitar filtro ' + esc(c.txt) + '"><svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button></span>'
    }).join("")
    html += a.chips.map(function (c) {
      return '<span class="ac-tagx" data-origen="consulta" title="Desde la búsqueda">' + esc(c.texto) + '<button type="button" data-quitar-raw="' + esc(c.raw) + '" aria-label="Quitar ' + esc(c.texto) + '"><svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button></span>'
    }).join("")
    if (a.invalidos.length) html += '<span class="ac-tagx" data-origen="consulta" style="color:var(--ac-bad)">No entendí: ' + a.invalidos.map(esc).join(", ") + "</span>"
    if (chips.length + a.chips.length > 1 || (chips.length && estado.q)) html += '<button type="button" class="ac-linkbtn" data-limpiar-todo>Limpiar todo</button>'
    cont.innerHTML = html
  }
  var activosQuitar = []
  $("#activos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-quitar]")
    if (b) {
      var fn = activosQuitar[+b.dataset.quitar]
      if (fn) fn()
      alCambiarFiltros()
      return
    }
    var r = e.target.closest("[data-quitar-raw]")
    if (r) {
      fijarConsulta(estado.q.replace(r.dataset.quitarRaw, "").replace(/\s{2,}/g, " ").trim())
      return
    }
    if (e.target.closest("[data-limpiar-todo]")) {
      estado.panel = panelVacio()
      estado.q = ""
      inputQ.value = ""
      alCambiarFiltros()
    }
  })
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-limpiar-filtros]")) {
      estado.panel = panelVacio()
      alCambiarFiltros()
    }
    var s = e.target.closest("[data-sugerencia]")
    if (s) fijarConsulta(s.dataset.sugerencia)
    var enc = e.target.closest("[data-encargar]")
    if (enc) encargar(enc.dataset.encargar)
  })

  // panel en móvil
  var velo = $("#velo")
  function abrirPanel() {
    raiz.dataset.panel = "abierto"
    velo.hidden = false
    bloquearScroll(true)
  }
  function cerrarPanel() {
    if (raiz.dataset.panel !== "abierto") return
    delete raiz.dataset.panel
    velo.hidden = true
    bloquearScroll(false)
  }
  $("#btnFiltros").addEventListener("click", function () {
    if (getComputedStyle($("#panel")).display === "none" || raiz.dataset.panel) abrirPanel()
    else {
      $("#panel").scrollIntoView({ behavior: V.reducido ? "auto" : "smooth", block: "nearest" })
      var primero = $("summary", panelCuerpo)
      if (primero) primero.focus()
    }
  })
  $$("[data-cerrar-panel]").forEach(function (b) { b.addEventListener("click", cerrarPanel) })

  /* ------------------------------------------------- autocompletado */

  function resaltar(texto, q) {
    var toks = B.tokens(q).filter(function (t) { return t.length >= 2 })
    if (!toks.length) return esc(texto)
    return texto.split(/(\s+)/).map(function (w) {
      var n = B.norm(w)
      var ok = n && toks.some(function (t) { return n.indexOf(t) === 0 || (t.length >= 4 && B.dist(t, n.slice(0, t.length), 1) <= 1) })
      return ok ? "<mark>" + esc(w) + "</mark>" : esc(w)
    }).join("")
  }
  function mejorProducto(lista) {
    var mejor = lista[0]
    lista.forEach(function (i) { if (P[i].$ < P[mejor].$) mejor = i })
    return mejor
  }

  $$("form[data-buscador]").forEach(function (form) {
    var input = $("input", form), lista = $(".ac-ac", form), items = [], sel = -1, esInicio = form.dataset.buscador === "inicio"
    function cerrar() {
      lista.hidden = true
      input.setAttribute("aria-expanded", "false")
      input.removeAttribute("aria-activedescendant")
      sel = -1
    }
    function pintar() {
      var q = input.value
      items = B.autocompletar(q, 7)
      if (!items.length) return cerrar()
      lista.innerHTML = items.map(function (it, k) {
        var c = C[it.carta], pi = mejorProducto(it.productos), p = P[pi], n = nombre(c), sub = subnombre(c)
        var nver = it.productos.length
        return '<li role="option" id="' + lista.id + "-" + k + '" data-k="' + k + '" aria-selected="false">' +
          (c.img ? '<img src="' + imagen(c, "small") + '" alt="" loading="lazy">' : "<span></span>") +
          "<div><b>" + resaltar(n, q) + "</b><small>" + (sub ? resaltar(sub, q) + " · " : "") + esc(nombreSet(c.s)) + "</small></div>" +
          '<span class="ac-ac-price">' + (nver > 1 ? "desde " : "") + formato(p.$) + "<small>" + (nver > 1 ? nver + " versiones" : cantidadTxt(p.q)) + "</small></span></li>"
      }).join("") + '<li class="ac-ac-foot" aria-hidden="true">Enter para ver todos los resultados · ↑↓ para elegir</li>'
      lista.hidden = false
      input.setAttribute("aria-expanded", "true")
      sel = -1
    }
    var pintarPronto = debounce(pintar, 90)
    input.addEventListener("input", function () {
      if (esInicio) inputInicio.dataset.valor = input.value
      pintarPronto()
    })
    input.addEventListener("focus", function () {
      if (input.value.trim().length >= 2) pintar()
    })
    input.addEventListener("blur", function () {
      setTimeout(cerrar, 160)
    })
    function mover(d) {
      var lis = $$('li[role="option"]', lista)
      if (!lis.length) return
      sel = (sel + d + lis.length) % lis.length
      lis.forEach(function (li, k) { li.setAttribute("aria-selected", String(k === sel)) })
      input.setAttribute("aria-activedescendant", lis[sel].id)
      lis[sel].scrollIntoView({ block: "nearest" })
    }
    function elegir(k) {
      var it = items[k]
      if (!it) return
      cerrar()
      abrirFicha(mejorProducto(it.productos))
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        if (lista.hidden) pintar()
        else mover(1)
        e.preventDefault()
      } else if (e.key === "ArrowUp") {
        mover(-1)
        e.preventDefault()
      } else if (e.key === "Escape") {
        if (!lista.hidden) {
          cerrar()
          e.stopPropagation()
        }
      } else if (e.key === "Enter" && sel >= 0 && !lista.hidden) {
        e.preventDefault()
        elegir(sel)
      }
    })
    lista.addEventListener("mousedown", function (e) {
      e.preventDefault()
    })
    lista.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-k]")
      if (li) elegir(+li.dataset.k)
    })
    form.addEventListener("submit", function (e) {
      e.preventDefault()
      cerrar()
      if (esInicio) {
        fijarConsulta(input.value)
        input.blur() // en el teléfono cierra el teclado para ver los resultados
        $("#catalogo").scrollIntoView({ behavior: V.reducido ? "auto" : "smooth" })
      } else {
        estado.q = input.value
        buscar()
        input.blur()
      }
    })
  })

  /* ========================================================= carrito */

  var carrito = almacen.leer("ac-carrito", {})
  Object.keys(carrito).forEach(function (k) {
    var i = porClave[k]
    if (i === undefined) delete carrito[k]
    else carrito[k] = Math.max(0, Math.min(P[i].q, carrito[k] | 0)) || undefined
    if (!carrito[k]) delete carrito[k]
  })
  function guardarCarrito() {
    almacen.guardar("ac-carrito", carrito)
    pintarCarrito()
    refrescarBotones()
  }
  function itemsCarrito() {
    return Object.keys(carrito).map(function (k) { return { i: porClave[k], n: carrito[k] } }).filter(function (x) { return x.i !== undefined })
  }
  function resumenCarrito() {
    var n = 0, t = 0
    itemsCarrito().forEach(function (x) {
      n += x.n
      t += x.n * P[x.i].$
    })
    return { n: n, t: t }
  }
  function numeroPedido() {
    var claves = Object.keys(carrito).sort().map(function (k) { return k + "x" + carrito[k] }).join(",")
    return "#" + String(1000 + (V.hashStr(claves || "vacio") % 9000))
  }
  function agregar(i, cant) {
    var p = P[i], actual = carrito[p.k] || 0, nuevo = Math.min(p.q, actual + (cant || 1))
    if (nuevo === actual) {
      aviso("Ya tienes todas las copias disponibles (" + p.q + ").")
      return
    }
    carrito[p.k] = nuevo
    guardarCarrito()
    var cuenta = $$("[data-cuenta]")
    cuenta.forEach(function (c) {
      c.classList.remove("ac-bump")
      void c.offsetWidth
      c.classList.add("ac-bump")
    })
    aviso("Agregaste " + nombre(C[p.c]) + " al pedido.", "Ver pedido", abrirCarrito)
    marcarPaso(2)
  }
  function fijarCantidad(i, n) {
    var p = P[i]
    n = Math.max(0, Math.min(p.q, n))
    if (n) carrito[p.k] = n
    else delete carrito[p.k]
    guardarCarrito()
  }
  function refrescarBotones() {
    $$("[data-agregar]").forEach(function (b) {
      var p = P[+b.dataset.agregar], n = carrito[p.k] || 0
      b.dataset.enCarrito = String(n > 0)
      b.disabled = n >= p.q
      if (b.classList.contains("ac-add") && !b.dataset.texto) b.textContent = n ? n + "/" + p.q : "+"
    })
  }

  var cajon = $("#carrito")
  function bloquearScroll(si) {
    document.documentElement.style.overflow = si ? "hidden" : ""
  }
  var focoPrevio = null
  function abrirCarrito() {
    // si la ficha está abierta, cede su lugar al pedido (el foco vuelve luego a donde estaba antes de la ficha)
    if (!ficha.hidden) ficha.hidden = true
    else focoPrevio = document.activeElement
    cajon.inert = false
    cajon.dataset.abierto = "true"
    velo.hidden = false
    bloquearScroll(true)
    setTimeout(function () { $("[data-cerrar-carrito]").focus() }, 60)
  }
  function cerrarCarrito() {
    if (cajon.dataset.abierto !== "true") return
    cajon.dataset.abierto = "false"
    cajon.inert = true
    velo.hidden = true
    bloquearScroll(false)
    if (focoPrevio && focoPrevio.focus) focoPrevio.focus()
  }
  $$("[data-abrir-carrito]").forEach(function (b) { b.addEventListener("click", abrirCarrito) })
  $("[data-cerrar-carrito]").addEventListener("click", cerrarCarrito)
  velo.addEventListener("click", function () {
    cerrarCarrito()
    cerrarPanel()
  })

  function pintarCarrito() {
    var its = itemsCarrito(), r = resumenCarrito(), cont = $("#carritoLista")
    $$("[data-cuenta]").forEach(function (c) { c.textContent = r.n ? r.n : "" })
    $("#carritoCuenta").textContent = cartasTxt(r.n)
    $("#carritoTotal").textContent = formato(r.t)
    $("#carritoEnviar").disabled = !r.n
    $("#carritoEnviar").textContent = CFG.whatsapp ? "Enviar pedido por WhatsApp" : "Copiar pedido para enviarlo"
    $("#carritoCopiar").hidden = !CFG.whatsapp
    if (!its.length) {
      cont.innerHTML = '<div class="ac-drawer-vacio"><h3>Tu pedido está vacío.</h3><p>Busca una carta y toca “+” para agregarla.</p><a class="ac-btn ac-btn-solid" href="#catalogo" data-ir="catalogo" data-cerrar-carrito-link>Ir al catálogo</a></div>'
    } else {
      cont.innerHTML = its.map(function (x) {
        var p = P[x.i], c = C[p.c]
        var det = [c.s.toUpperCase() + " #" + c.cn, M.acabados[p.f], p.cd, (M.idiomas[p.lg] || p.lg)].join(" · ")
        return '<div class="ac-cart-item">' +
          (c.img ? '<img src="' + imagen(c, "small") + '" alt="" data-ficha="' + x.i + '">' : '<span></span>') +
          "<div><b>" + esc(nombre(c)) + "</b><small>" + esc(subnombre(c)) + "</small><small>" + esc(det) + "</small></div>" +
          '<div class="ac-cart-side"><span class="ac-price">' + formato(p.$ * x.n) + "</span>" +
          '<div class="ac-qty"><button type="button" data-menos="' + x.i + '" aria-label="Quitar una">−</button><output>' + x.n + '</output><button type="button" data-mas="' + x.i + '" aria-label="Agregar una"' + (x.n >= p.q ? " disabled" : "") + ">+</button></div></div></div>"
      }).join("")
    }
    pintarTarjeta()
  }
  $("#carritoLista").addEventListener("click", function (e) {
    var m = e.target.closest("[data-menos]"), mas = e.target.closest("[data-mas]")
    if (m) fijarCantidad(+m.dataset.menos, (carrito[P[+m.dataset.menos].k] || 0) - 1)
    if (mas) fijarCantidad(+mas.dataset.mas, (carrito[P[+mas.dataset.mas].k] || 0) + 1)
    if (e.target.closest("[data-cerrar-carrito-link]")) cerrarCarrito()
  })
  $("#carritoVaciar").addEventListener("click", function () {
    if (!Object.keys(carrito).length) return
    carrito = {}
    guardarCarrito()
    aviso("Vaciaste el pedido.")
  })

  function textoPedido() {
    var its = itemsCarrito(), r = resumenCarrito()
    var nombreCliente = $("#pedNombre").value.trim(), nota = $("#pedNota").value.trim()
    var lineas = ["¡Hola! Quiero hacer este pedido en " + (CFG.tienda || "Arcane Codex") + " (" + numeroPedido() + "):", ""]
    its.forEach(function (x) {
      var p = P[x.i], c = C[p.c], n = nombre(c), sub = subnombre(c)
      lineas.push(x.n + "× " + n + (sub ? " (" + sub + ")" : "") + " — " + c.s.toUpperCase() + " #" + c.cn + " · " + M.acabados[p.f] + " · " + p.cd + " · " + p.lg.toUpperCase() + " — " + formato(p.$ * x.n))
    })
    lineas.push("", "Total: " + formato(r.t) + " (" + cartasTxt(r.n) + ")")
    if (nombreCliente) lineas.push("Nombre: " + nombreCliente)
    if (nota) lineas.push("Nota: " + nota)
    return lineas.join("\n")
  }
  function copiar(txt, msg) {
    function ok() { aviso(msg || "Pedido copiado. Pégalo en el chat de la tienda.") }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, viejo)
    else viejo()
    function viejo() {
      var ta = document.createElement("textarea")
      ta.value = txt
      ta.style.position = "fixed"
      ta.style.opacity = "0"
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand("copy")
        ok()
      } catch (e) {
        aviso("No pude copiar el pedido.")
      }
      ta.remove()
    }
  }
  function enviarPedido() {
    var r = resumenCarrito()
    if (!r.n) {
      aviso("Tu pedido está vacío: agrega cartas desde el catálogo.")
      return false
    }
    var txt = textoPedido()
    if (CFG.whatsapp) {
      window.open("https://wa.me/" + String(CFG.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(txt), "_blank", "noopener")
    } else {
      copiar(txt)
    }
    marcarPaso(3)
    return true
  }
  function encargar(texto) {
    var msg = "¡Hola! Busco la carta “" + texto + "”. ¿Me la pueden conseguir?"
    if (CFG.whatsapp) window.open("https://wa.me/" + String(CFG.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(msg), "_blank", "noopener")
    else copiar(msg, "Mensaje copiado. Envíalo a la tienda para que te la consigan.")
  }
  $("#carritoEnviar").addEventListener("click", enviarPedido)
  $("#carritoCopiar").addEventListener("click", function () {
    if (resumenCarrito().n) copiar(textoPedido())
  })

  /* ----------------------------------------------- tarjeta del pedido */

  var tarjetaEl = $("#tarjeta")
  function pintarTarjeta() {
    var r = resumenCarrito(), nom = $("#pedNombre").value.trim()
    $("#tarjetaNombre").textContent = nom || "Tu nombre"
    $("#tarjetaDetalle").textContent = cartasTxt(r.n)
    $("#tarjetaTotal").textContent = formato(r.t)
    $("#tarjetaNumero").textContent = "Pedido " + numeroPedido()
    $("#pedidoMeta").textContent = "Pedido " + numeroPedido()
    $("#tarjetaFondo").style.background = V.burbujasCss(V.hashStr(nom + numeroPedido()) || 102, paleta.colors, 46, 60)
    $("#pedEnviar").textContent = CFG.whatsapp ? "Enviar por WhatsApp" : "Copiar pedido"
    $("#pedidoCanal").textContent = CFG.whatsapp ? "Pago y entrega por WhatsApp" : "Pago y entrega por mensaje"
  }
  alCambiarPaleta.push(pintarTarjeta)
  $("#pedNombre").addEventListener("input", pintarTarjeta)
  $("#formPedido").addEventListener("submit", function (e) {
    e.preventDefault()
    var msg = $("#pedMsg")
    if (!resumenCarrito().n) {
      msg.dataset.s = "error"
      msg.textContent = "Tu pedido está vacío: agrega cartas desde el catálogo."
      return
    }
    if (enviarPedido()) {
      msg.dataset.s = "ok"
      msg.textContent = CFG.whatsapp ? "Abrimos WhatsApp con tu pedido. ¡Gracias!" : "Pedido copiado: pégalo en el chat de la tienda."
      tarjetaEl.classList.remove("ac-printed")
      void tarjetaEl.offsetWidth
      tarjetaEl.classList.add("ac-printed")
    }
  })
  if (!V.reducido) {
    tarjetaEl.addEventListener("pointermove", function (e) {
      var r = tarjetaEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
      tarjetaEl.style.setProperty("--rx", (x * 16).toFixed(2) + "deg")
      tarjetaEl.style.setProperty("--ry", (-y * 12).toFixed(2) + "deg")
      tarjetaEl.style.setProperty("--sx", ((1 - (x + 0.5)) * 100).toFixed(1) + "%")
    })
    tarjetaEl.addEventListener("pointerleave", function () {
      tarjetaEl.style.setProperty("--rx", "0deg")
      tarjetaEl.style.setProperty("--ry", "0deg")
      tarjetaEl.style.setProperty("--sx", "100%")
    })
  }
  function marcarPaso(n) {
    $$("#pasos [data-paso]").forEach(function (li) {
      if (+li.dataset.paso <= n) li.dataset.hecho = "true"
    })
  }

  /* ------------------------------------------------------------ aviso */

  var avisoT
  function aviso(txt, accion, fn) {
    var el = $("#aviso")
    el.innerHTML = '<span>' + esc(txt) + "</span>" + (accion ? '<button type="button" class="ac-btn ac-btn-solid">' + esc(accion) + "</button>" : "")
    if (accion) $("button", el).addEventListener("click", function () {
      el.dataset.on = "false"
      fn()
    })
    el.dataset.on = "true"
    clearTimeout(avisoT)
    avisoT = setTimeout(function () { el.dataset.on = "false" }, 3600)
  }

  /* ============================================================ ficha */

  var ficha = $("#ficha"), fichaCaja = $("#fichaCaja"), fichaActual = -1, cantFicha = 1, textoIngles = false
  function abrirFicha(i) {
    if (ficha.hidden) focoPrevio = document.activeElement
    fichaActual = i
    cantFicha = 1
    pintarFicha()
    ficha.hidden = false
    velo.hidden = false
    bloquearScroll(true)
    fichaCaja.scrollTop = 0
    setTimeout(function () {
      var b = $(".ac-modal-close", fichaCaja)
      if (b) b.focus()
    }, 40)
    marcarPaso(1)
  }
  function cerrarFicha() {
    if (ficha.hidden) return
    ficha.hidden = true
    if (cajon.dataset.abierto !== "true") {
      velo.hidden = true
      bloquearScroll(false)
    }
    if (focoPrevio && focoPrevio.focus) focoPrevio.focus()
  }
  function pintarFicha() {
    var i = fichaActual, p = P[i], c = C[p.c], n = nombre(c), sub = subnombre(c)
    var hayES = !!(c.xe || c.te), usarES = idiomaNombres === "es" && hayES && !textoIngles
    var tipo = usarES && c.te ? c.te : c.t
    var texto = usarES && c.xe ? c.xe : c.x
    var otros = (c.es || []).filter(function (x) { return x !== n && x !== sub && x.indexOf(" // ") < 0 })
    var enCarrito = carrito[p.k] || 0, libres = p.q - enCarrito
    if (cantFicha > Math.max(1, libres)) cantFicha = Math.max(1, libres)
    var pt = c.p != null && c.to != null ? c.p + "/" + c.to : c.l ? "Lealtad " + c.l : c.d ? "Defensa " + c.d : ""
    var hermanos = B.hermanos(c.o || c.id).filter(function (j) { return j !== i })
    var html =
      '<button type="button" class="ac-icon ac-modal-close" data-cerrar-ficha aria-label="Cerrar ficha"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>' +
      '<div class="ac-modal-grid"><div class="ac-modal-img">' +
      '<div class="ac-flip" data-foil="' + (p.f !== "n") + '" data-girada="false"><div class="ac-flip-in">' +
      (c.img ? '<img src="' + imagen(c, "large") + '" alt="' + esc(n) + '">' : '<div class="ac-ph-wrap">' + marcador(c) + "</div>") +
      (c.img === 2 ? '<img class="ac-back" src="' + imagen(c, "large", "back") + '" alt="Reverso de ' + esc(n) + '">' : "") +
      "</div></div>" +
      (c.img === 2 ? '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-girar>Girar carta</button>' : "") +
      (c.uri ? '<a class="ac-linkbtn" href="' + esc(c.uri) + '" target="_blank" rel="noopener">Ver en Scryfall ↗</a>' : "") +
      "</div>" +
      '<div class="ac-modal-info">' +
      '<span class="ac-chip" data-r="' + c.r + '"><i></i>' + M.rarezas[c.r] + " · " + esc(nombreSet(c.s)) + "</span>" +
      '<h2 id="fichaTitulo">' + esc(n) + "</h2>" +
      (sub || otros.length ? '<p class="ac-modal-en">' + esc(sub) + (otros.length ? (sub ? " · " : "") + "también: " + otros.map(esc).join(", ") : "") + "</p>" : "") +
      '<div class="ac-typeline"><span>' + esc(tipo) + '</span><span class="ac-mana">' + conSimbolos(c.m || "") + "</span></div>" +
      (texto ? '<div class="ac-oracle">' + textoReglas(texto) + "</div>" : "") +
      (hayES ? '<button type="button" class="ac-linkbtn" style="align-self:flex-start" data-texto-idioma>' + (usarES ? "Ver texto Oracle (inglés, actualizado)" : idiomaNombres === "es" ? "Ver texto impreso en español" : "") + "</button>" : "") +
      (pt ? '<span class="ac-pt">' + esc(pt) + "</span>" : "") +
      '<dl class="ac-facts">' +
      dato("Edición", nombreSet(c.s) + " (" + c.s.toUpperCase() + ")") +
      dato("Número", "#" + c.cn) +
      dato("Acabado", M.acabados[p.f]) +
      dato("Estado", (M.condiciones[p.cd] || p.cd) + " (" + p.cd + ")") +
      dato("Idioma", M.idiomas[p.lg] || p.lg) +
      dato("Disponibles", cantidadTxt(p.q)) +
      (c.a ? dato("Ilustración", c.a) : "") +
      (c.y ? dato("Impresa", fechaLarga(c.y)) : "") +
      (c.er ? dato("Popularidad", "#" + c.er.toLocaleString("es-CO") + " en EDHREC") : "") +
      "</dl>" +
      '<div><span class="ac-label">Formatos</span><div class="ac-legal-grid" style="margin-top:8px">' +
      M.formatosFicha.map(function (f) {
        var e = c.lg.charAt(D.formatos.indexOf(f)) || "n"
        var t = { l: "Legal", r: "Restringida", b: "Prohibida", n: "No legal" }[e]
        return '<span class="ac-leg" data-e="' + e + '" title="' + t + '">' + esc(M.formatos[f]) + "</span>"
      }).join("") + "</div></div>" +
      (hermanos.length
        ? '<div><span class="ac-label">Otras versiones en stock (' + hermanos.length + ')</span><div class="ac-versions" style="margin-top:8px">' +
          hermanos.slice(0, 12).map(function (j) {
            var q = P[j], cc = C[q.c]
            return '<button type="button" class="ac-version" data-ficha="' + j + '">' + (cc.img ? '<img src="' + imagen(cc, "small") + '" alt="">' : "<span></span>") +
              "<span><b>" + esc(nombreSet(cc.s)) + "</b><small>#" + esc(cc.cn) + " · " + M.acabados[q.f] + " · " + q.cd + " · " + q.lg.toUpperCase() + " · " + cantidadTxt(q.q) + '</small></span><span class="ac-price" style="font-size:15px">' + formato(q.$) + "</span></button>"
          }).join("") + "</div></div>"
        : "") +
      '<div class="ac-buy"><span class="ac-price">' + formato(p.$) + "<small>" + M.acabados[p.f] + " · " + p.cd + " · " + (enCarrito ? enCarrito + " en tu pedido" : cantidadTxt(p.q)) + "</small></span>" +
      (libres > 1 ? '<div class="ac-qty"><button type="button" data-ficha-menos aria-label="Una menos"' + (cantFicha <= 1 ? " disabled" : "") + ">−</button><output>" + cantFicha + '</output><button type="button" data-ficha-mas aria-label="Una más"' + (cantFicha >= libres ? " disabled" : "") + ">+</button></div>" : "") +
      '<button type="button" class="ac-btn ac-btn-solid" data-agregar-ficha' + (libres <= 0 ? " disabled" : "") + ">" + (libres <= 0 ? (p.q === 1 ? "Ya está en tu pedido" : "Todas están en tu pedido") : "Agregar al pedido") + "</button></div>" +
      "</div></div>"
    fichaCaja.innerHTML = html
  }
  function dato(t, v) {
    return "<div><dt>" + esc(t) + "</dt><dd>" + esc(v) + "</dd></div>"
  }
  fichaCaja.addEventListener("click", function (e) {
    if (e.target.closest("[data-cerrar-ficha]")) return cerrarFicha()
    if (e.target.closest("[data-girar]")) {
      var f = $(".ac-flip", fichaCaja)
      f.dataset.girada = String(f.dataset.girada !== "true")
      return
    }
    if (e.target.closest("[data-texto-idioma]")) {
      textoIngles = !textoIngles
      pintarFicha()
      return
    }
    if (e.target.closest("[data-ficha-menos]")) {
      cantFicha = Math.max(1, cantFicha - 1)
      pintarFicha()
      return
    }
    if (e.target.closest("[data-ficha-mas]")) {
      cantFicha++
      pintarFicha()
      return
    }
    if (e.target.closest("[data-agregar-ficha]")) {
      agregar(fichaActual, cantFicha)
      cantFicha = 1
      pintarFicha()
      return
    }
    var v = e.target.closest(".ac-version[data-ficha]")
    if (v) {
      e.stopPropagation()
      fichaActual = +v.dataset.ficha
      cantFicha = 1
      pintarFicha()
      fichaCaja.scrollTop = 0
    }
  })
  ficha.addEventListener("click", function (e) {
    if (e.target === ficha) cerrarFicha()
  })

  // clics globales: abrir ficha y agregar
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-agregar]")
    if (a) {
      e.preventDefault()
      agregar(+a.dataset.agregar, 1)
      return
    }
    var f = e.target.closest("[data-ficha]")
    if (f && !f.closest("#fichaCaja")) {
      e.preventDefault()
      if (f.closest("#carrito")) cerrarCarrito()
      abrirFicha(+f.dataset.ficha)
    }
  })

  // teclado
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!ficha.hidden) cerrarFicha()
      else if (cajon.dataset.abierto === "true") cerrarCarrito()
      else if (raiz.dataset.panel) cerrarPanel()
      else if (!menu.hidden) cerrarMenu()
    }
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && ficha.hidden) {
      e.preventDefault()
      inputQ.focus()
      inputQ.scrollIntoView({ behavior: V.reducido ? "auto" : "smooth", block: "center" })
    }
  })

  /* ======================================================= destacadas */

  function pintarDestacadas() {
    var vistos = new Set(), lista = []
    var orden = P.map(function (p, i) { return i }).sort(function (a, b) { return P[b].$ - P[a].$ })
    for (var k = 0; k < orden.length && lista.length < (CFG.destacadas || 8); k++) {
      var c = C[P[orden[k]].c], o = c.o || c.id
      if (vistos.has(o)) continue
      vistos.add(o)
      lista.push(orden[k])
    }
    $("#destacadasInfo").textContent = lista.length + " cartas · desde " + formato(lista.length ? P[lista[lista.length - 1]].$ : 0)
    $("#destacadasGrid").innerHTML = lista.map(function (i, k) {
      var p = P[i], c = C[p.c], n = nombre(c), sub = subnombre(c), en = carrito[p.k] || 0
      var pop = c.er ? Math.max(0.05, Math.min(1, 1 - Math.log10(c.er) / Math.log10(40000))) : 0
      return '<article class="ac-card" data-ficha="' + i + '" tabindex="-1">' +
        '<div class="ac-card-top" data-apuntar><div class="ac-card-fill" data-relleno="' + k + '" style="background:' + V.burbujasCss(102 * 31 + k * 7, paleta.colors, 30, 52) + '"></div>' +
        '<span class="ac-card-code">#' + String(k + 1).padStart(3, "0") + "</span>" +
        (c.img ? '<img class="ac-card-img" src="' + imagen(c, "normal") + '" alt="" loading="lazy">' : "") + "</div>" +
        '<div class="ac-card-body"><span class="ac-chip" data-r="' + c.r + '"><i></i>' + M.rarezas[c.r] + " · " + esc(c.s.toUpperCase()) + (p.f !== "n" ? " · Foil" : "") + "</span>" +
        '<h3><button type="button" data-ficha="' + i + '" style="text-align:left">' + esc(n) + "</button></h3><p>" + esc(sub ? sub + " · " : "") + esc(nombreSet(c.s)) + "</p>" +
        (pop ? '<div style="display:flex;flex-direction:column;gap:6px"><div class="ac-bar" role="img" aria-label="Popularidad en EDHREC"><i data-pop="' + pop.toFixed(3) + '"></i></div><span class="ac-mono" style="color:var(--ac-muted)">#' + c.er.toLocaleString("es-CO") + " en EDHREC</span></div>" : "") +
        '<div class="ac-card-foot"><span class="ac-price">' + formato(p.$) + '</span><button type="button" class="ac-add" data-agregar="' + i + '" data-texto="1" data-en-carrito="' + (en > 0) + '"' + (en >= p.q ? " disabled" : "") + ">Agregar</button></div>" +
        "</div></article>"
    }).join("")
    animarBarras()
  }
  function animarBarras() {
    var bloque = $("#destacadasBloque")
    if (bloque.dataset.in === "true")
      $$("[data-pop]", bloque).forEach(function (b) { b.style.transform = "scaleX(" + b.dataset.pop + ")" })
  }
  $("#destacadasBloque").addEventListener("ac-visible", animarBarras)
  $("#destacadasGrid").addEventListener("pointermove", function (e) {
    var t = e.target.closest("[data-apuntar]")
    if (!t) return
    var r = t.getBoundingClientRect()
    t.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%")
    t.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%")
  })
  alCambiarPaleta.push(function () {
    $$("[data-relleno]").forEach(function (el) { el.style.background = V.burbujasCss(102 * 31 + +el.dataset.relleno * 7, paleta.colors, 30, 52) })
  })

  /* ======================================================== ediciones */

  var infoSets = listaSets.map(function (s) {
    var q = 0, uniq = new Set(), rr = 0
    P.forEach(function (p) {
      var c = C[p.c]
      if (c.s !== s) return
      q += p.q
      uniq.add(c.o || c.id)
      if (c.r === "r" || c.r === "m") rr += p.q
    })
    var meta = SETS[s] || {}
    return { s: s, n: meta.n || s.toUpperCase(), y: meta.y || "", t: meta.t || "", i: meta.i || "", q: q, u: uniq.size, rr: rr }
  })
  var setIdx = 0, setTipo = "todos", setTodos = false
  var anios = infoSets.map(function (x) { return +x.y.slice(0, 4) }).filter(Boolean)
  $("#edicionesTotal").textContent = infoSets.length + " ediciones en stock"
  if (anios.length) $("#edicionesRango").textContent = "De " + Math.min.apply(null, anios) + " a " + Math.max.apply(null, anios)

  function pintarSetWidget() {
    var x = infoSets[setIdx]
    if (!x) return
    $("#setWidget").innerHTML =
      '<div class="ac-sky-row"><span class="ac-label">Edición</span><button type="button" class="ac-today" data-on="' + (setIdx !== 0) + '" data-set-hoy' + (setIdx === 0 ? " disabled" : "") + ">" + (setIdx === 0 ? "La más reciente" : "Volver a la más reciente") + "</button></div>" +
      '<div class="ac-sky-moon"><svg viewBox="-70 -70 140 140" aria-hidden="true"><g class="ac-orbit-spin" style="animation-duration:40s"><circle r="64" fill="none" stroke="var(--ac-line-strong)" stroke-width="1" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="64" r="3.5" fill="var(--ac-blue)"/></g>' +
      '<defs><clipPath id="lunaSet"><circle r="50"/></clipPath></defs></svg>' +
      '<div class="ac-moon-fill" style="background:' + V.burbujasCss(V.hashStr(x.s), paleta.colors, 26, 34) + '"></div>' +
      (x.i ? '<img src="' + x.i + '" alt="">' : "") + "</div>" +
      '<div style="text-align:center"><h3 aria-live="polite">' + esc(x.n) + '</h3><span class="ac-mono" style="color:var(--ac-muted)">' + esc(x.s.toUpperCase()) + (x.y ? " · " + esc(fechaLarga(x.y)) : "") + "</span></div>" +
      '<div class="ac-sky-row" style="justify-content:center;gap:14px">' +
      '<button type="button" class="ac-step" data-set-paso="-1" aria-label="Edición más nueva"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg></button>' +
      '<input type="range" min="0" max="' + (infoSets.length - 1) + '" value="' + setIdx + '" data-set-rango aria-label="Recorrer ediciones" style="accent-color:var(--ac-blue);width:min(160px,40cqi)">' +
      '<button type="button" class="ac-step" data-set-paso="1" aria-label="Edición más antigua"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button></div>' +
      '<div class="ac-sky-facts"><div><b>' + x.q + '</b><span class="ac-mono">Cartas</span></div><div><b>' + x.u + '</b><span class="ac-mono">Distintas</span></div><div><b>' + x.rr + '</b><span class="ac-mono">Raras+</span></div></div>' +
      '<button type="button" class="ac-btn ac-btn-solid" data-ver-set="' + esc(x.s) + '">Ver sus cartas <svg class="ac-arr" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button>'
  }
  alCambiarPaleta.push(pintarSetWidget)
  var widget = $("#setWidget")
  widget.addEventListener("click", function (e) {
    var b = e.target.closest("[data-set-paso]")
    if (b) {
      setIdx = Math.max(0, Math.min(infoSets.length - 1, setIdx + +b.dataset.setPaso))
      pintarSetWidget()
    }
    if (e.target.closest("[data-set-hoy]")) {
      setIdx = 0
      pintarSetWidget()
    }
  })
  widget.addEventListener("input", function (e) {
    if (e.target.matches("[data-set-rango]")) {
      setIdx = +e.target.value
      var foco = true
      pintarSetWidget()
      if (foco) $("[data-set-rango]", widget).focus()
    }
  })

  var tiposSet = {}
  infoSets.forEach(function (x) { tiposSet[x.t] = (tiposSet[x.t] || 0) + 1 })
  function pintarTiposSet() {
    var tipos = Object.keys(tiposSet).sort(function (a, b) { return tiposSet[b] - tiposSet[a] })
    $("#setTipos").innerHTML = '<button type="button" class="ac-filter" data-set-tipo="todos" aria-pressed="' + (setTipo === "todos") + '">Todas<small>' + infoSets.length + "</small></button>" +
      tipos.map(function (t) {
        return '<button type="button" class="ac-filter" data-set-tipo="' + esc(t) + '" aria-pressed="' + (setTipo === t) + '">' + esc(M.tiposSet[t] || t) + "<small>" + tiposSet[t] + "</small></button>"
      }).join("")
  }
  function pintarListaSets() {
    var filtrados = infoSets.filter(function (x) { return setTipo === "todos" || x.t === setTipo })
    var mostrar = setTodos ? filtrados : filtrados.slice(0, 8)
    $("#setLista").innerHTML = mostrar.map(function (x, k) {
      var mes = x.y ? MESES[+x.y.slice(5, 7) - 1] : "", anio = x.y ? x.y.slice(0, 4) : "—"
      return '<li class="ac-event" style="animation-delay:' + k * 40 + 'ms"><div class="ac-date" aria-label="' + esc(fechaLarga(x.y)) + '"><b style="font-size:19px">' + anio + "</b><span>" + mes + "</span></div>" +
        '<div><span class="ac-label" style="font-size:10px">' + esc(M.tiposSet[x.t] || x.t) + " · " + esc(x.s.toUpperCase()) + "</span><h3>" + esc(x.n) + "</h3>" +
        '<div class="ac-event-meta">' + (x.i ? '<img src="' + x.i + '" alt="" loading="lazy">' : "") + "<span>" + cartasTxt(x.q) + "</span><span>" + x.u + " distintas</span>" + (x.rr ? "<span>" + x.rr + " raras o míticas</span>" : "") + "</div></div>" +
        '<div class="ac-event-act"><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-ver-set="' + esc(x.s) + '">Ver cartas</button><span class="ac-going">' + x.u + " de esta edición</span></div></li>"
    }).join("")
    var mas = $("#setMas")
    mas.hidden = filtrados.length <= 8
    mas.textContent = setTodos ? "Ver menos" : "Ver las " + filtrados.length + " ediciones"
  }
  $("#setTipos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-set-tipo]")
    if (!b) return
    setTipo = b.dataset.setTipo
    setTodos = false
    pintarTiposSet()
    pintarListaSets()
  })
  $("#setMas").addEventListener("click", function () {
    setTodos = !setTodos
    pintarListaSets()
  })
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ver-set]")
    if (!b) return
    estado.panel = panelVacio()
    estado.panel.sets = [b.dataset.verSet]
    estado.q = ""
    inputQ.value = ""
    estado.orden = "edicion"
    $("#orden").value = "edicion"
    alCambiarFiltros()
    $("#catalogo").scrollIntoView({ behavior: V.reducido ? "auto" : "smooth" })
  })

  /* ============================================================= pie */

  var pie = $("#pieEnlaces")
  if (CFG.whatsapp) pie.insertAdjacentHTML("beforeend", '<a href="https://wa.me/' + esc(String(CFG.whatsapp).replace(/\D/g, "")) + '" target="_blank" rel="noopener">WhatsApp</a>')
  if (CFG.instagram) pie.insertAdjacentHTML("beforeend", '<a href="https://instagram.com/' + esc(CFG.instagram) + '" target="_blank" rel="noopener">Instagram</a>')
  if (CFG.correo) pie.insertAdjacentHTML("beforeend", '<a href="mailto:' + esc(CFG.correo) + '">Correo</a>')

  /* ========================================================== arranque */

  sincronizarPanel()
  buscar()
  pintarDestacadas()
  pintarSetWidget()
  pintarTiposSet()
  pintarListaSets()
  pintarCarrito()
  V.revelar()
})()
