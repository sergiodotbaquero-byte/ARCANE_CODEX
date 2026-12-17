/* Codex Hobby Center — la tienda: catálogo, buscador, filtros, ficha de carta, carrito,
   destacadas, ediciones y piezas visuales (sello, cielos estrellados, modos noche y pergamino). */
(function () {
  "use strict"

  var CFG = window.AC_CONFIG || {}
  var TIENDA = CFG.tienda || "Codex Hobby Center"
  var M = window.AC_MTG
  var D = window.AC_DATA
  var B = window.AC_BUSQUEDA
  var V = window.AC_VISUAL
  var K = window.AC_COMPRA // piezas de la compra (assets/js/compra.js)
  var esc = V.esc
  var raiz = document.getElementById("raiz")
  // ?carta=… : esta pestaña muestra una sola carta (index.html lo marca antes de pintar)
  var vistaCarta = document.documentElement.dataset.vista === "carta"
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

  /* =============================================================== tema */

  // Los dos modos de la marca: «noche» (la versión maestra, por defecto) y «pergamino»
  var cielosTema = [] // cielos cuyo fondo cambia con el modo: sus estrellas cambian de tinta
  function tintaCielo() {
    return raiz.dataset.theme === "light" ? V.PALETA.zafiro : V.PALETA.pergamino
  }
  function iconoTema(oscuro) {
    return oscuro
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg>'
  }
  function aplicarTema(t) {
    var noche = t !== "light"
    raiz.dataset.theme = noche ? "dark" : "light"
    document.documentElement.style.colorScheme = noche ? "dark" : "light"
    document.body.style.background = noche ? V.PALETA.noche : V.PALETA.pergamino
    var meta = $('meta[name="theme-color"]')
    if (meta) meta.content = noche ? V.PALETA.noche : V.PALETA.pergamino
    $$("[data-tema]").forEach(function (b) {
      b.innerHTML = iconoTema(noche)
      b.setAttribute("aria-label", noche ? "Cambiar a modo pergamino (claro)" : "Cambiar a modo noche (oscuro)")
    })
    $$("[data-tema-nombre]").forEach(function (el) { el.textContent = noche ? "Modo noche" : "Modo pergamino" })
    cielosTema.forEach(function (f) { f.tinta(tintaCielo()) })
  }
  aplicarTema(almacen.leer("ac-tema", "dark"))
  $$("[data-tema]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = raiz.dataset.theme === "dark" ? "light" : "dark"
      almacen.guardar("ac-tema", t)
      aplicarTema(t)
    })
  })

  /* ====================================================== piezas fijas */

  // el sello de la marca, el astrolabio y las estrellas de cuatro puntas
  $$("[data-logo]").forEach(function (el) {
    el.outerHTML = V.logo({ tam: +el.dataset.logo, titulo: el.dataset.titulo, vivo: el.hasAttribute("data-vivo"), clase: el.dataset.clase })
  })
  $$("[data-astrolabio]").forEach(function (el) {
    el.outerHTML = V.astrolabio()
  })
  $$("[data-chispa]").forEach(function (el) {
    var b = document.createElement("button")
    b.type = "button"
    b.className = "ac-chispa"
    b.tabIndex = -1
    b.setAttribute("aria-label", "Girar la estrella")
    b.innerHTML = V.chispa(+el.dataset.chispa || 24)
    var vueltas = 0
    b.addEventListener("click", function () {
      vueltas++
      b.style.transform = "rotate(" + vueltas * 90 + "deg)"
    })
    el.replaceWith(b)
  })

  $("#tarjetaCinta").innerHTML = V.marquesina(TIENDA, { duracion: 24 })

  // banda de cuero: la luz de vela sigue al puntero
  var banda = $("#banda")
  if (banda && !V.reducido) {
    banda.addEventListener("pointermove", function (e) {
      var r = banda.getBoundingClientRect()
      banda.style.setProperty("--lx", Math.round(e.clientX - r.left) + "px")
      banda.style.setProperty("--ly", Math.round(e.clientY - r.top) + "px")
    })
  }

  /* ============================================================ cielos */

  // Cielos estrellados en canvas. Tocar el cielo del inicio o del pie enciende una estrella.
  var encendidas = 0
  function alEncender() {
    encendidas++
    $("#encendidas").textContent = "· " + encendidas + (encendidas === 1 ? " encendida" : " encendidas")
  }
  if (!vistaCarta) cielosTema.push(new V.CampoEstelar($("#cielo"), { seed: 102, densidad: 1, tinta: tintaCielo(), eventos: $("#inicio"), fugaces: true, alEncender: alEncender, despejar: $$(".ac-hero-title, .ac-hero-sello .ac-logo") }))
  new V.CampoEstelar($("#bandaPie"), { seed: 106, densidad: 1.3, fugaces: true, alEncender: alEncender, despejar: $$("#bandaPie .ac-rotulo") })
  new V.CampoEstelar($("#carritoCabeza"), { seed: 107, densidad: 1.6, interactivo: false })

  /* ========================================================= navegación */

  // en la pestaña de una carta, los enlaces a las secciones llevan a la página completa
  var PAGINA = vistaCarta ? location.pathname : ""
  if (vistaCarta) $$('a[href^="#"]').forEach(function (a) { a.setAttribute("href", PAGINA + a.getAttribute("href")) })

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
     A partir de aquí todo depende del inventario: el publicado (data/inventario.js)
     más lo que haya cambiado desde entonces en la base de datos (conexion.js)
     =================================================================== */
  window.AC_NUBE.lista.then(arrancar)
  function arrancar() {
  var NUBE = window.AC_NUBE
  if (!D || !D.productos || !D.cartas) {
    $("#conteo").textContent = "Falta el inventario"
    var v0 = $("#vacio")
    v0.hidden = false
    v0.innerHTML = "<h3>No encontré el inventario.</h3><p>Genera <code>data/inventario.js</code> ejecutando <code>python scripts/construir_inventario.py</code> en la carpeta del proyecto.</p>"
    return
  }

  var PR = window.AC_PRECIOS || null, PRECIO = window.AC_PRECIO
  var fechaPrecios = PRECIO.unir(D, PR) // primero los precios: van en el mismo orden que el inventario publicado
  var alDia = NUBE.aplicar(D) // ¿las copias que se ven son las de este momento?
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
  // La cuenta está en precio.js, que también usan el servidor y el panel
  var TASA = PRECIO.tasa(CFG, PR)
  var porClave = {}
  // porCarta: las versiones en stock de cada impresión (acabado, estado e idioma), como las ofrece la ficha
  var porCarta = {}
  P.forEach(function (p, i) {
    p.k = C[p.c].id + "|" + p.f + "|" + p.cd + "|" + p.lg
    p.$ = PRECIO.calcular(CFG, TASA.valor, { u: p.u, f: p.f, cd: p.cd, r: C[p.c].r, pf: p.pf })
    porClave[p.k] = i
    ;(porCarta[p.c] || (porCarta[p.c] = [])).push(i)
  })
  var ORDEN_ACABADO = { n: 0, f: 1, e: 2 }, ORDEN_ESTADO = { NM: 0, LP: 1, MP: 2, HP: 3, DMG: 4 }
  function ordenVersiones(a, b) {
    var x = P[a], y = P[b]
    return (ORDEN_ACABADO[x.f] - ORDEN_ACABADO[y.f]) || ((ORDEN_ESTADO[x.cd] || 9) - (ORDEN_ESTADO[y.cd] || 9)) ||
      ((x.lg === "en" ? 0 : 1) - (y.lg === "en" ? 0 : 1)) || x.lg.localeCompare(y.lg) || x.$ - y.$
  }
  Object.keys(porCarta).forEach(function (c) { porCarta[c].sort(ordenVersiones) })

  B.iniciar(D, { precio: function (p) { return p.$ } })

  /* ------------------------------------------------- utilidades de carta */

  // En Magic casi todas las cartas son en inglés: así se muestran siempre, salvo que la búsqueda
  // esté en español (lo reconoce AC_BUSQUEDA.idioma) o que la persona lo pida con el botón EN/ES.
  var idiomaVista = "en"
  function nombreEn(c, l) {
    return l === "es" && c.es && c.es[0] ? c.es[0] : c.n
  }
  // El segundo nombre: en español, el original en inglés; si la copia física es de otro idioma,
  // el nombre que trae impreso; si no, ninguno.
  function subnombreEn(c, l) {
    if (nombreEn(c, l) !== c.n) return c.n
    return c.lang !== "en" && c.pn && c.pn !== c.n ? c.pn : ""
  }
  function nombre(c) {
    return nombreEn(c, idiomaVista)
  }

  // La dirección propia de una carta: su edición y su número (y el idioma, si no es inglés). Con
  // ella se abre en otra pestaña, se comparte o se guarda en favoritos: ?carta=fdn-212
  function claveCarta(c) {
    return c.s + "-" + c.cn + (c.lang && c.lang !== "en" ? "-" + c.lang : "")
  }
  function claveVersion(p) {
    return [p.f, p.cd, p.lg].join("-").toLowerCase()
  }
  function enlaceCarta(i, l) {
    var p = P[i]
    return "?carta=" + encodeURIComponent(claveCarta(C[p.c])) + (porCarta[p.c][0] !== i ? "&v=" + claveVersion(p) : "") + (l === "es" ? "&nombres=es" : "")
  }
  var PESTANA = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5L7.8 8.2M11.8 9.6v3.9H2.5V4.2h3.9"/></svg>'
  function botonPestana(url, n) {
    return '<a class="ac-abrir" href="' + esc(url) + '" target="_blank" rel="noopener" aria-label="Abrir ' + esc(n) + ' en otra pestaña" title="Abrir en otra pestaña">' + PESTANA + "</a>"
  }
  // Ctrl, ⌘, Mayús o Alt con el clic: el enlace se deja al navegador, que abre otra pestaña o ventana
  function paraElNavegador(e) {
    return e.ctrlKey || e.metaKey || e.shiftKey || e.altKey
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
    return '<div class="ac-ph" style="background:' + V.cieloCss(V.hashStr(c.id), { estrellas: 18 }) + '"><span>' + esc(nombre(c)) + "</span></div>"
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
    // "AAAA-MM-DD" es un día del calendario: se lee en hora local (new Date() lo tomaría
    // como medianoche UTC, que en Colombia todavía es el día anterior)
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
    var d = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(iso)
    if (isNaN(d)) return iso
    return d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })
  }

  /* ---------------------------------------------------------- resumen */

  var total = 0, raras = 0, oracles = new Set(), foils = 0, conSet = new Set()
  P.forEach(function (p) {
    total += p.q
    var c = C[p.c]
    oracles.add(c.o || c.id)
    conSet.add(c.s)
    if (c.r === "r" || c.r === "m") raras += p.q
    if (p.f !== "n") foils += p.q
  })
  var nSets = conSet.size
  $("#heroNumero").textContent = total.toLocaleString("es-CO")
  $("#navNumero").textContent = cartasTxt(total)
  $("#credito").textContent = TIENDA + " · " + (alDia ? "Inventario al momento" : "Inventario del " + fechaLarga(D.generado))
  $("#catalogoTotal").textContent = cartasTxt(total) + " en stock"
  var fechaCat = $("#catalogoFecha")
  fechaCat.textContent = "Precios del " + fechaLarga(fechaPrecios)
  if (TASA.fuente) {
    // la licencia de los datos de la TRM (CC BY-SA 4.0) pide dar crédito a la fuente
    var trmTxt
    try {
      trmTxt = new Intl.NumberFormat(CFG.locale || "es-CO", { style: "currency", currency: CFG.moneda, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(TASA.valor)
    } catch (e) {
      trmTxt = formato(TASA.valor)
    }
    fechaCat.textContent += " · TRM " + trmTxt
    fechaCat.title = "TRM certificada por la Superintendencia Financiera de Colombia" +
      (TASA.desde ? ", vigente del " + fechaLarga(TASA.desde) + " al " + fechaLarga(TASA.hasta || TASA.desde) : "")
    var legal = $(".ac-legal")
    if (legal) legal.textContent += " Los precios en pesos usan la TRM certificada por la Superintendencia Financiera de Colombia (datos.gov.co)."
  }
  $("#copy").textContent = "© " + new Date().getFullYear() + " " + TIENDA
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
  var estado = { q: "", orden: "relevancia", panel: panelVacio(), res: [], grupos: [], analisis: null, mostrados: 0 }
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
        // entre las impresiones de una misma carta van primero las copias en el idioma de la búsqueda
        var ajena = function (x) { return P[x.i].lg === idiomaVista ? 0 : 1 }
        cmp = hayTexto
          ? function (x, y) { return y.s - x.s || popularidad(C[P[x.i].c]) - popularidad(C[P[y.i].c]) || ajena(x) - ajena(y) || porPrecio(x, y) }
          : porPrecio
    }
    if (hayTexto && estado.orden !== "relevancia") {
      // con texto buscado, las coincidencias por nombre van primero en cualquier orden
      var base = cmp
      cmp = function (x, y) { return (x.d === 1 ? 0 : 1) - (y.d === 1 ? 0 : 1) || base(x, y) }
    }
    r.sort(cmp)
  }

  // Qué tan buscada es una carta, como en TOP DECK: cuánto se juega (puesto en EDHREC) y cuánto
  // vale (USD). Pesa más lo que vale: una carta que todos tienen es popular, pero no codiciada.
  // 3: de las más codiciadas · 2: muy buscada · 1: un aura tenue · 0: nada.
  function brillo(c, usd) {
    var codiciada = usd > 0 ? Math.min(1, Math.log10(usd + 1) / 2) : 0
    var jugada = c.er > 0 ? Math.max(0, 1 - Math.log(c.er) / Math.log(30000)) : null
    var s = jugada === null ? codiciada * 0.85 : 0.35 * jugada + 0.65 * codiciada
    return s >= 0.78 ? 3 : s >= 0.6 ? 2 : s >= 0.45 ? 1 : 0
  }
  function unicos(lista) {
    return lista.filter(function (v, k) { return lista.indexOf(v) === k })
  }
  var BOLSA = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>'

  // El botón de la bolsa de una carta del catálogo: agrega la versión más barata que quede libre
  function botonBolsa(items, n) {
    var en = 0, libres = 0
    items.forEach(function (i) {
      var p = P[i], x = carrito[p.k] || 0
      en += x
      libres += Math.max(0, p.q - x)
    })
    return '<button type="button" class="ac-add" data-agregar-de="' + items.join(",") + '" data-en-carrito="' + (en > 0) + '"' + (libres <= 0 ? " disabled" : "") +
      ' aria-label="Agregar ' + esc(n) + ' al carrito" title="' + (libres <= 0 ? "Ya tienes todas las copias en tu pedido" : "Agregar al carrito") + '">' +
      BOLSA + (en ? "<span>" + en + "</span>" : "") + "</button>"
  }

  // Una impresión del catálogo con las versiones que pasan los filtros, como la vitrina de TOP DECK:
  // precio «desde» si cuestan distinto, los estados e idiomas que hay y la bolsa para agregar rápido.
  // Un clic en la carta abre la vista rápida para elegir la versión; con la rueda del ratón, Ctrl o el
  // botón de la flecha se abre en otra pestaña. Detrás, un aura según qué tan buscada es.
  function tarjeta(g, k) {
    var items = g.items, c = C[g.c], n = nombre(c), src = imagen(c, "normal"), icono = iconoSet(c.s)
    // si la búsqueda en inglés dio con ella por su nombre en español, se muestra para que se entienda
    var sub = subnombreEn(c, idiomaVista) || (g.d === 1 && estado.texto && idiomaVista === "en" && B.porEspanol(g.c, estado.texto) ? c.es[0] : "")
    var mejor = items[0], copias = 0, usd = 0
    items.forEach(function (i) {
      var p = P[i]
      if (p.$ < P[mejor].$) mejor = i
      copias += p.q
      if (p.u > usd) usd = p.u
    })
    var precios = unicos(items.map(function (i) { return P[i].$ })).length
    var foils = items.filter(function (i) { return P[i].f !== "n" }).length
    var estados = unicos(items.map(function (i) { return P[i].cd }))
    var idiomas = unicos(items.map(function (i) { return P[i].lg }))
    var aura = brillo(c, usd), donde = g.d, url = enlaceCarta(mejor, idiomaVista)
    return (
      '<article class="ac-tile" style="animation-delay:' + (k % 12) * 28 + 'ms">' +
      '<div class="ac-tile-arte">' + (aura ? '<span class="ac-aura" data-glow="' + aura + '" aria-hidden="true"></span>' : "") +
      '<a class="ac-tile-img" href="' + esc(url) + '" data-ficha="' + mejor + '" data-foil="' + (foils === items.length) + '"' + (aura ? ' data-glow="' + aura + '"' : "") + ' draggable="false" tabindex="-1" aria-label="Vista rápida de ' + esc(n) + '">' +
      (src ? '<img src="' + src + '" alt="" loading="lazy" decoding="async" width="244" height="340">' : marcador(c)) +
      '<span class="ac-glare" aria-hidden="true"></span>' +
      (foils ? '<span class="ac-tile-badges"><span class="ac-tag ac-tag-foil">' + (foils === items.length ? "Foil" : "También foil") + "</span></span>" : "") +
      "</a></div>" +
      '<div class="ac-tile-body">' +
      '<div class="ac-tile-top"><span class="ac-set" title="' + esc(nombreSet(c.s)) + '">' + (icono ? '<img src="' + icono + '" alt="" loading="lazy">' : "") + "<span>" + esc(c.s) + " · " + esc(c.cn) + '</span></span><span class="ac-rar" data-r="' + c.r + '" title="' + M.rarezas[c.r] + '"></span></div>' +
      '<h3 class="ac-tile-name"><a href="' + esc(url) + '" data-ficha="' + mejor + '">' + esc(n) + "</a></h3>" +
      (sub ? '<p class="ac-tile-sub">' + esc(sub) + "</p>" : "") +
      (c.a ? '<p class="ac-tile-ilus" title="Ilustración de ' + esc(c.a) + '">Ilus. ' + esc(c.a) + "</p>" : "") +
      '<div class="ac-tags">' +
      estados.map(function (e) { return '<span class="ac-tag ac-tag-cd" title="' + esc(M.condiciones[e] || e) + '">' + esc(e) + "</span>" }).join("") +
      idiomas.map(function (l) { return '<span class="ac-tag ac-tag-lg" title="' + esc(M.idiomas[l] || l) + '">' + esc(l.toUpperCase()) + "</span>" }).join("") +
      (donde === 2 ? '<span class="ac-tag ac-tag-match">en el tipo</span>' : donde === 3 ? '<span class="ac-tag ac-tag-match">en el texto</span>' : donde === 4 ? '<span class="ac-tag ac-tag-match">por su efecto</span>' : "") +
      "</div>" +
      '<div class="ac-tile-foot"><span class="ac-price">' + (precios > 1 ? "<small>Desde</small>" : "") + formato(P[mejor].$) + '</span><span class="ac-stock">' + cantidadTxt(copias) + "</span>" +
      botonPestana(url, n) + botonBolsa(items, n) + "</div>" +
      "</div></article>"
    )
  }

  // Junta las versiones de una misma impresión (acabado, estado, idioma) en una sola carta del
  // catálogo. Cada grupo toma el lugar de su primer resultado: al ordenar por precio, el de su
  // versión más barata (o la más cara, de mayor a menor).
  function agrupar(r) {
    var por = {}, lista = []
    r.forEach(function (x) {
      var c = P[x.i].c, g = por[c]
      if (!g) {
        g = por[c] = { c: c, items: [], d: x.d || 0 }
        lista.push(g)
      }
      g.items.push(x.i)
    })
    lista.forEach(function (g) { g.items.sort(ordenVersiones) })
    return lista
  }

  // Cuántas cartas caben por fila lo decide la hoja de estilos; se mide solo cuando cambia el ancho
  var fila = 1
  function medirFila() { fila = parseInt(getComputedStyle(grid).getPropertyValue("--col"), 10) || 1 }
  medirFila()
  if (window.ResizeObserver) new ResizeObserver(medirFila).observe(grid)

  function mostrarMas() {
    // de a filas completas, para que la última no quede a medias mientras se siguen cargando
    var desde = estado.mostrados, hasta = Math.min(estado.grupos.length, Math.ceil((desde + PAG) / fila) * fila)
    var html = ""
    for (var k = desde; k < hasta; k++) html += tarjeta(estado.grupos[k], k)
    grid.insertAdjacentHTML("beforeend", html)
    estado.mostrados = hasta
    masBtn.hidden = hasta >= estado.grupos.length
    masBtn.textContent = "Cargar más (" + (estado.grupos.length - hasta).toLocaleString("es-CO") + ")"
  }

  // El idioma lo decide cada búsqueda. El botón EN/ES lo cambia para esa misma búsqueda; la
  // siguiente vuelve a decidir sola.
  var idiomaElegido = null
  function decidirIdioma() {
    if (idiomaElegido && idiomaElegido.q === estado.q) return idiomaElegido.l
    idiomaElegido = null
    var pedidos = estado.panel.idiomas
    return pedidos.length === 1 && pedidos[0] === "es" ? "es" : B.idioma(estado.q)
  }
  var botonesIdioma = $$("[data-idioma-nombres]")
  botonesIdioma.forEach(function (b) {
    b.addEventListener("click", function () {
      idiomaElegido = { q: estado.q, l: b.dataset.idiomaNombres }
      buscar()
    })
  })

  // Una búsqueda o un filtro nuevos se ven desde la primera carta, aunque la página estuviera más abajo.
  // Arriba queda fija la barra de búsqueda o, en el teléfono, solo el encabezado (64 px).
  var barra = $("#barra"), resultados = $("#resultados")
  function sobraArriba() {
    return Math.max(64, barra.getBoundingClientRect().bottom) + 12 - resultados.getBoundingClientRect().top
  }

  function buscar() {
    // se mide antes de cambiar nada, para no obligar al navegador a acomodar la página dos veces
    var abajo = sobraArriba() > 16
    var a = B.analizar(estado.q)
    var r = B.ejecutar(a, estado.panel)
    estado.texto = a.grupos.map(function (g) { return g.texto }).join(" ").trim()
    idiomaVista = decidirIdioma()
    botonesIdioma.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.idiomaNombres === idiomaVista)) })
    ordenar(r, a)
    estado.analisis = a
    estado.res = r
    estado.grupos = agrupar(r)
    estado.mostrados = 0
    grid.innerHTML = ""
    var copias = 0, ng = estado.grupos.length
    r.forEach(function (x) { copias += P[x.i].q })
    conteo.textContent = ng
      ? cartasTxt(ng) + " · " + copias.toLocaleString("es-CO") + (copias === 1 ? " copia" : " copias")
      : "Sin resultados"
    $("#verResultados").textContent = "Ver " + cartasTxt(ng)
    interpretar(a, estado.grupos)
    pintarActivos(a)
    if (r.length) {
      vacio.hidden = true
      mostrarMas()
    } else {
      masBtn.hidden = true
      pintarVacio(a)
    }
    $("#limpiarQ").hidden = !estado.q
    if (abajo) window.scrollBy({ top: -sobraArriba(), behavior: "instant" })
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
    var con = B.concepto(g.texto), partes = []
    if (nombreCoincide) partes.push(nombreCoincide.toLocaleString("es-CO") + " por nombre")
    if (efecto && con) partes.push(efecto.toLocaleString("es-CO") + " que " + con.etiqueta)
    if (otras) partes.push(otras.toLocaleString("es-CO") + " por tipo o texto")
    el.textContent = nombreCoincide
      ? partes.length > 1 ? partes.join(" · ") : ""
      : efecto && con
        ? "Cartas que " + con.etiqueta + (otras ? " · " + otras.toLocaleString("es-CO") + " más por tipo o texto" : "")
        : "Ningún nombre coincide: estas lo dicen en el tipo o en el texto"
  }

  function pintarVacio(a) {
    var g = a.grupos[0], texto = g && g.texto
    var html = V.chispa(28) + '<h3>No encontramos esa carta.</h3>'
    var sug = texto ? B.sugerencias(texto, 5) : []
    if (sug.length) {
      html += "<p>¿Quisiste decir…?</p><div class=\"ac-filters\">" + sug.map(function (s) {
        return '<button type="button" class="ac-filter" data-sugerencia="' + esc(s.n) + '">' + esc(s.n) + "</button>"
      }).join("") + "</div>"
    } else {
      html += "<p>Prueba con menos filtros o con otra forma de escribir el nombre.</p>"
    }
    if (a.invalidos.length) html += '<p class="ac-mini">No entendí: ' + a.invalidos.map(esc).join(", ") + ". Escribe solo el nombre de la carta o usa los filtros.</p>"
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
  // Al bajar por el catálogo las cartas se cargan solas. Cuando un enlace lleva a una sección de más
  // abajo (Ediciones, Cómo comprar) no: las cartas nuevas la empujarían y nunca se llegaría.
  var deViaje = location.hash ? setTimeout(llegar, 4000) : 0 // la página también se abre en una sección
  function llegar() { deViaje = 0 }
  document.addEventListener("click", function (e) {
    if (!e.target.closest('a[href^="#"]')) return
    clearTimeout(deViaje)
    deViaje = setTimeout(llegar, 2500)
  })
  window.addEventListener("scrollend", function () {
    if (!deViaje) return
    clearTimeout(deViaje)
    deViaje = setTimeout(llegar, 200)
  })
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(
      function (es) {
        var fin = es[es.length - 1]
        // si el final de la lista ya quedó arriba de la pantalla, la persona está en otra sección
        if (!fin.isIntersecting || deViaje || fin.boundingClientRect.top < 0) return
        if (estado.mostrados < estado.grupos.length && estado.mostrados > 0) mostrarMas()
      },
      { rootMargin: "700px 0px" },
    ).observe($("#centinela"))
  }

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
  // En pantallas anchas los filtros son un menú de cuatro columnas bajo el buscador; en el teléfono,
  // un cajón con una sola, en el orden en que se escriben aquí.
  var pantallaAncha = window.matchMedia("(min-width: 720px)")
  var COLUMNAS = [["color", "precio", "formato", "stock"], ["tipo", "claves", "especiales"], ["mv", "rareza", "acabado", "pt", "produce"], ["edicion", "texto", "anio", "borde"]]
  var GRUPOS = {}, ordenGrupo = 0
  // abierto: true, siempre; "ancha", solo si hay espacio para mostrarlo de entrada
  function grupo(id, titulo, cuerpo, abierto) {
    GRUPOS[id] = '<details class="ac-grp" data-grupo="' + id + '" style="order:' + ordenGrupo++ + '"' + (abierto === true || (abierto && pantallaAncha.matches) ? " open" : "") + "><summary>" + titulo + '<b class="ac-count" data-cuenta-grupo="' + id + '"></b></summary><div class="ac-grp-body">' + cuerpo + "</div></details>"
  }
  function rangoNum(a, b, ph1, ph2, paso) {
    return '<div class="ac-row"><input class="ac-num" type="number" inputmode="decimal" step="' + (paso || 1) + '" data-fnum="' + a + '" placeholder="' + ph1 + '" aria-label="' + ph1 + '"><span>a</span><input class="ac-num" type="number" inputmode="decimal" step="' + (paso || 1) + '" data-fnum="' + b + '" placeholder="' + ph2 + '" aria-label="' + ph2 + '"></div>'
  }

  var panelCuerpo = $("#panelCuerpo")
  ;[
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
    grupo("precio", "Precio (" + esc(CFG.moneda || "USD") + ")", rangoNum("precioMin", "precioMax", "Desde", "Hasta", CFG.redondeo || 1), "ancha"),
    grupo("formato", "Formato",
      '<label class="ac-select" style="width:100%"><span class="ac-sr">Legal en</span><select data-fsel="formato" style="width:100%"><option value="">Cualquier formato</option>' +
      D.formatos.filter(function (f) { return cuentaFormatos[f] && f !== "future" }).map(function (f) {
        return '<option value="' + f + '">Legal en ' + esc(M.formatos[f] || f) + " (" + cuentaFormatos[f] + ")</option>"
      }).join("") + "</select></label>", "ancha"),
    grupo("edicion", "Edición",
      '<input class="ac-txt" data-buscar-lista="sets" placeholder="Filtrar ediciones…" aria-label="Filtrar ediciones">' +
      '<div class="ac-checklist" data-lista="sets">' + listaSets.map(function (s) {
        var ic = iconoSet(s)
        return '<label class="ac-check" data-texto="' + esc(B.norm(s + " " + nombreSet(s))) + '"><input type="checkbox" data-f="sets" data-v="' + esc(s) + '">' + (ic ? '<img src="' + ic + '" alt="" loading="lazy">' : "<i></i>") + "<span>" + esc(nombreSet(s)) + "</span><em>" + cuentaSets.get(s) + "</em></label>"
      }).join("") + "</div>", "ancha"),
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
      '<div class="ac-filters">' + Array.from(cuentaIdiomas.keys()).map(function (l) { return chip("idiomas", l, M.idiomas[l] || l, cuentaIdiomas.get(l)) }).join("") + "</div>", "ancha"),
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
  ]
  panelCuerpo.innerHTML = COLUMNAS.map(function (ids) {
    return '<div class="ac-panel-col">' + ids.map(function (id) { return GRUPOS[id] }).join("") + "</div>"
  }).join("")

  // fuera del menú solo queda el atajo más usado: los colores
  $("#rapidos").innerHTML =
    '<div class="ac-pips" role="group" aria-label="Colores">' + COLORES.map(function (c) { return pip(c, "colores") }).join("") +
    '<button type="button" class="ac-pip ac-pip-m" data-fbool="multicolor" aria-pressed="false" title="Multicolor" aria-label="Multicolor">M</button></div>'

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
    ubicarPanel()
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

  // El menú de filtros se despliega bajo el buscador y lo sigue al desplazar la página. Los
  // resultados cambian al instante, detrás. En el teléfono es un cajón con su velo.
  var velo = $("#velo"), panel = $("#panel"), btnFiltros = $("#btnFiltros")
  function panelAbierto() {
    return raiz.dataset.panel === "abierto"
  }
  function ubicarPanel() {
    if (!panelAbierto()) return
    var y = barra.getBoundingClientRect().bottom + 4
    panel.style.top = pantallaAncha.matches ? Math.round(y) + "px" : ""
    panel.style.maxHeight = pantallaAncha.matches ? Math.max(260, Math.round(window.innerHeight - y - 16)) + "px" : ""
  }
  function abrirPanel() {
    raiz.dataset.panel = "abierto"
    btnFiltros.setAttribute("aria-expanded", "true")
    if (pantallaAncha.matches) {
      // si debajo queda poco espacio, la página sube hasta que la barra se queda fija
      var caja = barra.getBoundingClientRect()
      if (window.innerHeight - caja.bottom < 520 && caja.top > 64) window.scrollBy({ top: caja.top - 64, behavior: V.reducido ? "instant" : "smooth" })
    } else {
      velo.hidden = false
      bloquearScroll(true)
    }
    ubicarPanel()
    panel.focus({ preventScroll: true })
  }
  function cerrarPanel(sinFoco) {
    if (!panelAbierto()) return
    delete raiz.dataset.panel
    btnFiltros.setAttribute("aria-expanded", "false")
    if (!pantallaAncha.matches || !velo.hidden) {
      velo.hidden = true
      bloquearScroll(false)
    }
    if (sinFoco !== true) btnFiltros.focus({ preventScroll: true })
  }
  btnFiltros.addEventListener("click", function () {
    if (panelAbierto()) cerrarPanel()
    else abrirPanel()
  })
  $$("[data-cerrar-panel]").forEach(function (b) { b.addEventListener("click", cerrarPanel) })
  window.addEventListener("scroll", ubicarPanel, { passive: true })
  window.addEventListener("resize", ubicarPanel)
  pantallaAncha.addEventListener("change", function () { cerrarPanel(true) })
  // un clic afuera lo cierra; quitar un filtro activo, no
  document.addEventListener("click", function (e) {
    if (!panelAbierto() || !pantallaAncha.matches) return
    var camino = e.composedPath()
    if (camino.indexOf(panel) < 0 && camino.indexOf(btnFiltros) < 0 && camino.indexOf($("#activos")) < 0) cerrarPanel(true)
  })
  inputQ.addEventListener("focus", function () { cerrarPanel(true) })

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
  // La copia más barata en el idioma de la búsqueda; si no hay, la más barata de todas
  function mejorEnIdioma(lista, l) {
    var suyas = lista.filter(function (i) { return P[i].lg === l })
    return mejorProducto(suyas.length ? suyas : lista)
  }

  $$("form[data-buscador]").forEach(function (form) {
    var input = $("input", form), lista = $(".ac-ac", form), items = [], sel = -1, idioma = "en", esInicio = form.dataset.buscador === "inicio"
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
      idioma = B.idioma(q)
      lista.innerHTML = items.map(function (it, k) {
        it.i = mejorEnIdioma(it.productos, idioma)
        var p = P[it.i], c = C[p.c], n = nombreEn(c, idioma), nver = it.productos.length
        var sub = subnombreEn(c, idioma) || (idioma === "en" && B.porEspanol(it.carta, q) ? C[it.carta].es[0] : "")
        var desde = nver > 1 && p.$ <= P[mejorProducto(it.productos)].$
        return '<li role="option" id="' + lista.id + "-" + k + '" data-k="' + k + '" aria-selected="false">' +
          (c.img ? '<img src="' + imagen(c, "small") + '" alt="" loading="lazy">' : "<span></span>") +
          "<div><b>" + resaltar(n, q) + "</b><small>" + (sub ? resaltar(sub, q) + " · " : "") + esc(nombreSet(c.s)) + "</small></div>" +
          '<span class="ac-ac-price">' + (desde ? "desde " : "") + formato(p.$) + "<small>" + (nver > 1 ? nver + " versiones" : cantidadTxt(p.q)) + "</small></span></li>"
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
      abrirFicha(it.i, idioma)
    }
    function elegirEnPestana(k) {
      if (items[k]) window.open(enlaceCarta(items[k].i, idioma), "_blank", "noopener")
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
      if (!li) return
      if (e.ctrlKey || e.metaKey) elegirEnPestana(+li.dataset.k)
      else elegir(+li.dataset.k)
    })
    // la rueda del ratón abre la sugerencia en otra pestaña, como cualquier enlace
    lista.addEventListener("auxclick", function (e) {
      var li = e.button === 1 && e.target.closest("li[data-k]")
      if (li) elegirEnPestana(+li.dataset.k)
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

  // Lo que está en el carrito pero no en el catálogo. Con el inventario al día, se vendió; si esta vez
  // no llegaron las novedades puede ser una carta recién subida: se conserva sin mostrarla.
  var enEspera = {}, agotadas = []
  function leerCarrito() {
    var guardado = almacen.leer("ac-carrito", {}) || {}, limpio = {}
    enEspera = {}
    agotadas = []
    Object.keys(guardado).forEach(function (k) {
      var i = porClave[k], n = Math.max(0, guardado[k] | 0)
      if (i === undefined) {
        if (alDia) agotadas.push(k)
        else if (n) enEspera[k] = n
      } else if (Math.min(P[i].q, n)) limpio[k] = Math.min(P[i].q, n)
    })
    return limpio
  }
  var carrito = leerCarrito()
  // quieto: el cambio vino de un selector de cantidad del carrito, que ya se actualizó solo
  function guardarCarrito(quieto) {
    almacen.guardar("ac-carrito", Object.assign({}, enEspera, carrito))
    pintarCarrito(quieto)
    refrescarBotones()
    if (vistaCarta) pintarFicha()
  }
  // El carrito es uno solo aunque haya cartas abiertas en varias pestañas: lo que cambia en una se
  // ve en las demás, y ninguna guarda encima una copia vieja.
  function recargarCarrito() {
    carrito = leerCarrito()
    pintarCarrito()
    refrescarBotones()
    if (vistaCarta || !ficha.hidden) pintarFicha()
    var metodo = $("#formCheckout [name=entrega]:checked")
    if (metodo && !checkout.hidden) $(".ac-co-side", checkoutCaja).innerHTML = resumenHTML(metodo.value)
  }
  window.addEventListener("storage", function (e) {
    if (e.key === "ac-carrito" || e.key === null) recargarCarrito()
    else if (e.key === "ac-tema") aplicarTema(almacen.leer("ac-tema", "dark"))
  })
  window.addEventListener("pageshow", function (e) { if (e.persisted) recargarCarrito() })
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
  // Con el servidor, el número lo pone la tienda al recibir el pedido; sin él, sale de lo que lleva
  function numeroPedido() {
    if (NUBE.activa) return ""
    var claves = Object.keys(carrito).sort().map(function (k) { return k + "x" + carrito[k] }).join(",")
    return "#" + String(1000 + (V.hashStr(claves || "vacio") % 9000))
  }
  function libresDe(i) {
    return Math.max(0, P[i].q - (carrito[P[i].k] || 0))
  }

  // origen: el elemento (o rectángulo) de donde sale la carta volando hacia el carrito
  function agregar(i, cant, origen) {
    var p = P[i], actual = carrito[p.k] || 0, nuevo = Math.min(p.q, actual + (cant || 1))
    if (nuevo === actual) {
      aviso("Ya tienes todas las copias disponibles (" + p.q + ").")
      return false
    }
    carrito[p.k] = nuevo
    K.volar(origen)
    guardarCarrito()
    $$("[data-cuenta]").forEach(function (c) {
      c.classList.remove("ac-bump")
      void c.offsetWidth
      c.classList.add("ac-bump")
    })
    var n = nuevo - actual
    aviso("«" + C[p.c].n + "»" + (n > 1 ? " ×" + n : "") + " ya está en tu pedido.", "Ver pedido", abrirCarrito)
    marcarPaso(2)
    return true
  }
  function agregarDeGrupo(items, origen) {
    var libres = items.filter(function (i) { return libresDe(i) > 0 })
    if (!libres.length) {
      aviso("Ya tienes todas las copias de esta carta en tu pedido.")
      return
    }
    agregar(mejorProducto(libres), 1, origen)
  }
  function fijarCantidad(i, n, quieto) {
    var p = P[i]
    n = Math.max(0, Math.min(p.q, n))
    if (n) carrito[p.k] = n
    else delete carrito[p.k]
    guardarCarrito(quieto)
  }
  function quitar(i) {
    var k = P[i].k, antes = carrito[k] || 0, orden = Object.keys(carrito)
    if (!antes) return
    fijarCantidad(i, 0)
    aviso("Quitaste «" + C[P[i].c].n + "» del pedido.", "Deshacer", function () {
      // vuelve a su lugar en la lista, sin tocar lo que haya cambiado mientras tanto
      var nuevo = {}
      orden.forEach(function (x) {
        if (x === k) nuevo[x] = Math.min(P[i].q, antes)
        else if (carrito[x]) nuevo[x] = carrito[x]
      })
      Object.keys(carrito).forEach(function (x) { if (!(x in nuevo)) nuevo[x] = carrito[x] })
      carrito = nuevo
      guardarCarrito()
    })
  }
  // Las copias que quedan según el servidor: [{ k, quedan }]. El pedido se ajusta a lo que hay.
  function ponerCopias(lista) {
    lista.forEach(function (x) {
      var i = porClave[x.k]
      if (i !== undefined) P[i].q = x.quedan
      if (carrito[x.k] > x.quedan) carrito[x.k] = x.quedan
      if (!carrito[x.k]) delete carrito[x.k]
    })
    guardarCarrito()
  }
  function refrescarBotones() {
    $$("[data-agregar]").forEach(function (b) {
      var p = P[+b.dataset.agregar], n = carrito[p.k] || 0
      b.dataset.enCarrito = String(n > 0)
      b.disabled = n >= p.q
      if (b.classList.contains("ac-add") && !b.dataset.texto) b.textContent = n ? n + "/" + p.q : "+"
    })
    $$("[data-agregar-de]").forEach(function (b) {
      var en = 0, hay = 0, libres = 0
      b.dataset.agregarDe.split(",").forEach(function (s) {
        var p = P[+s], x = carrito[p.k] || 0
        en += x
        hay += p.q
        libres += Math.max(0, p.q - x)
      })
      b.dataset.enCarrito = String(en > 0)
      b.disabled = libres <= 0
      b.title = libres > 0 ? "Agregar al carrito" : hay ? "Ya tienes todas las copias en tu pedido" : "Agotada"
      var copias = b.parentNode.querySelector(".ac-stock")
      if (copias) copias.textContent = hay ? cantidadTxt(hay) : "Agotada"
      var cuenta = b.querySelector("span")
      if (en && !cuenta) b.insertAdjacentHTML("beforeend", "<span>" + en + "</span>")
      else if (en) cuenta.textContent = en
      else if (cuenta) cuenta.remove()
    })
  }

  var cajon = $("#carrito")
  // sin la barra de desplazamiento la página se ensancharía: su lugar se guarda para que nada salte
  function bloquearScroll(si) {
    var h = document.documentElement
    if (si && h.style.overflow !== "hidden") h.style.paddingRight = window.innerWidth - h.clientWidth + "px"
    if (!si) h.style.paddingRight = ""
    h.style.overflow = si ? "hidden" : ""
  }
  var focoPrevio = null
  function abrirCarrito() {
    callarAviso()
    cerrarPanel(true)
    // si la ficha o el pedido están abiertos, ceden su lugar (el foco vuelve luego a donde estaba antes)
    var abierto = modalAbierto()
    if (abierto) abierto.hidden = true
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

  var PAPELERA = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5h11M6.5 4.5V3h3v1.5M4 4.5l.7 8.6a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9l.7-8.6"/></svg>'
  function detalleVersion(p) {
    var c = C[p.c]
    return [c.s.toUpperCase() + " #" + c.cn, M.acabados[p.f], p.cd, M.idiomas[p.lg] || p.lg].join(" · ")
  }
  // Una línea del pedido, como el morral de TOP DECK: la carta abre su ficha, el selector cuenta
  // (en cero la quita) y la papelera la saca de una vez. En el pedido las cartas van siempre con su
  // nombre en inglés, sin importar en qué idioma se buscaron.
  function lineaCarrito(x) {
    var p = P[x.i], c = C[p.c], n = c.n, sub = subnombreEn(c, "en"), enlace = ' href="' + esc(enlaceCarta(x.i)) + '" data-ficha="' + x.i + '"'
    return '<div class="ac-cart-item" data-linea="' + esc(p.k) + '">' +
      (c.img ? "<a" + enlace + ' tabindex="-1" aria-hidden="true"><img src="' + imagen(c, "small") + '" alt=""></a>' : "<span></span>") +
      "<div><a" + enlace + ' title="Ver ficha"><b>' + esc(n) + "</b></a>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "<small>" + esc(detalleVersion(p)) + "</small>" +
      '<div class="ac-cart-ctrl">' + K.cantidad({ id: "c:" + p.k, valor: x.n, min: 0, max: p.q, item: n }) +
      '<button type="button" class="ac-quitar" data-quitar="' + x.i + '" aria-label="Quitar ' + esc(n) + ' del pedido" title="Quitar del pedido">' + PAPELERA + "</button></div></div>" +
      '<span class="ac-price" data-linea-total>' + formato(p.$ * x.n) + "</span></div>"
  }
  function pintarCarrito(quieto) {
    var its = itemsCarrito(), r = resumenCarrito(), cont = $("#carritoLista")
    $$("[data-cuenta]").forEach(function (c) { c.textContent = r.n ? r.n : "" })
    $("#carritoCuenta").textContent = cartasTxt(r.n)
    K.cifra($("#carritoTotal"), r.t, formato)
    var gratis = envioGratisDesde(), env = $("#carritoEnvio")
    env.hidden = !r.n || !gratis
    if (gratis) env.textContent = r.t < gratis ? "Te faltan " + formato(gratis - r.t) + " para el envío gratis." : "Tu pedido viaja gratis."
    $("#carritoEnviar").disabled = !r.n
    $("#carritoCopiar").hidden = !r.n
    $("#carritoVaciar").hidden = !r.n
    if (!quieto) {
      if (!its.length) {
        var ult = ultimoPedido()
        cont.innerHTML = '<div class="ac-drawer-vacio">' + V.chispa(26) + "<h3>Tu pedido está vacío.</h3><p>Busca una carta, elige su versión y agrégala con la bolsa.</p>" +
          '<a class="ac-btn ac-btn-solid" href="' + PAGINA + '#catalogo" data-ir="catalogo" data-cerrar-carrito-link>Ir al catálogo</a>' +
          (ult ? '<button type="button" class="ac-linkbtn" data-ver-recibo>Ver tu último pedido (' + esc(ult.numero) + ")</button>" : "") + "</div>"
      } else cont.innerHTML = its.map(lineaCarrito).join("")
    }
    pintarTarjeta()
  }
  $("#carritoLista").addEventListener("ac-cantidad", function (e) {
    var i = porClave[e.detail.id.slice(2)]
    if (i === undefined) return
    // en cero la línea se va, con la opción de deshacer
    if (e.detail.valor <= 0) return quitar(i)
    fijarCantidad(i, e.detail.valor, true)
    var tot = e.target.closest(".ac-cart-item").querySelector("[data-linea-total]")
    if (tot) tot.textContent = formato(P[i].$ * e.detail.valor)
  })
  $("#carritoLista").addEventListener("click", function (e) {
    var q = e.target.closest("[data-quitar]")
    if (q) return quitar(+q.dataset.quitar)
    if (e.target.closest("[data-cerrar-carrito-link]")) cerrarCarrito()
    if (e.target.closest("[data-ver-recibo]")) {
      cerrarCarrito()
      abrirRecibo()
    }
  })
  $("#carritoVaciar").addEventListener("click", function () {
    if (!Object.keys(carrito).length) return
    var antes = carrito
    carrito = {}
    guardarCarrito()
    aviso("Vaciaste el pedido.", "Deshacer", function () {
      carrito = antes
      guardarCarrito()
    })
  })
  $("#carritoEnviar").addEventListener("click", abrirCheckout)
  $("#carritoCopiar").addEventListener("click", function () {
    if (resumenCarrito().n) copiar(textoPedido(borrador(datosGuardados())))
  })

  /* ------------------------------------------------------ el pedido */

  // Entregas (config.js → entrega): envío con costo fijo o por confirmar, y entrega en persona
  var ENTREGA = CFG.entrega || {}
  var hayPersonal = ENTREGA.personal !== ""
  function envioGratisDesde() {
    var g = ENTREGA.envio && Number(ENTREGA.envio.gratisDesde)
    return g > 0 ? g : 0
  }
  // null = el costo se confirma por mensaje
  function costoEntrega(metodo, subtotal) {
    if (metodo !== "envio") return 0
    var gratis = envioGratisDesde()
    if (gratis && subtotal >= gratis) return 0
    var c = ENTREGA.envio ? ENTREGA.envio.costo : null
    return c == null || c === "" || isNaN(Number(c)) ? null : Number(c)
  }
  function textoEntrega(costo) {
    return costo == null ? "Por confirmar" : costo ? formato(costo) : "Gratis"
  }

  function datosGuardados() {
    return almacen.leer("ac-cliente", null)
  }
  function ultimoPedido() {
    var p = almacen.leer("ac-ultimo-pedido", null)
    return p && typeof p.numero === "string" && Array.isArray(p.lineas) ? p : null
  }
  function lineasPedido() {
    return itemsCarrito().map(function (x) {
      var p = P[x.i], c = C[p.c]
      return {
        k: p.k, n: x.n, precio: p.$, nombre: c.n, sub: subnombreEn(c, "en"), img: c.img ? imagen(c, "small") : "",
        det: c.s.toUpperCase() + " #" + c.cn + " · " + M.acabados[p.f] + " · " + p.cd + " · " + p.lg.toUpperCase(),
      }
    })
  }
  // El pedido como queda escrito: el carrito de ahora y, si los hay, los datos del cliente y la entrega
  function borrador(datos) {
    var r = resumenCarrito(), e0, e = null
    datos = datos || {}
    e0 = datos.entrega
    if (e0 && e0.metodo) {
      e = { metodo: e0.metodo, direccion: e0.direccion || "", ciudad: e0.ciudad || "", costo: e0.costo !== undefined ? e0.costo : costoEntrega(e0.metodo, r.t) }
    }
    return {
      numero: numeroPedido(), registrado: false, fecha: new Date().toISOString(), lineas: lineasPedido(), subtotal: r.t, copias: r.n,
      cliente: datos.cliente || null, entrega: e, notas: datos.notas || "",
    }
  }
  function textoPedido(ped) {
    var lineas = [ped.registrado ? "¡Hola! Hice el pedido " + ped.numero + " en " + TIENDA + ":" : "¡Hola! Quiero hacer este pedido en " + TIENDA + (ped.numero ? " (" + ped.numero + ")" : "") + ":", ""]
    ped.lineas.forEach(function (l) {
      lineas.push(l.n + "× " + l.nombre + (l.sub ? " (" + l.sub + ")" : "") + " — " + l.det + " — " + formato(l.precio * l.n))
    })
    lineas.push("", "Subtotal: " + formato(ped.subtotal) + " (" + cartasTxt(ped.copias) + ")")
    var e = ped.entrega
    if (e && e.metodo) {
      lineas.push("Entrega: " + (e.metodo === "envio" ? "envío a domicilio" + (e.direccion ? " — " + e.direccion + (e.ciudad ? ", " + e.ciudad : "") : "") : "en persona") +
        (e.metodo === "envio" ? " (" + (e.costo == null ? "costo por confirmar" : e.costo ? formato(e.costo) : "gratis") + ")" : ""))
      lineas.push("Total: " + formato(ped.subtotal + (e.costo || 0)) + (e.costo == null ? " + envío" : ""))
    }
    var cl = ped.cliente
    if (cl && (cl.nombre || cl.celular)) {
      lineas.push("")
      if (cl.nombre) lineas.push("Nombre: " + cl.nombre)
      if (cl.celular) lineas.push("Celular: " + cl.celular)
      if (cl.correo) lineas.push("Correo: " + cl.correo)
    }
    if (ped.notas) lineas.push("Notas: " + ped.notas)
    return lineas.join("\n")
  }
  function abrirWhatsApp(txt) {
    window.open("https://wa.me/" + String(CFG.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(txt), "_blank", "noopener")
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
  function encargar(texto) {
    var msg = "¡Hola! Busco la carta “" + texto + "”. ¿Me la pueden conseguir?"
    if (CFG.whatsapp) abrirWhatsApp(msg)
    else copiar(msg, "Mensaje copiado. Envíalo a la tienda para que te la consigan.")
  }

  /* ----------------------------------------- finalizar pedido y recibo */

  // Como el pago de TOP DECK, pero sin pasarela: tus datos y la entrega, el resumen al lado y el
  // pedido queda registrado en la tienda. Sin servidor, sale escrito por WhatsApp (o copiado).
  // Después, el recibo con su número y lo que sigue.
  var checkout = $("#checkout"), checkoutCaja = $("#checkoutCaja"), reciboActual = null
  var CERRAR = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>'
  var CAMION = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>'
  var PUNTO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><path d="M12 7.2l1.2 2.6 2.6 1.2-2.6 1.2L12 14.8l-1.2-2.6L8.2 11l2.6-1.2z"/></svg>'
  var CHAT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5l1.3-3.9A8 8 0 1 1 8.4 18.7z"/></svg>'
  var VISTO = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

  function modalAbierto() {
    return $$(".ac-modal").filter(function (x) { return !x.hidden })[0]
  }
  function abrirModal(m) {
    callarAviso()
    var otro = modalAbierto()
    if (cajon.dataset.abierto === "true") {
      // el carrito cede su lugar; el foco volverá a donde estaba antes de abrirlo
      cajon.dataset.abierto = "false"
      cajon.inert = true
    } else if (!otro) focoPrevio = document.activeElement
    else if (otro !== m) otro.hidden = true
    m.hidden = false
    velo.hidden = false
    bloquearScroll(true)
  }
  function abrirCheckout() {
    if (!resumenCarrito().n) {
      aviso("Tu pedido está vacío: agrega cartas desde el catálogo.")
      return
    }
    pintarCheckout()
    abrirModal(checkout)
    checkoutCaja.scrollTop = 0
    setTimeout(function () {
      var f = $("[name=nombre]", checkoutCaja)
      if (f && !f.value) f.focus()
      else $(".ac-modal-close", checkoutCaja).focus()
    }, 60)
  }
  function abrirRecibo() {
    var ped = ultimoPedido()
    if (!ped) return
    pintarRecibo(ped)
    abrirModal(checkout)
    checkoutCaja.scrollTop = 0
    setTimeout(function () { $(".ac-modal-close", checkoutCaja).focus() }, 60)
  }
  function cerrarModal(m) {
    if (m.hidden) return
    m.hidden = true
    velo.hidden = true
    bloquearScroll(false)
    if (focoPrevio && focoPrevio.focus) focoPrevio.focus()
  }
  function cerrarCheckout() {
    cerrarModal(checkout)
  }

  function campo(nom, etiqueta, valor, o) {
    var id = (o.pre || "co") + "-" + nom, extra = ' aria-describedby="' + id + '-error"' + (o.max ? ' maxlength="' + o.max + '"' : "") + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : "")
    var control = o.area
      ? '<textarea class="ac-field ac-area" id="' + id + '" name="' + nom + '"' + extra + ">" + esc(valor || "") + "</textarea>"
      : '<input class="ac-field" id="' + id + '" name="' + nom + '" type="' + (o.tipo || "text") + '"' + (o.modo ? ' inputmode="' + o.modo + '"' : "") +
        (o.auto ? ' autocomplete="' + o.auto + '"' : "") + (o.req ? " required" : "") + extra + ' value="' + esc(valor || "") + '">'
    return '<div class="ac-campo"><label for="' + id + '">' + esc(etiqueta) + (o.opcional ? " <i>(opcional)</i>" : "") + "</label>" + control +
      '<small class="ac-campo-error" id="' + id + '-error"></small></div>'
  }
  function metodoHTML(valor, actual, ico, titulo, nota) {
    return '<label class="ac-metodo"><input type="radio" name="entrega" value="' + valor + '"' + (valor === actual ? " checked" : "") + ">" +
      '<span class="ac-metodo-ico">' + ico + "</span><span><b>" + esc(titulo) + "</b><small>" + esc(nota) + "</small></span></label>"
  }
  function notaEnvio() {
    var c = ENTREGA.envio ? ENTREGA.envio.costo : null, gratis = envioGratisDesde()
    return (c == null || c === "" || isNaN(Number(c)) ? "Costo por confirmar" : formato(Number(c))) + (gratis ? " · gratis desde " + formato(gratis) : "")
  }
  function resumenHTML(metodo) {
    var r = resumenCarrito(), costo = costoEntrega(metodo, r.t)
    return '<div class="ac-co-side-head"><h3>Tu pedido</h3><button type="button" class="ac-linkbtn" data-editar-pedido>Editar</button></div>' +
      '<ul class="ac-co-lineas">' + lineasPedido().map(function (l) {
        return "<li>" + (l.img ? '<img src="' + l.img + '" alt="" loading="lazy">' : "<span></span>") +
          "<span><b>" + esc(l.nombre) + "</b><small>" + l.n + " × " + formato(l.precio) + " · " + esc(l.det) + '</small></span><span class="ac-price">' + formato(l.precio * l.n) + "</span></li>"
      }).join("") + "</ul>" +
      '<dl class="ac-co-cuentas"><div><dt>Subtotal</dt><dd>' + formato(r.t) + "</dd></div>" +
      "<div><dt>Entrega</dt><dd data-co-entrega>" + textoEntrega(costo) + "</dd></div>" +
      '<div class="ac-co-total"><dt>Total</dt><dd data-co-total>' + formato(r.t + (costo || 0)) + (costo == null ? "<small> + envío</small>" : "") + "</dd></div></dl>" +
      '<p class="ac-msg" id="checkoutMsg" role="alert"></p>' +
      '<button type="submit" class="ac-btn ac-btn-solid ac-co-enviar">' + (NUBE.activa ? "Hacer mi pedido" : CFG.whatsapp ? CHAT + "Enviar pedido por WhatsApp" : "Copiar pedido para enviarlo") + "</button>" +
      '<p class="ac-co-nota">' +
      (NUBE.activa
        ? "Apartamos tus cartas y te escribimos para coordinar el pago" + (CFG.whatsapp ? ". También se abre WhatsApp con el resumen." : " y la entrega.")
        : (CFG.whatsapp ? "Se abre WhatsApp con tu pedido escrito: solo tienes que enviarlo." : "Copiamos tu pedido para que lo pegues en el chat de la tienda.") +
          " Los precios y la disponibilidad se confirman al responderte.") + "</p>" +
      // con la base conectada los datos quedan guardados en la tienda: quien tiene cuenta ya lo autorizó al crearla
      (NUBE.activa && !NUBE.usuario && window.AC_CUENTA ? '<p class="ac-co-nota">Al hacerlo nos autorizas a usar tus datos para atender este pedido.</p>' + window.AC_CUENTA.privacidad : "")
  }
  // Los datos para llenar el formulario: los de la cuenta, si entró; si no, los que pidió recordar en
  // este equipo. El staff escribe los de quien compra, así que empieza en blanco.
  function datosDelCliente() {
    var u = NUBE.usuario, d = datosGuardados() || {}
    if (!u) return d
    if (u.rol !== "cliente") return {}
    return { cliente: { nombre: u.nombre, celular: u.celular, correo: u.correo }, entrega: u.entrega.metodo ? u.entrega : d.entrega || {} }
  }
  function notaDeCuenta() {
    var u = NUBE.usuario
    if (!NUBE.activa) return ""
    return '<p class="ac-co-cuenta">' + (!u
      ? '¿Tienes cuenta? <button type="button" class="ac-linkbtn" data-cuenta-abrir="entrar">Entra</button> y sigue tu pedido desde ahí.'
      : u.rol === "cliente" ? "Entraste como <b>" + esc(u.correo) + "</b>: este pedido queda en tu cuenta."
      : "Estás con tu cuenta de staff: escribe los datos de quien compra y el pedido queda a su nombre.") + "</p>"
  }
  function recordarHTML(d) {
    var u = NUBE.usuario
    if (u && u.rol !== "cliente") return ""
    return '<label class="ac-co-recordar"><input type="checkbox" name="recordar"' + (!u && d.recordar === false ? "" : " checked") + "> " + (u ? "Guardar estos datos en mi cuenta" : "Recordar mis datos en este equipo") + "</label>"
  }
  function pintarCheckout() {
    var d = datosDelCliente(), cl = d.cliente || {}, en = d.entrega || {}
    var metodo = en.metodo === "personal" && hayPersonal ? "personal" : "envio"
    checkoutCaja.innerHTML =
      '<button type="button" class="ac-icon ac-modal-close" data-cerrar-checkout aria-label="Cerrar">' + CERRAR + "</button>" +
      '<form class="ac-co" id="formCheckout" novalidate>' +
      '<header class="ac-co-head"><span class="ac-label">Pedido ' + esc(numeroPedido() || "nuevo") + '</span><h2 id="checkoutTitulo">Finaliza tu pedido</h2>' +
      '<p class="ac-lede">Dinos quién eres y cómo te lo entregamos. ' + (NUBE.activa ? "Te escribimos " : "Te respondemos ") + (CFG.whatsapp ? "por WhatsApp" : "por mensaje") +
      " para confirmar " + (NUBE.activa ? "" : "disponibilidad, ") + "pago y entrega: todavía no pagas nada.</p>" + notaDeCuenta() + "</header>" +
      '<div class="ac-co-grid"><div class="ac-co-main">' +
      '<fieldset class="ac-co-set"><legend>Tus datos</legend>' +
      campo("nombre", "Nombre", cl.nombre, { req: true, auto: "name", max: 60 }) +
      '<div class="ac-co-2">' + campo("celular", "Celular (WhatsApp)", cl.celular, { req: true, auto: "tel", tipo: "tel", modo: "tel", max: 20 }) +
      campo("correo", "Correo", cl.correo, { auto: "email", tipo: "email", max: 80, opcional: true }) + "</div></fieldset>" +
      '<fieldset class="ac-co-set"><legend>Entrega</legend><div class="ac-metodos">' +
      metodoHTML("envio", metodo, CAMION, "Envío a domicilio", notaEnvio()) +
      (hayPersonal ? metodoHTML("personal", metodo, PUNTO, "Entrega en persona", ENTREGA.personal || "Acordamos el punto y la hora.") : "") + "</div>" +
      '<div class="ac-co-2" data-solo-envio' + (metodo === "envio" ? "" : " hidden") + ">" +
      campo("direccion", "Dirección", en.direccion, { auto: "street-address", max: 120 }) +
      campo("ciudad", "Ciudad", en.ciudad, { auto: "address-level2", max: 60 }) + "</div>" +
      campo("notas", "Notas", "", { area: true, max: 300, opcional: true, ph: "Barrio, torre y apartamento, horario…" }) +
      recordarHTML(d) + "</fieldset></div>" +
      '<aside class="ac-co-side" aria-label="Resumen del pedido">' + resumenHTML(metodo) + "</aside>" +
      "</div></form>"
  }

  function rutaHTML(ped) {
    var whats = ped.canal === "whatsapp", persona = ped.entrega && ped.entrega.metodo === "personal"
    var pasos = ped.registrado
      ? ["Pedido recibido", "Confirmamos y pagas", persona ? "Lo dejamos listo" : "Lo despachamos", persona ? "Entrega en persona" : "Llega a tu casa"]
      : ["Pedido armado", whats ? "Lo envías por WhatsApp" : "Nos lo envías", "Confirmamos y pagas", persona ? "Entrega en persona" : "Envío a tu casa"]
    return '<ol class="ac-ruta" aria-label="Cómo sigue tu pedido">' + pasos.map(function (t, k) {
      return "<li" + (k === 0 ? ' data-hecho="true"' : "") + (k === 1 ? ' aria-current="step"' : "") + '><span class="ac-ruta-nodo" aria-hidden="true">' + (k === 0 ? VISTO : k + 1) + "</span><span>" + esc(t) + "</span></li>"
    }).join("") + "</ol>"
  }
  // El nombre como lo escribe el manual de marca: la primera palabra manda y el resto la respalda
  function rotulo(nombre) {
    var p = String(nombre).trim().split(/\s+/), resto = p.slice(1).join(" ")
    return "<b>" + esc(p[0]) + "</b>" + (resto ? "<i></i><span>" + esc(resto) + "</span>" : "")
  }
  function pintarRecibo(ped) {
    reciboActual = ped
    var e = ped.entrega || {}, cl = ped.cliente || {}, whats = ped.canal === "whatsapp"
    var f = new Date(ped.fecha), cuando = isNaN(f) ? "" : f.toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    var fila = function (t, v, fuerte) { return "<div" + (fuerte ? ' class="ac-recibo-total"' : "") + "><dt>" + esc(t) + "</dt><dd>" + v + "</dd></div>" }
    checkoutCaja.innerHTML =
      '<button type="button" class="ac-icon ac-modal-close" data-cerrar-checkout aria-label="Cerrar">' + CERRAR + "</button>" +
      '<div class="ac-co ac-co-recibo">' +
      '<header class="ac-co-head"><span class="ac-label">Pedido ' + esc(ped.numero) + '</span><h2 id="checkoutTitulo" tabindex="-1">' + (ped.registrado ? "Recibimos tu pedido" : whats ? "Tu pedido está listo" : "Tu pedido está copiado") + "</h2>" +
      '<p class="ac-lede">' + (ped.registrado
        ? "Apartamos tus cartas. " + (whats ? "Te abrimos WhatsApp con el resumen para coordinar el pago; si no se abrió, usa el botón de abajo." : "Te escribimos " + (cl.celular ? "al " + esc(cl.celular) : "por mensaje") + " para coordinar el pago y la entrega.")
        : whats ? "Lo escribimos en WhatsApp: solo falta que lo envíes. Si no se abrió, usa el botón de abajo." : "Pégalo en el chat de la tienda y te respondemos para confirmar.") + "</p></header>" +
      rutaHTML(ped) +
      '<div class="ac-recibo-papel"><section class="ac-recibo" aria-label="Recibo del pedido">' +
      '<span class="ac-recibo-sello" aria-hidden="true">' + V.logo({ tam: 64 }) + "</span>" +
      '<p class="ac-recibo-marca ac-rotulo">' + rotulo(TIENDA) + "</p>" +
      '<p class="ac-recibo-meta">Pedido ' + esc(ped.numero) + (cuando ? " · " + esc(cuando) : "") + (cl.nombre ? "<br>Para " + esc(cl.nombre) + (cl.celular ? " · " + esc(cl.celular) : "") : "") + "</p>" +
      "<h3>Qué pediste</h3>" +
      '<ul class="ac-recibo-lineas">' + ped.lineas.map(function (l) {
        return "<li>" + (l.img ? '<img src="' + esc(l.img) + '" alt="" loading="lazy">' : "<span></span>") + "<span><b>" + esc(l.nombre) + "</b><small>" + l.n + " × " + formato(l.precio) + " · " + esc(l.det) + "</small></span><span>" + formato(l.precio * l.n) + "</span></li>"
      }).join("") + "</ul>" +
      '<dl class="ac-recibo-cuentas">' + fila("Subtotal", formato(ped.subtotal)) +
      (e.metodo ? fila("Entrega", textoEntrega(e.costo)) : "") +
      fila("Total", formato(ped.subtotal + (e.costo || 0)) + (e.metodo && e.costo == null ? " + envío" : ""), true) + "</dl>" +
      (e.metodo ? '<p class="ac-recibo-entrega">' + (e.metodo === "envio" ? "Envío a domicilio" + (e.direccion ? " · " + esc(e.direccion) + (e.ciudad ? ", " + esc(e.ciudad) : "") : "") : "Entrega en persona") + "</p>" : "") +
      '<div class="ac-recibo-pie">' + K.barras(ped.numero.replace("#", "CHC")) + "<span>" + esc(ped.numero) + "</span></div>" +
      "</section></div>" +
      '<div class="ac-co-acciones">' + (whats && CFG.whatsapp ? '<button type="button" class="ac-btn ac-btn-solid" data-reenviar>' + CHAT + "Abrir WhatsApp otra vez</button>" : "") +
      (ped.registrado && NUBE.activa && !(NUBE.usuario && NUBE.usuario.rol !== "cliente")
        ? '<button type="button" class="ac-btn ' + (whats ? "ac-btn-line" : "ac-btn-solid") + '" data-seguir-pedido>' + (ped.conCuenta ? "Ver mis pedidos" : "Crear cuenta para seguirlo") + "</button>"
        : "") +
      '<button type="button" class="ac-btn ac-btn-line" data-copiar-recibo>Copiar pedido</button>' +
      '<button type="button" class="ac-btn ac-btn-line" data-cerrar-checkout>Seguir comprando</button></div>' +
      "</div>"
  }

  function enviarCheckout(f) {
    var val = function (n) { return ((f.elements[n] && f.elements[n].value) || "").trim() }
    var marcado = f.querySelector("[name=entrega]:checked"), metodo = marcado ? marcado.value : "envio"
    var errores = []
    function revisar(nom, txt) {
      var el = f.elements[nom], s = $("#co-" + nom + "-error", f)
      if (!el) return
      if (txt) {
        el.setAttribute("aria-invalid", "true")
        errores.push(el)
      } else el.removeAttribute("aria-invalid")
      if (s) s.textContent = txt || ""
    }
    revisar("nombre", val("nombre") ? "" : "Escribe tu nombre.")
    revisar("celular", val("celular").replace(/\D/g, "").length >= 7 ? "" : "Escribe un celular de al menos 7 números.")
    revisar("correo", !val("correo") || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("correo")) ? "" : "Revisa el correo, o déjalo vacío.")
    revisar("direccion", metodo !== "envio" || val("direccion") ? "" : "Escribe la dirección de entrega.")
    revisar("ciudad", metodo !== "envio" || val("ciudad") ? "" : "Escribe la ciudad.")
    var msg = $("#checkoutMsg", f)
    if (errores.length) {
      msg.dataset.s = "error"
      msg.textContent = errores.length === 1 ? "Falta un dato para enviar el pedido." : "Faltan " + errores.length + " datos para enviar el pedido."
      errores[0].focus()
      return
    }
    var r = resumenCarrito()
    if (!r.n) {
      msg.dataset.s = "error"
      msg.textContent = "Tu pedido está vacío: agrega cartas desde el catálogo."
      return
    }
    var datos = {
      cliente: { nombre: val("nombre"), celular: val("celular"), correo: val("correo") },
      entrega: { metodo: metodo, direccion: metodo === "envio" ? val("direccion") : "", ciudad: metodo === "envio" ? val("ciudad") : "", costo: costoEntrega(metodo, r.t) },
      notas: val("notas"),
    }
    var ped = borrador(datos), recordar = !!(f.elements.recordar && f.elements.recordar.checked)
    if (NUBE.activa) registrarPedido(f, ped, recordar)
    else enviarPorMensaje(ped, recordar)
  }

  // Sin servidor: el pedido sale escrito y la persona lo manda
  function enviarPorMensaje(ped, recordar) {
    ped.canal = CFG.whatsapp ? "whatsapp" : "copiado"
    if (!ped.numero) ped.numero = "#" + String(1000 + (V.hashStr(JSON.stringify(ped.lineas)) % 9000))
    if (CFG.whatsapp) abrirWhatsApp(textoPedido(ped))
    else copiar(textoPedido(ped))
    cerrarPedido(ped, recordar)
  }

  // Con servidor: el pedido queda en la tienda con su número y las copias apartadas. El intento
  // identifica este envío: si la respuesta se pierde en el camino y se repite, no se duplica.
  var intento = { de: "", id: "" }
  function nuevoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID()
    var b = crypto.getRandomValues(new Uint8Array(16)), s = ""
    b[6] = (b[6] & 15) | 64
    b[8] = (b[8] & 63) | 128
    for (var i = 0; i < 16; i++) s += (i === 4 || i === 6 || i === 8 || i === 10 ? "-" : "") + (b[i] + 256).toString(16).slice(1)
    return s
  }
  function registrarPedido(f, ped, recordar) {
    var msg = $("#checkoutMsg", f), boton = $("[type=submit]", f), texto = boton.innerHTML, u = NUBE.usuario
    var envio = {
      lineas: ped.lineas.map(function (l) { return { k: l.k, n: l.n } }), subtotal: ped.subtotal, notas: ped.notas, canal: CFG.whatsapp ? "whatsapp" : "",
      cliente: ped.cliente, entrega: { metodo: ped.entrega.metodo, direccion: ped.entrega.direccion, ciudad: ped.entrega.ciudad },
    }
    var de = JSON.stringify(envio)
    if (intento.de !== de) intento = { de: de, id: nuevoId() }
    envio.intento = intento.id
    boton.disabled = true
    boton.innerHTML = '<span class="ac-spin" aria-hidden="true"></span>Enviando…'
    delete msg.dataset.s
    msg.textContent = ""
    NUBE.pedir("POST", "pedidos", envio).then(
      function (r) {
        ped.registrado = true
        ped.id = r.id
        ped.numero = "#" + r.numero
        ped.conCuenta = r.conCuenta
        ped.entrega.costo = r.costoEnvio
        ped.canal = CFG.whatsapp ? "whatsapp" : ""
        ped.lineas.forEach(function (l) { P[porClave[l.k]].q = Math.max(0, P[porClave[l.k]].q - l.n) })
        if (CFG.whatsapp) abrirWhatsApp(textoPedido(ped))
        if (u && u.rol === "cliente" && recordar && window.AC_CUENTA) window.AC_CUENTA.guardarDatos(ped.cliente, ped.entrega)
        cerrarPedido(ped, recordar && !u)
      },
      function (e) {
        boton.disabled = false
        boton.innerHTML = texto
        if (e.codigo === "copias") ponerCopias(e.datos.faltan || [])
        if (e.codigo === "precios") {
          e.datos.precios.forEach(function (x) { P[porClave[x.k]].$ = x.precio })
          pintarCarrito()
        }
        if (e.codigo === "copias" || e.codigo === "precios") {
          if (!resumenCarrito().n) {
            cerrarCheckout()
            return aviso(e.message)
          }
          $(".ac-co-side", checkoutCaja).innerHTML = resumenHTML(ped.entrega.metodo)
          msg = $("#checkoutMsg", checkoutCaja)
        }
        var campoMal = e.datos.campo && f.elements[e.datos.campo]
        if (campoMal) {
          campoMal.setAttribute("aria-invalid", "true")
          $("#co-" + e.datos.campo + "-error", f).textContent = e.message
          return campoMal.focus()
        }
        msg.dataset.s = "error"
        msg.textContent = e.message
        // si la tienda no responde, el pedido todavía puede salir por mensaje
        if (!e.estado || e.estado >= 500) {
          msg.insertAdjacentHTML("beforeend", ' <button type="button" class="ac-linkbtn" data-por-mensaje>' + (CFG.whatsapp ? "Enviarlo por WhatsApp" : "Copiarlo para enviarlo") + "</button>")
          $("[data-por-mensaje]", msg).addEventListener("click", function () { enviarPorMensaje(ped, recordar && !u) })
        }
      },
    )
  }

  // El pedido ya salió: se guarda para volver a verlo, el carrito queda vacío y aparece el recibo
  function cerrarPedido(ped, recordar) {
    // los datos personales se quedan solo en este equipo, y solo si el cliente lo pidió
    if (!NUBE.usuario) almacen.guardar("ac-cliente", recordar
      ? { cliente: ped.cliente, entrega: { metodo: ped.entrega.metodo, direccion: ped.entrega.direccion, ciudad: ped.entrega.ciudad }, recordar: true }
      : { recordar: false })
    var guardado = JSON.parse(JSON.stringify(ped))
    if (!recordar) {
      guardado.cliente = null
      guardado.notas = ""
      if (guardado.entrega) guardado.entrega.direccion = guardado.entrega.ciudad = ""
    }
    almacen.guardar("ac-ultimo-pedido", guardado)
    carrito = {}
    guardarCarrito()
    marcarPaso(3)
    var aviso3 = $("#pedMsg")
    aviso3.dataset.s = "ok"
    aviso3.textContent = (ped.registrado ? "Recibimos tu pedido " : CFG.whatsapp ? "Abrimos WhatsApp con tu pedido " : "Copiamos tu pedido ") + ped.numero + ". ¡Gracias!"
    tarjetaEl.classList.remove("ac-printed")
    void tarjetaEl.offsetWidth
    tarjetaEl.classList.add("ac-printed")
    pintarRecibo(ped)
    checkoutCaja.scrollTop = 0
    var t = $("#checkoutTitulo", checkoutCaja)
    if (t) t.focus()
  }
  checkoutCaja.addEventListener("submit", function (e) {
    e.preventDefault()
    if (!$("[type=submit]", e.target).disabled) enviarCheckout(e.target)
  })
  function limpiarError(el) {
    if (!el) return
    el.removeAttribute("aria-invalid")
    var s = $("#" + el.id + "-error", checkoutCaja)
    if (s) s.textContent = ""
  }
  // el aviso de «faltan N datos» se pone al día mientras se corrigen
  function recontarErrores() {
    var msg = $("#checkoutMsg", checkoutCaja)
    if (!msg || msg.dataset.s !== "error") return
    var n = $$("[aria-invalid='true']", checkoutCaja).length
    msg.textContent = !n ? "" : n === 1 ? "Falta un dato para enviar el pedido." : "Faltan " + n + " datos para enviar el pedido."
    if (!n) delete msg.dataset.s
  }
  checkoutCaja.addEventListener("change", function (e) {
    if (e.target.name !== "entrega") return
    var envio = e.target.value === "envio", bloque = $("[data-solo-envio]", checkoutCaja)
    if (bloque) bloque.hidden = !envio
    if (!envio) $$("[name=direccion], [name=ciudad]", checkoutCaja).forEach(limpiarError)
    recontarErrores()
    var r = resumenCarrito(), costo = costoEntrega(e.target.value, r.t)
    $("[data-co-entrega]", checkoutCaja).textContent = textoEntrega(costo)
    $("[data-co-total]", checkoutCaja).innerHTML = formato(r.t + (costo || 0)) + (costo == null ? "<small> + envío</small>" : "")
  })
  checkoutCaja.addEventListener("input", function (e) {
    if (e.target.getAttribute("aria-invalid") !== "true") return
    limpiarError(e.target)
    recontarErrores()
  })
  checkoutCaja.addEventListener("click", function (e) {
    if (e.target.closest("[data-cerrar-checkout]")) return cerrarCheckout()
    if (e.target.closest("[data-editar-pedido]")) {
      cerrarCheckout()
      abrirCarrito()
      return
    }
    if (e.target.closest("[data-reenviar]") && reciboActual) return abrirWhatsApp(textoPedido(reciboActual))
    if (e.target.closest("[data-seguir-pedido]") && reciboActual && window.AC_CUENTA) return window.AC_CUENTA.seguir(reciboActual)
    if (e.target.closest("[data-copiar-recibo]") && reciboActual) copiar(textoPedido(reciboActual))
  })
  checkout.addEventListener("click", function (e) {
    if (e.target === checkout) cerrarCheckout()
  })

  /* ----------------------------------------------- tarjeta del pedido */

  var tarjetaEl = $("#tarjeta")
  function pintarTarjeta() {
    var r = resumenCarrito(), d = datosGuardados(), nom = (d && d.cliente && d.cliente.nombre) || ""
    $("#tarjetaNombre").textContent = nom || "Tu nombre"
    $("#tarjetaDetalle").textContent = cartasTxt(r.n)
    $("#tarjetaTotal").textContent = formato(r.t)
    $("#tarjetaNumero").textContent = "Pedido " + (numeroPedido() || "nuevo")
    $("#pedidoMeta").textContent = "Pedido " + (numeroPedido() || "nuevo")
    $("#tarjetaFondo").style.background = V.cieloCss(V.hashStr(nom + Object.keys(carrito).join()) || 102, { estrellas: 46, libre: [3, 5, 58, 35] })
    $("#pedidoCanal").textContent = CFG.whatsapp ? "Pago y entrega por WhatsApp" : "Pago y entrega por mensaje"
  }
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
    // con una acción (por ejemplo «Deshacer») el aviso espera más, para alcanzar a tocarla
    avisoT = setTimeout(callarAviso, accion ? 6000 : 3600)
  }
  // al abrir una ventana el aviso anterior se va, para no taparle los botones de abajo
  function callarAviso() {
    $("#aviso").dataset.on = "false"
  }

  /* ============================================================ ficha */

  // La ficha de TOP DECK: la carta en la mano (se gira y se voltea), el acabado bajo la carta, las
  // versiones de esa impresión para elegir estado e idioma, la cantidad y «Agregar al pedido».
  // Es la vista rápida del catálogo y también la página de una carta en su propia pestaña.
  var ficha = $("#ficha"), fichaCaja = vistaCarta ? $("#cartaCaja") : $("#fichaCaja"), fichaActual = -1, cantFicha = 1
  var fichaCarta = -1, fichaIdioma = "en", filtroFormatos = "todos", giro3d = null
  // l: el idioma en que se venía viendo la carta
  function abrirFicha(i, l) {
    cerrarPanel(true)
    if (ficha.hidden) focoPrevio = document.activeElement
    fichaActual = i
    fichaIdioma = l === "es" ? "es" : "en"
    cantFicha = 1
    fichaCarta = -1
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

  // La carta en su propia pestaña: ?carta=edición-número, con la versión (v) y los nombres en
  // español (nombres=es) si venía así del catálogo.
  function abrirVistaCarta() {
    var qs = new URLSearchParams(location.search), pedida = (qs.get("carta") || "").toLowerCase(), version = (qs.get("v") || "").toLowerCase(), c = -1
    for (var k = 0; k < C.length && c < 0; k++) if (porCarta[k] && claveCarta(C[k]).toLowerCase() === pedida) c = k
    if (c < 0) {
      document.title = "Carta no encontrada · " + TIENDA
      fichaCaja.innerHTML = '<div class="ac-empty">' + V.chispa(28) + "<h1>Esta carta ya no está en el codex.</h1><p>Puede que se haya vendido o que el enlace esté incompleto.</p>" +
        '<a class="ac-btn ac-btn-solid" href="' + esc(PAGINA) + '#catalogo">Buscar en el catálogo</a></div>'
      return
    }
    var i = porCarta[c].filter(function (x) { return claveVersion(P[x]) === version })[0]
    fichaActual = i === undefined ? porCarta[c][0] : i
    fichaIdioma = qs.get("nombres") === "es" ? "es" : "en"
    pintarFicha()
  }

  // Las otras impresiones en stock de la misma carta, una por impresión con su versión más barata
  function otrasImpresiones(c, actual) {
    var por = {}, lista = []
    B.hermanos(c.o || c.id).forEach(function (j) {
      var cj = P[j].c
      if (cj === actual) return
      if (!por[cj]) {
        por[cj] = []
        lista.push(cj)
      }
      por[cj].push(j)
    })
    return lista.map(function (cj) { return { c: cj, items: por[cj], mejor: mejorProducto(por[cj]) } })
  }

  function imagenFicha(i) {
    var p = P[i], c = C[p.c], n = nombreEn(c, fichaIdioma)
    var acabados = unicos(porCarta[p.c].map(function (j) { return P[j].f }))
    return '<div class="ac-flip" data-foil="' + (p.f !== "n") + '" data-girada="false" title="Arrástrala para girarla · tócala para voltearla">' +
      '<div class="ac-flip-in">' +
      (c.img ? '<img src="' + imagen(c, "large") + '" alt="' + esc(n) + '" draggable="false">' : '<div class="ac-ph-wrap">' + marcador(c) + "</div>") +
      '<span class="ac-glare" aria-hidden="true"></span>' +
      (c.img === 2
        ? '<img class="ac-back" src="' + imagen(c, "large", "back") + '" alt="Reverso de ' + esc(n) + '" draggable="false">'
        : '<div class="ac-back ac-dorso" aria-hidden="true">' + V.logo({ tam: 140 }) + "</div>") +
      "</div></div>" +
      '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-girar>' + (c.img === 2 ? "Ver la otra cara" : "Voltear la carta") + "</button>" +
      (acabados.length > 1
        ? '<div class="ac-seg ac-acabados" role="radiogroup" aria-label="Acabado">' + acabados.map(function (f) {
            return '<button type="button" role="radio" data-acabado="' + f + '" aria-checked="' + (f === p.f) + '">' + (f !== "n" ? V.chispa(11) : "") + esc(M.acabados[f]) + "</button>"
          }).join("") + "</div>"
        : "") +
      (c.uri ? '<a class="ac-linkbtn" href="' + esc(c.uri) + '" target="_blank" rel="noopener">Ver en Scryfall ↗</a>' : "")
  }

  function infoFicha(i) {
    var p = P[i], c = C[p.c], n = nombreEn(c, fichaIdioma), sub = subnombreEn(c, fichaIdioma)
    var enES = fichaIdioma === "es", hayES = !!(c.xe || c.te || (c.es && c.es[0] && c.es[0] !== c.n))
    var tipo = enES && c.te ? c.te : c.t
    var texto = enES && c.xe ? c.xe : c.x
    var otros = enES ? (c.es || []).filter(function (x) { return x !== n && x !== sub && x.indexOf(" // ") < 0 }) : []
    var h = vistaCarta ? "h1" : "h2"
    var en = carrito[p.k] || 0, libres = p.q - en
    if (cantFicha > Math.max(1, libres)) cantFicha = Math.max(1, libres)
    var pt = c.p != null && c.to != null ? c.p + "/" + c.to : c.l ? "Lealtad " + c.l : c.d ? "Defensa " + c.d : ""
    var mismas = porCarta[p.c].filter(function (j) { return P[j].f === p.f })
    var otras = otrasImpresiones(c, p.c)
    var formatos = M.formatosFicha.map(function (f) { return { f: f, e: c.lg.charAt(D.formatos.indexOf(f)) || "n" } })
    var esLegal = function (x) { return x.e === "l" || x.e === "r" }
    var legales = formatos.filter(esLegal).length
    var vistos = formatos.filter(function (x) { return filtroFormatos === "todos" || (filtroFormatos === "legal") === esLegal(x) })
    return (
      '<span class="ac-chip" data-r="' + c.r + '"><i></i>' + M.rarezas[c.r] + " · " + esc(nombreSet(c.s)) + "</span>" +
      "<" + h + ' id="fichaTitulo">' + esc(n) + "</" + h + ">" +
      (sub || otros.length ? '<p class="ac-modal-en">' + esc(sub) + (otros.length ? (sub ? " · " : "") + "también: " + otros.map(esc).join(", ") : "") + "</p>" : "") +
      '<div class="ac-typeline"><span>' + esc(tipo) + '</span><span class="ac-mana">' + conSimbolos(c.m || "") + "</span></div>" +
      (texto ? '<div class="ac-oracle">' + textoReglas(texto) + "</div>" : "") +
      (hayES ? '<button type="button" class="ac-linkbtn" style="align-self:flex-start;margin-left:-6px" data-ficha-idioma>' + (enES ? "Ver en inglés" : "Ver en español") + "</button>" : "") +
      (pt ? '<span class="ac-pt">' + esc(pt) + "</span>" : "") +
      '<div class="ac-specs">' +
      "<div><span>Estado</span><b>" + esc(M.condiciones[p.cd] || p.cd) + " (" + esc(p.cd) + ")</b></div>" +
      '<div><span>Disponibilidad</span><b data-ok="' + (libres > 0) + '">' + (libres > 0 ? cantidadTxt(libres) + (en ? " más" : "") + " en el codex" : p.q ? "Todas en tu pedido" : "Agotada") + (en ? " · " + en + " en tu pedido" : "") + "</b></div>" +
      (c.a ? "<div><span>Ilustración</span><b>" + esc(c.a) + "</b></div>" : "") +
      "</div>" +
      '<dl class="ac-facts">' +
      dato("Edición", nombreSet(c.s) + " (" + c.s.toUpperCase() + ")") +
      dato("Número", "#" + c.cn) +
      dato("Acabado", M.acabados[p.f]) +
      dato("Idioma", M.idiomas[p.lg] || p.lg) +
      (c.y ? dato("Impresa", fechaLarga(c.y)) : "") +
      (c.er ? dato("Popularidad", "#" + c.er.toLocaleString("es-CO") + " en EDHREC") : "") +
      "</dl>" +
      '<div class="ac-formatos"><div class="ac-formatos-head"><span class="ac-label">Formatos</span>' +
      '<div class="ac-seg ac-seg-mini" role="group" aria-label="Filtrar formatos">' +
      [["todos", "Todos " + formatos.length], ["legal", "Legal " + legales], ["no", "No legal " + (formatos.length - legales)]].map(function (o) {
        return '<button type="button" data-filtro-formatos="' + o[0] + '" aria-pressed="' + (filtroFormatos === o[0]) + '">' + o[1] + "</button>"
      }).join("") + "</div></div>" +
      '<div class="ac-legal-grid">' + (vistos.length
        ? vistos.map(function (x) {
            var t = { l: "Legal", r: "Restringida", b: "Prohibida", n: "No legal" }[x.e]
            return '<span class="ac-leg" data-e="' + x.e + '" title="' + t + '">' + esc(M.formatos[x.f]) + "</span>"
          }).join("")
        : '<span class="ac-leg-vacio">Ninguno</span>') + "</div></div>" +
      (otras.length
        ? '<div><span class="ac-label">Otras impresiones en stock (' + otras.length + ')</span><div class="ac-versions" style="margin-top:8px">' +
          otras.slice(0, 12).map(function (o) {
            var cc = C[o.c], q = P[o.mejor], copias = 0
            o.items.forEach(function (j) { copias += P[j].q })
            var varios = unicos(o.items.map(function (j) { return P[j].$ })).length > 1
            return '<a class="ac-version" href="' + esc(enlaceCarta(o.mejor, fichaIdioma)) + '" data-ficha="' + o.mejor + '">' + (cc.img ? '<img src="' + imagen(cc, "small") + '" alt="">' : "<span></span>") +
              "<span><b>" + esc(nombreSet(cc.s)) + "</b><small>#" + esc(cc.cn) + " · " +
              (o.items.length > 1 ? o.items.length + " versiones" : M.acabados[q.f] + " · " + q.cd + " · " + q.lg.toUpperCase()) + " · " + cantidadTxt(copias) +
              '</small></span><span class="ac-price" style="font-size:15px">' + (varios ? "<small>desde</small>" : "") + formato(q.$) + "</span></a>"
          }).join("") + "</div></div>"
        : "") +
      '<div class="ac-buy">' +
      (mismas.length > 1
        ? '<div class="ac-variantes" role="radiogroup" aria-label="Estado e idioma">' + mismas.map(function (j) {
            var q = P[j], lib = q.q - (carrito[q.k] || 0)
            return '<button type="button" role="radio" data-variante="' + j + '" aria-checked="' + (j === i) + '"' + (lib <= 0 ? ' data-agotada="true" title="Todas sus copias están en tu pedido"' : "") + ">" +
              esc(q.cd) + " · " + esc(M.idiomas[q.lg] || q.lg) + " · <b>" + formato(q.$) + "</b></button>"
          }).join("") + "</div>"
        : "") +
      '<div class="ac-buy-fila"><span class="ac-price">' + formato(p.$) + "<small>" + M.acabados[p.f] + " · " + p.cd + " · " + esc(M.idiomas[p.lg] || p.lg) + "</small></span>" +
      (libres > 1
        ? K.cantidad({ id: "ficha", valor: cantFicha, min: 1, max: libres, item: n, tope: en ? "Ya tienes " + en + " en tu pedido; " + (libres === 1 ? "queda 1" : "quedan " + libres) : "" })
        : "") +
      '<button type="button" class="ac-btn ac-btn-solid" data-agregar-ficha' + (libres <= 0 ? " disabled" : "") + ">" +
      (libres <= 0 ? (!p.q ? "Agotada" : p.q === 1 ? "Ya está en tu pedido" : "Todas están en tu pedido") : BOLSA + "Agregar al pedido") + "</button></div>" +
      (libres <= 0 && p.q ? '<p class="ac-buy-nota">Tienes todas las copias de esta versión en tu pedido. <button type="button" class="ac-linkbtn" data-ver-pedido>Ver pedido</button></p>' : "") +
      "</div>"
    )
  }

  function pintarFicha() {
    if (fichaActual < 0) return
    var p = P[fichaActual], url = enlaceCarta(fichaActual, fichaIdioma)
    if (fichaCarta !== p.c) {
      // otra impresión: se pinta todo, con la carta en la mano
      fichaCarta = p.c
      filtroFormatos = "todos"
      fichaCaja.innerHTML =
        (vistaCarta ? "" :
          '<a class="ac-icon ac-modal-pestana" data-pestana target="_blank" rel="noopener" aria-label="Abrir esta carta en otra pestaña" title="Abrir en otra pestaña">' + PESTANA + "</a>" +
          '<button type="button" class="ac-icon ac-modal-close" data-cerrar-ficha aria-label="Cerrar ficha">' + CERRAR + "</button>") +
        '<div class="ac-modal-grid"><div class="ac-modal-img">' + imagenFicha(fichaActual) + '</div><div class="ac-modal-info"></div></div>'
      var flip = $(".ac-flip", fichaCaja)
      giro3d = flip ? K.carta3d(flip) : null
    } else {
      // la misma impresión: solo cambian la versión, el acabado y la compra; la carta sigue donde estaba
      var f = $(".ac-flip", fichaCaja)
      if (f) f.dataset.foil = String(p.f !== "n")
      $$("[data-acabado]", fichaCaja).forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.acabado === p.f)) })
    }
    $(".ac-modal-info", fichaCaja).innerHTML = infoFicha(fichaActual)
    if (vistaCarta) {
      // el título y la dirección de la pestaña siguen a la versión elegida
      document.title = nombreEn(C[p.c], fichaIdioma) + " · " + TIENDA
      try { history.replaceState(null, "", url) } catch (e) {}
    } else $("[data-pestana]", fichaCaja).setAttribute("href", url)
  }
  function dato(t, v) {
    return "<div><dt>" + esc(t) + "</dt><dd>" + esc(v) + "</dd></div>"
  }
  function enfocar(sel) {
    var b = $(sel, fichaCaja)
    if (b) b.focus()
  }
  // Al cambiar de acabado se busca la versión con el mismo estado e idioma, o la más barata que quede libre
  function elegirAcabado(f) {
    var p = P[fichaActual]
    if (p.f === f) return
    var pool = porCarta[p.c].filter(function (j) { return P[j].f === f })
    var igual = pool.filter(function (j) { return P[j].cd === p.cd && P[j].lg === p.lg })[0]
    var libres = pool.filter(function (j) { return libresDe(j) > 0 })
    fichaActual = igual !== undefined ? igual : libres.length ? mejorProducto(libres) : pool[0]
    cantFicha = 1
    pintarFicha()
  }
  fichaCaja.addEventListener("click", function (e) {
    if (e.target.closest("[data-cerrar-ficha]")) return cerrarFicha()
    if (e.target.closest("[data-girar]")) {
      if (giro3d) giro3d.voltear()
      return
    }
    if (e.target.closest("[data-ficha-idioma]")) {
      fichaIdioma = fichaIdioma === "es" ? "en" : "es"
      pintarFicha()
      enfocar("[data-ficha-idioma]")
      return
    }
    var ac = e.target.closest("[data-acabado]")
    if (ac) return elegirAcabado(ac.dataset.acabado)
    var va = e.target.closest("[data-variante]")
    if (va) {
      fichaActual = +va.dataset.variante
      cantFicha = 1
      pintarFicha()
      enfocar('[data-variante="' + fichaActual + '"]')
      return
    }
    var ff = e.target.closest("[data-filtro-formatos]")
    if (ff) {
      filtroFormatos = ff.dataset.filtroFormatos
      pintarFicha()
      enfocar('[data-filtro-formatos="' + filtroFormatos + '"]')
      return
    }
    if (e.target.closest("[data-ver-pedido]")) return abrirCarrito()
    if (e.target.closest("[data-agregar-ficha]")) {
      // como en TOP DECK: la carta vuela al carrito y la vista rápida se cierra; la pestaña propia sigue ahí
      var flip = $(".ac-flip", fichaCaja), cant = cantFicha
      cantFicha = 1
      if (agregar(fichaActual, cant, flip ? flip.getBoundingClientRect() : null)) {
        if (vistaCarta) enfocar("[data-agregar-ficha]")
        else cerrarFicha()
      }
      return
    }
    var v = e.target.closest(".ac-version[data-ficha]")
    // en su propia pestaña, cada impresión es un enlace a su página
    if (v && !vistaCarta && !paraElNavegador(e)) {
      e.preventDefault()
      e.stopPropagation()
      fichaActual = +v.dataset.ficha
      cantFicha = 1
      pintarFicha()
      fichaCaja.scrollTop = 0
    }
  })
  fichaCaja.addEventListener("ac-cantidad", function (e) {
    if (e.detail.id === "ficha") cantFicha = e.detail.valor
  })
  fichaCaja.addEventListener("ac-carta3d", function (e) {
    var b = $("[data-girar]", fichaCaja), c = C[P[fichaActual].c]
    if (b) b.textContent = e.detail.atras ? "Ver el frente" : c.img === 2 ? "Ver la otra cara" : "Voltear la carta"
  })
  ficha.addEventListener("click", function (e) {
    if (e.target === ficha) cerrarFicha()
  })

  // clics globales: agregar, abrir la ficha y finalizar el pedido
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-agregar-de]")
    if (g) {
      e.preventDefault()
      var tile = g.closest(".ac-tile")
      agregarDeGrupo(g.dataset.agregarDe.split(",").map(Number), tile && $(".ac-tile-img", tile))
      return
    }
    var a = e.target.closest("[data-agregar]")
    if (a) {
      e.preventDefault()
      var art = a.closest("article")
      agregar(+a.dataset.agregar, 1, art && (art.querySelector(".ac-card-img") || art.querySelector("img")))
      return
    }
    if (e.target.closest("[data-finalizar]")) {
      e.preventDefault()
      abrirCheckout()
      return
    }
    // las cartas son enlaces a su propia página: un clic normal abre la vista rápida aquí mismo y los
    // demás (la rueda, Ctrl, el menú del botón derecho) los atiende el navegador en otra pestaña
    var f = e.target.closest("[data-ficha]")
    if (f && !vistaCarta && !fichaCaja.contains(f) && !paraElNavegador(e)) {
      e.preventDefault()
      if (f.closest("#carrito")) cerrarCarrito()
      abrirFicha(+f.dataset.ficha, f.closest("#grid") ? idiomaVista : "en")
    }
  })

  // teclado
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!checkout.hidden) cerrarCheckout()
      else if (!ficha.hidden) cerrarFicha()
      else if (cajon.dataset.abierto === "true") cerrarCarrito()
      else if (raiz.dataset.panel) cerrarPanel()
      else if (!menu.hidden) cerrarMenu()
    }
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && ficha.hidden && checkout.hidden && !vistaCarta) {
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
      var p = P[i], c = C[p.c], n = c.n, sub = subnombreEn(c, "en"), en = carrito[p.k] || 0, url = enlaceCarta(i)
      var pop = c.er ? Math.max(0.05, Math.min(1, 1 - Math.log10(c.er) / Math.log10(40000))) : 0
      return '<article class="ac-card">' +
        '<div class="ac-card-top" data-apuntar><div class="ac-card-fill" data-relleno="' + k + '" style="background:' + V.cieloCss(102 * 31 + k * 7, { estrellas: 30 }) + '"></div>' +
        '<span class="ac-card-code">#' + String(k + 1).padStart(3, "0") + "</span>" +
        (c.img ? '<img class="ac-card-img" src="' + imagen(c, "normal") + '" alt="" loading="lazy">' : "") + "</div>" +
        '<div class="ac-card-body"><span class="ac-chip" data-r="' + c.r + '"><i></i>' + M.rarezas[c.r] + " · " + esc(c.s.toUpperCase()) + (p.f !== "n" ? " · Foil" : "") + "</span>" +
        '<h3><a href="' + esc(url) + '" data-ficha="' + i + '" draggable="false">' + esc(n) + "</a></h3><p>" + esc(sub ? sub + " · " : "") + esc(nombreSet(c.s)) + "</p>" +
        (pop ? '<div style="display:flex;flex-direction:column;gap:6px"><div class="ac-bar" role="img" aria-label="Popularidad en EDHREC"><i data-pop="' + pop.toFixed(3) + '"></i></div><span class="ac-mono" style="color:var(--ac-muted)">#' + c.er.toLocaleString("es-CO") + " en EDHREC</span></div>" : "") +
        '<div class="ac-card-foot"><span class="ac-price">' + formato(p.$) + "</span>" + botonPestana(url, n) + '<button type="button" class="ac-add" data-agregar="' + i + '" data-texto="1" data-en-carrito="' + (en > 0) + '"' + (en >= p.q ? " disabled" : "") + ">Agregar</button></div>" +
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
    // el enlace del nombre cubre toda la carta, así que el cielo se busca desde ella
    var t = $("[data-apuntar]", e.target.closest(".ac-card") || this)
    if (!t) return
    var r = t.getBoundingClientRect()
    t.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%")
    t.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%")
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
      '<div class="ac-sky-moon"><svg viewBox="-70 -70 140 140" aria-hidden="true"><g class="ac-orbit-spin" style="animation-duration:40s"><circle r="64" fill="none" stroke="var(--ac-line-strong)" stroke-width="1" stroke-dasharray="1 5" stroke-linecap="round"/><rect x="60.5" y="-3.5" width="7" height="7" transform="rotate(45 64 0)" fill="var(--ac-blue)"/></g>' +
      '<defs><clipPath id="lunaSet"><circle r="50"/></clipPath></defs></svg>' +
      '<div class="ac-moon-fill" style="background:' + V.cieloCss(V.hashStr(x.s), { estrellas: 26 }) + '"></div>' +
      (x.i ? '<img src="' + x.i + '" alt="">' : "") + "</div>" +
      '<div style="text-align:center"><h3 aria-live="polite">' + esc(x.n) + '</h3><span class="ac-mono" style="color:var(--ac-muted)">' + esc(x.s.toUpperCase()) + (x.y ? " · " + esc(fechaLarga(x.y)) : "") + "</span></div>" +
      '<div class="ac-sky-row" style="justify-content:center;gap:14px">' +
      '<button type="button" class="ac-step" data-set-paso="-1" aria-label="Edición más nueva"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg></button>' +
      '<input type="range" min="0" max="' + (infoSets.length - 1) + '" value="' + setIdx + '" data-set-rango aria-label="Recorrer ediciones" style="accent-color:var(--ac-blue);width:min(160px,40cqi)">' +
      '<button type="button" class="ac-step" data-set-paso="1" aria-label="Edición más antigua"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button></div>' +
      '<div class="ac-sky-facts"><div><b>' + x.q + '</b><span class="ac-mono">Cartas</span></div><div><b>' + x.u + '</b><span class="ac-mono">Distintas</span></div><div><b>' + x.rr + '</b><span class="ac-mono">Raras+</span></div></div>' +
      '<button type="button" class="ac-btn ac-btn-solid" data-ver-set="' + esc(x.s) + '">Ver sus cartas <svg class="ac-arr" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button>'
  }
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

  pintarCarrito()
  if (agotadas.length) {
    // se vendieron desde la última visita
    var idos = C.filter(function (c) { return agotadas.some(function (k) { return k.indexOf(c.id) === 0 }) }).map(function (c) { return "«" + c.n + "»" })
    guardarCarrito()
    if (idos.length) aviso("Ya no quedan copias de " + idos.slice(0, 2).join(" y ") + (idos.length > 2 ? " y " + (idos.length - 2) + " más" : "") + ": " + (idos.length > 1 ? "las" : "la") + " quitamos de tu pedido.")
  }
  // el servidor respondió cuando la tienda ya estaba abierta con el inventario publicado
  window.addEventListener("ac-novedades", function () {
    pintarCarrito()
    if (NUBE.hayCambios(D)) aviso("Hay cambios en el inventario.", "Actualizar", function () { location.reload() })
  })

  // lo que usa la cuenta de clientes (cuenta.js)
  window.AC_TIENDA = {
    nombre: TIENDA, abrirModal: abrirModal, cerrarModal: cerrarModal, abrirCheckout: abrirCheckout, abrirCarrito: abrirCarrito, checkoutAbierto: function () { return !checkout.hidden },
    aviso: aviso, formato: formato, campo: campo, imagen: imagen, cartasTxt: cartasTxt, abrirWhatsApp: abrirWhatsApp, iconos: { cerrar: CERRAR, visto: VISTO, chat: CHAT },
    repintarCheckout: function () { if (!checkout.hidden && $("#formCheckout")) pintarCheckout() },
    // las copias de un pedido cancelado vuelven al catálogo que se está viendo
    devolverCopias: function (lineas) {
      lineas.forEach(function (l) { if (porClave[l.k] !== undefined) P[porClave[l.k]].q += l.n })
      refrescarBotones()
    },
    // vuelve a pedir lo mismo de un pedido viejo; devuelve cuántas copias se pudieron agregar
    agregarLineas: function (lineas) {
      var van = 0
      lineas.forEach(function (l) {
        var i = porClave[l.k], n = i === undefined ? 0 : Math.min(l.n, libresDe(i))
        if (n) carrito[l.k] = (carrito[l.k] || 0) + n
        van += n
      })
      if (van) guardarCarrito()
      return van
    },
  }
  if (vistaCarta) abrirVistaCarta()
  else {
    sincronizarPanel()
    buscar()
    pintarDestacadas()
    pintarSetWidget()
    pintarTiposSet()
    pintarListaSets()
    // el vocabulario que reconoce el idioma de la búsqueda se arma de a poco, en los ratos libres de la
    // página; el cielo animado puede no dejar ninguno, así que cada trozo tiene un plazo
    var descanso = function (f) {
      if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 150 })
      else setTimeout(f, 60)
    }
    descanso(function preparar() {
      var hasta = performance.now() + 8
      if (!B.prepararIdioma(function () { return performance.now() < hasta })) descanso(preparar)
    })
  }
  V.revelar()
  } // arrancar
})()
