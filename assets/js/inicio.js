/* Codex Hobby Center — lo que se ve y se usa desde el primer momento: los modos noche y pergamino, el
   sello, los cielos, el menú y la navegación.

   Nada de esto depende de las cartas, así que se carga antes que el inventario: con datos lentos la
   página ya está viva mientras baja el catálogo. La tienda (app.js) llega después; si alguien buscó una
   carta o abrió el carrito antes de tiempo, lo encuentra en AC_INICIO.alAbrir(). */
(function () {
  "use strict"

  var CFG = window.AC_CONFIG || {}
  var V = window.AC_VISUAL
  var raiz = document.getElementById("raiz")
  // ?carta=… : esta pestaña muestra una sola carta (index.html lo marca antes de pintar)
  var vistaCarta = document.documentElement.dataset.vista === "carta"
  function $(s) {
    return document.querySelector(s)
  }
  function $$(s) {
    return Array.prototype.slice.call(document.querySelectorAll(s))
  }

  /* =============================================================== tema */

  // Los dos modos de la marca: «noche» (la versión maestra, por defecto) y «pergamino». index.html ya
  // puso el guardado antes de pintar; aquí se completan los botones, la barra del navegador y los cielos.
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
  function temaGuardado() {
    try {
      return JSON.parse(localStorage.getItem("ac-tema")) || "dark"
    } catch (e) {
      return "dark"
    }
  }
  aplicarTema(temaGuardado())
  $$("[data-tema]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = raiz.dataset.theme === "dark" ? "light" : "dark"
      try {
        localStorage.setItem("ac-tema", JSON.stringify(t))
      } catch (e) {}
      aplicarTema(t)
    })
  })
  // el modo que se elige en una pestaña cambia también en las demás
  window.addEventListener("storage", function (e) {
    if (e.key === "ac-tema") aplicarTema(temaGuardado())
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

  $("#tarjetaCinta").innerHTML = V.marquesina(CFG.tienda || "Codex Hobby Center", { duracion: 24 })

  // siluetas de las cartas mientras baja el inventario; la tienda las cambia por las de verdad
  if (!vistaCarta) {
    var silueta = function (clase, n) {
      return new Array(n + 1).join('<div class="' + clase + '" aria-hidden="true"><i></i><b></b><b></b></div>')
    }
    $("#destacadasGrid").innerHTML = silueta("ac-esq", CFG.destacadas || 8)
    $("#grid").innerHTML = silueta("ac-esq", 10)
  }

  // banda de cuero: la luz de vela sigue al puntero
  var banda = $("#banda")
  if (banda && !V.reducido) {
    banda.addEventListener("pointermove", function (e) {
      var r = banda.getBoundingClientRect()
      banda.style.setProperty("--lx", Math.round(e.clientX - r.left) + "px")
      banda.style.setProperty("--ly", Math.round(e.clientY - r.top) + "px")
    })
  }

  // imágenes que no cargan (íconos de ediciones muy nuevas, cartas sin imagen): se ocultan en vez de mostrarse rotas
  document.addEventListener(
    "error",
    function (e) {
      var t = e.target
      if (t && t.tagName === "IMG") t.style.visibility = "hidden"
    },
    true,
  )

  /* ============================================================ cielos */

  // Cielos estrellados en canvas. Tocar el cielo del inicio o del pie enciende una estrella.
  var encendidas = 0
  function alEncender() {
    encendidas++
    $("#encendidas").textContent = "· " + encendidas + (encendidas === 1 ? " encendida" : " encendidas")
  }
  if (!vistaCarta) cielosTema.push(new V.CampoEstelar($("#cielo"), { seed: 102, densidad: 1, tinta: tintaCielo(), eventos: $("#inicio"), fugaces: true, alEncender: alEncender, despejar: $$(".ac-hero-title, .ac-hero-sello .ac-logo") }))
  new V.CampoEstelar($("#bandaPie"), { seed: 106, densidad: 1.3, fugaces: true, alEncender: alEncender, despejar: $$("#bandaPie .ac-rotulo") })
  new V.CampoEstelar($("#carritoCabeza"), { seed: 107, densidad: 1.6, interactivo: false, despejar: $$("#carritoTitulo span") })

  /* ========================================================= navegación */

  // en la pestaña de una carta, los enlaces a las secciones llevan a la página completa
  if (vistaCarta) $$('a[href^="#"]').forEach(function (a) { a.setAttribute("href", location.pathname + a.getAttribute("href")) })

  var menuBtn = $("#btnMenu"), menu = $("#menuMovil")
  function ponerMenu(abierto) {
    menu.hidden = !abierto
    menuBtn.setAttribute("aria-expanded", String(abierto))
    menuBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="' + (abierto ? "M3.5 3.5l9 9M12.5 3.5l-9 9" : "M2.5 5h11M2.5 11h11") + '"/></svg>'
  }
  function cerrarMenu() {
    ponerMenu(false)
  }
  menuBtn.addEventListener("click", function () {
    ponerMenu(menu.hidden)
  })
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-ir]")) cerrarMenu()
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

  /* ================================= lo que se pide antes de tiempo */

  // Con datos lentos se puede escribir una búsqueda, elegir el orden o tocar el carrito antes de que llegue
  // el inventario: se anota, y la tienda lo toma apenas abre (app.js).
  var antes = {}
  var ESCUCHAS = {
    input: function (e) {
      if (!e.target.closest("form[data-buscador]")) return
      antes.escrito = true
      if (e.target.id === "q") antes.q = e.target.value
    },
    change: function (e) {
      if (e.target.id === "orden") antes.orden = e.target.value
    },
    submit: function (e) {
      if (!e.target.matches("form[data-buscador]")) return
      e.preventDefault()
      var campo = e.target.querySelector("input")
      antes.q = campo.value
      campo.blur() // en el teléfono cierra el teclado
      $("#conteo").textContent = "Buscando…"
      $("#catalogo").scrollIntoView({ behavior: V.reducido ? "auto" : "smooth" })
    },
    click: function (e) {
      var b = e.target.closest("[data-abrir-carrito]")
      if (!b) return
      cerrarMenu()
      antes.carrito = true
      esperar(b)
    },
  }
  Object.keys(ESCUCHAS).forEach(function (t) { document.addEventListener(t, ESCUCHAS[t]) })
  // el botón late hasta que la tienda pueda atenderlo
  function esperar(b) {
    b.dataset.espera = "true"
  }

  window.AC_INICIO = {
    cerrarMenu: cerrarMenu,
    menuAbierto: function () { return !menu.hidden },
    esperar: esperar,
    // la tienda está abriendo y desde aquí atiende ella: devuelve lo que quedó anotado
    alAbrir: function () {
      Object.keys(ESCUCHAS).forEach(function (t) { document.removeEventListener(t, ESCUCHAS[t]) })
      $$("[data-espera]").forEach(function (b) { delete b.dataset.espera })
      return antes
    },
  }
})()
