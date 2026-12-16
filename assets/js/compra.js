/* Codex Hobby Center — piezas de la experiencia de compra. Vienen de la tienda TOP DECK, que a su vez
   partió de componentes de 21st.dev, y aquí están reescritas en JavaScript sin dependencias:

   · cantidad  selector con números que ruedan; si lo mantienes presionado sigue contando y, en el
               límite del stock, tiembla y dice por qué (21st «Quantity Stepper»).
   · volar     la carta vuela en arco hasta el botón del carrito, boca abajo con el dorso de la
               casa, y el botón acusa el golpe (21st «Add to basket», de motion.dev).
   · carta3d   la carta de la ficha como un objeto en la mano: se arrastra para girarla, un toque la
               voltea y siempre se asienta en la cara más cercana.
   · inclinar  las cartas del catálogo se inclinan hacia el puntero con un reflejo de vela
               (21st «Tilt Card»).
   · cifra     los totales ruedan hasta el valor nuevo (21st «Number Ticker»).
   · barras    el código de barras decorativo del recibo (21st «Receipt Tiers»).

   Con «reducir movimiento» activado en el sistema los cambios ocurren sin animación. */
(function () {
  "use strict"

  var V = window.AC_VISUAL
  var esc = V.esc
  var SUAVE = "cubic-bezier(0.23, 1, 0.32, 1)"
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null
  function reducido() {
    return !!(mq && mq.matches)
  }
  // las capas flotantes van dentro de .ac-root para heredar los colores de la marca
  function capa() {
    return document.getElementById("raiz") || document.body
  }

  /* ========================================================== cantidad */

  var ESPERA = 380, CADA = 90, AVISO_MS = 900
  var MENOS = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9"/></svg>'
  var MAS = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9M8 3.5v9"/></svg>'

  // o: { id, valor, min, max, item (qué se cuenta, para los nombres accesibles), tope (texto en el máximo) }
  // Al cambiar, el selector emite «ac-cantidad» con { id, valor, antes }.
  function cantidad(o) {
    var de = o.item ? " de " + esc(o.item) : ""
    return (
      '<div class="ac-qty" role="group" aria-label="Cantidad' + de + '" data-qty="' + esc(o.id) + '" data-min="' + o.min + '" data-max="' + o.max + '" data-val="' + o.valor + '"' +
      (o.tope ? ' data-tope="' + esc(o.tope) + '"' : "") + ">" +
      '<button type="button" data-qty-paso="-1" aria-label="Una copia menos' + de + '"' + (o.valor <= o.min ? ' aria-disabled="true"' : "") + ">" + MENOS + "</button>" +
      '<span class="ac-qty-win" aria-hidden="true"><span class="ac-qty-dig">' + o.valor + "</span></span>" +
      '<button type="button" data-qty-paso="1" aria-label="Una copia más' + de + '"' + (o.valor >= o.max ? ' aria-disabled="true"' : "") + ">" + MAS + "</button>" +
      '<span class="ac-sr" aria-live="polite"></span></div>'
    )
  }

  function marcar(b, si) {
    if (!b) return
    if (si) b.setAttribute("aria-disabled", "true")
    else b.removeAttribute("aria-disabled")
  }

  // Pone el número sin volver a pintar el selector: el anterior sale y el nuevo entra rodando
  // (hacia arriba al sumar, hacia abajo al restar).
  function fijarCantidad(el, n) {
    var antes = +el.dataset.val
    el.dataset.val = n
    var ventana = el.querySelector(".ac-qty-win")
    if (ventana && n !== antes) {
      var dir = n > antes ? 1 : -1
      ventana.innerHTML = reducido()
        ? '<span class="ac-qty-dig">' + n + "</span>"
        : '<span class="ac-qty-dig ac-qty-out" style="--dir:' + dir + '">' + antes + '</span><span class="ac-qty-dig ac-qty-in" style="--dir:' + dir + '">' + n + "</span>"
    }
    var b = el.querySelectorAll("[data-qty-paso]")
    marcar(b[0], n <= +el.dataset.min)
    marcar(b[1], n >= +el.dataset.max)
    var vivo = el.querySelector("[aria-live]")
    if (vivo) vivo.textContent = String(n)
  }

  // En el límite no se apaga: tiembla y explica por qué no sigue
  function limite(el, dir) {
    var max = +el.dataset.max, min = +el.dataset.min
    var txt = dir > 0
      ? el.dataset.tope || (max <= 0 ? "No quedan copias" : "Solo hay " + max + (max === 1 ? " disponible" : " disponibles"))
      : "El mínimo es " + min
    var vieja = el.querySelector(".ac-qty-note")
    if (vieja) vieja.remove()
    var nota = document.createElement("span")
    nota.className = "ac-qty-note"
    nota.setAttribute("aria-hidden", "true")
    nota.textContent = txt
    el.appendChild(nota)
    el.dataset.limit = ""
    var vivo = el.querySelector("[aria-live]")
    if (vivo) vivo.textContent = txt
    clearTimeout(el._limite)
    el._limite = setTimeout(function () {
      nota.remove()
      delete el.dataset.limit
    }, AVISO_MS)
    if (!reducido() && el.animate)
      el.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }],
        { duration: 320, easing: SUAVE },
      )
  }

  // Mueve una unidad; devuelve si se movió
  function paso(el, dir) {
    if (!el || !el.isConnected) return false
    var v = +el.dataset.val, n = v + dir
    if (n >= +el.dataset.min && n <= +el.dataset.max) {
      fijarCantidad(el, n)
      el.dispatchEvent(new CustomEvent("ac-cantidad", { bubbles: true, detail: { id: el.dataset.qty, valor: n, antes: v } }))
      return true
    }
    limite(el, dir)
    return false
  }

  // Un toque cuenta en el clic (así un dedo que empieza a desplazar la página no cambia el número);
  // mantenerlo presionado repite. Si la lista se vuelve a pintar mientras tanto, se sigue con el
  // selector nuevo que tenga el mismo id.
  var sostener = { espera: 0, repite: 0, activo: false }
  function soltar() {
    clearTimeout(sostener.espera)
    clearInterval(sostener.repite)
  }
  function vigente(id, el) {
    if (el && el.isConnected) return el
    var todos = document.querySelectorAll("[data-qty]")
    for (var i = 0; i < todos.length; i++) if (todos[i].dataset.qty === id) return todos[i]
    return null
  }
  document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest && e.target.closest("[data-qty-paso]")
    if (!b || e.button !== 0) return
    var el = b.closest("[data-qty]"), dir = +b.dataset.qtyPaso, id = el.dataset.qty
    soltar()
    sostener.activo = false
    sostener.espera = setTimeout(function () {
      sostener.activo = true
      if (!paso(vigente(id, el), dir)) return
      sostener.repite = setInterval(function () {
        if (!paso(vigente(id, el), dir)) soltar()
      }, CADA)
    }, ESPERA)
  })
  document.addEventListener("pointerup", soltar)
  document.addEventListener("pointercancel", soltar)
  document.addEventListener("pointerout", function (e) {
    var b = e.target.closest && e.target.closest("[data-qty-paso]")
    if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) soltar()
  })
  window.addEventListener("blur", soltar)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-qty-paso]")
    if (!b) return
    if (sostener.activo) {
      sostener.activo = false
      return
    }
    paso(b.closest("[data-qty]"), +b.dataset.qtyPaso)
  })
  document.addEventListener("contextmenu", function (e) {
    if (e.target.closest && e.target.closest("[data-qty-paso]")) e.preventDefault()
  })

  /* ============================================================= volar */

  var DURACION = 450
  // como algo que se lanza: sale despacio y llega rápido
  var CURVA = "cubic-bezier(0.74, 0.18, 0.93, 0.69)"
  var FUERZA = 0.5, PICO = 0.15, GIRO = 0.9, ATERRIZA = 40, PASOS = 24

  function cuadratica(t, a, c, b) {
    return (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b
  }
  function envolver(v) {
    return ((((v + 180) % 360) + 360) % 360) - 180
  }
  // Puntos (x, y, giro) de un arco cuadrático en el sentido del reloj desde 0,0 hasta dx,dy
  function arco(dx, dy) {
    var largo = Math.hypot(dx, dy) || 1
    var cx = dx * PICO + (dy / largo) * FUERZA * largo
    var cy = dy * PICO - (dx / largo) * FUERZA * largo
    function tangente(t) {
      var tx = 2 * (1 - t) * cx + 2 * t * (dx - cx), ty = 2 * (1 - t) * cy + 2 * t * (dy - cy)
      return (Math.atan2(ty, tx) * 180) / Math.PI
    }
    var inicio = tangente(0), vuelta = envolver(tangente(1) - inicio), puntos = []
    for (var i = 0; i <= PASOS; i++) {
      var t = i / PASOS
      // la carta se inclina con la curva y llega derecha
      puntos.push({ t: t, x: cuadratica(t, 0, cx, dx), y: cuadratica(t, 0, cy, dy), giro: envolver(tangente(t) - (inicio + vuelta * t)) * GIRO })
    }
    return puntos
  }

  function bolsaVisible() {
    var bolsas = document.querySelectorAll("[data-bolsa]")
    for (var i = 0; i < bolsas.length; i++) {
      var r = bolsas[i].getBoundingClientRect()
      if (r.width && r.height && r.bottom > 0 && r.top < window.innerHeight) return bolsas[i]
    }
    return null
  }

  function golpe(bolsa, dx, dy) {
    if (!bolsa.animate) return
    if (!reducido()) {
      var empuje = function (k) {
        return "translate(" + (dx * k).toFixed(2) + "px, " + (dy * k).toFixed(2) + "px)"
      }
      bolsa.animate(
        [{ transform: "none" }, { transform: empuje(7), offset: 0.2 }, { transform: empuje(-3), offset: 0.5 }, { transform: empuje(1), offset: 0.75 }, { transform: "none" }],
        { duration: 480, easing: "ease-out" },
      )
    }
    // el anillo va por fuera del botón, que recorta lo que se le sale
    var r = bolsa.getBoundingClientRect(), anillo = document.createElement("span")
    anillo.className = "ac-ping"
    anillo.setAttribute("aria-hidden", "true")
    anillo.style.left = r.left + "px"
    anillo.style.top = r.top + "px"
    anillo.style.width = r.width + "px"
    anillo.style.height = r.height + "px"
    capa().appendChild(anillo)
    var a = anillo.animate(
      [{ boxShadow: "0 0 0 0 rgba(231, 220, 207, .75)" }, { boxShadow: "0 0 0 " + (reducido() ? 4 : 16) + "px rgba(231, 220, 207, 0)" }],
      { duration: 520, easing: "ease-out" },
    )
    a.onfinish = a.oncancel = function () {
      anillo.remove()
    }
  }

  // desde: el elemento (o su rectángulo) de donde sale la carta
  function volar(desde) {
    var bolsa = bolsaVisible()
    if (!bolsa) return
    var de = desde && desde.getBoundingClientRect ? desde.getBoundingClientRect() : desde
    var a = bolsa.getBoundingClientRect()
    if (!de || !de.width || reducido() || !bolsa.animate) {
      golpe(bolsa, 0, reducido() ? 0 : 1)
      return
    }
    // vuela boca abajo, con el dorso de la casa, ajustada al alto de la carta
    var alto = Math.min(de.height, (de.width * 680) / 488), ancho = (alto * 488) / 680
    var izq = de.left + (de.width - ancho) / 2, arriba = de.top + (de.height - alto) / 2
    var carta = document.createElement("div")
    carta.className = "ac-vuelo"
    carta.setAttribute("aria-hidden", "true")
    carta.innerHTML = V.logo({ tam: Math.max(24, Math.round(ancho * 0.62)) })
    carta.style.left = izq + "px"
    carta.style.top = arriba + "px"
    carta.style.width = ancho + "px"
    carta.style.height = alto + "px"
    capa().appendChild(carta)

    var dx = a.left + a.width / 2 - (izq + ancho / 2), dy = a.top + a.height / 2 - (arriba + alto / 2)
    var fin = Math.min(1, ATERRIZA / Math.max(ancho, alto)), largo = Math.hypot(dx, dy) || 1
    var cuadros = arco(dx, dy).map(function (p) {
      return {
        offset: p.t,
        transform: "translate(" + p.x.toFixed(1) + "px, " + p.y.toFixed(1) + "px) rotate(" + p.giro.toFixed(1) + "deg) scale(" + (1 + (fin - 1) * p.t).toFixed(3) + ")",
        opacity: p.t < 0.95 ? 1 : 1 - (p.t - 0.95) / 0.05,
      }
    })
    var listo = false
    function aterrizar() {
      if (listo) return
      listo = true
      carta.remove()
      golpe(bolsa, dx / largo, dy / largo)
    }
    var anim = carta.animate(cuadros, { duration: DURACION, easing: CURVA, fill: "forwards" })
    anim.onfinish = aterrizar
    anim.oncancel = aterrizar
  }

  /* =========================================================== carta3d */

  var GRADOS_PX = 0.6, TOQUE = 6, INCLINA_MAX = 20
  function caraCercana(g) {
    return Math.round(g / 180) * 180
  }

  // el: .ac-flip con su .ac-flip-in (el que gira). Emite «ac-carta3d» con { atras } al cambiar de cara.
  function carta3d(el) {
    var giro = el.querySelector(".ac-flip-in")
    var rot = { x: 0, y: 0 }, arrastre = null, atras = false
    function pintar() {
      giro.style.transform = "rotateX(" + rot.x.toFixed(2) + "deg) rotateY(" + rot.y.toFixed(2) + "deg)"
      var ahora = Math.abs(caraCercana(rot.y) / 180) % 2 === 1
      if (ahora !== atras) {
        atras = ahora
        el.dataset.girada = String(atras)
        el.dispatchEvent(new CustomEvent("ac-carta3d", { bubbles: true, detail: { atras: atras } }))
      }
    }
    function voltear() {
      rot = { x: 0, y: caraCercana(rot.y) + 180 }
      pintar()
    }
    el.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId)
      arrastre = { x: e.clientX, y: e.clientY, de: { x: rot.x, y: rot.y }, ultX: e.clientX, ultT: e.timeStamp, v: 0, mov: 0 }
      el.dataset.arrastrando = ""
    })
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse" && !arrastre) {
        // el reflejo de la vela sigue al puntero
        var r = el.getBoundingClientRect()
        el.style.setProperty("--gx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%")
        el.style.setProperty("--gy", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%")
      }
      if (!arrastre) return
      var dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y
      arrastre.mov = Math.max(arrastre.mov, Math.hypot(dx, dy))
      if (e.timeStamp > arrastre.ultT) arrastre.v = (e.clientX - arrastre.ultX) / (e.timeStamp - arrastre.ultT)
      arrastre.ultX = e.clientX
      arrastre.ultT = e.timeStamp
      rot = { y: arrastre.de.y + dx * GRADOS_PX, x: Math.max(-INCLINA_MAX, Math.min(INCLINA_MAX, arrastre.de.x - dy * GRADOS_PX)) }
      pintar()
    })
    function fin(e, cancelado) {
      if (!arrastre) return
      var a = arrastre
      arrastre = null
      delete el.dataset.arrastrando
      if (cancelado) {
        // el navegador tomó el gesto (por ejemplo, para desplazar la página): vuelve a su cara
        rot = { x: 0, y: caraCercana(rot.y) }
        return pintar()
      }
      if (a.mov < TOQUE) return voltear()
      // un dedo que se detuvo antes de soltar no lleva impulso
      var v = e.timeStamp - a.ultT > 100 ? 0 : a.v
      // la proyección del impulso elige la cara hacia la que se lanzó, pero un gesto voltea una vez como mucho
      var meta = caraCercana(rot.y + v * 99 * GRADOS_PX), inicio = caraCercana(a.de.y)
      rot = { x: 0, y: Math.max(inicio - 180, Math.min(inicio + 180, meta)) }
      pintar()
    }
    el.addEventListener("pointerup", function (e) {
      fin(e, false)
    })
    el.addEventListener("pointercancel", function (e) {
      fin(e, true)
    })
    return { voltear: voltear }
  }

  /* ========================================================== inclinar */

  // Las cartas del catálogo (.ac-tile-arte > .ac-tile-img) se inclinan hacia el puntero.
  // Solo con mouse: en pantallas táctiles no hay puntero que seguir.
  var INCLINA = 14
  ;(function inclinar() {
    var actual = null, cuadro = 0
    function quieta() {
      cancelAnimationFrame(cuadro)
      if (!actual) return
      delete actual.dataset.tilt
      actual.style.transform = ""
      actual = null
    }
    document.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType !== "mouse" || reducido()) return quieta()
        var arte = e.target.closest && e.target.closest(".ac-tile-arte")
        var el = arte && arte.querySelector(".ac-tile-img")
        if (el !== actual) quieta()
        if (!el) return
        // se mide en el contenedor, que no gira, para que la inclinación no altere la posición del puntero
        var r = arte.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
        if (x < 0 || x > 1 || y < 0 || y > 1) return quieta()
        actual = el
        cancelAnimationFrame(cuadro)
        cuadro = requestAnimationFrame(function () {
          el.dataset.tilt = ""
          el.style.transform = "perspective(900px) translateY(-6px) rotateX(" + ((0.5 - y) * INCLINA).toFixed(2) + "deg) rotateY(" + ((x - 0.5) * INCLINA).toFixed(2) + "deg) scale(1.02)"
          el.style.setProperty("--gx", (x * 100).toFixed(1) + "%")
          el.style.setProperty("--gy", (y * 100).toFixed(1) + "%")
        })
      },
      { passive: true },
    )
    document.addEventListener("pointerout", function (e) {
      if (!e.relatedTarget) quieta()
    })
  })()

  /* ============================================================= cifra */

  // Escribe valor en el (con fmt) rodando desde el valor anterior
  function cifra(el, valor, fmt) {
    var de = el.dataset.cifra == null ? NaN : +el.dataset.cifra
    el.dataset.cifra = valor
    cancelAnimationFrame(el._cifra)
    if (!isFinite(de) || de === valor || reducido()) {
      el.textContent = fmt(valor)
      return
    }
    var t0 = performance.now(), dur = 420
    function cuadro(t) {
      var k = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3)
      el.textContent = fmt(Math.round(de + (valor - de) * e))
      if (k < 1) el._cifra = requestAnimationFrame(cuadro)
    }
    cuadro(t0)
  }

  /* ============================================================ barras */

  // Barras decorativas a partir del número del pedido: seis bits por carácter (barra, espacio,
  // barra, espacio…); un bit encendido la dibuja el doble de ancha.
  function barras(valor) {
    var rects = "", x = 0, txt = "*" + valor + "*"
    for (var i = 0; i < txt.length; i++) {
      var cod = txt.charCodeAt(i)
      for (var bit = 0; bit < 6; bit++) {
        var w = ((cod >> bit) & 1) + 1
        if (bit % 2 === 0) rects += '<rect x="' + x + '" width="' + w + '" height="1"/>'
        x += w
      }
      x += 1
    }
    return '<svg class="ac-barras" viewBox="0 0 ' + x + ' 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + rects + "</svg>"
  }

  window.AC_COMPRA = {
    cantidad: cantidad,
    fijarCantidad: fijarCantidad,
    volar: volar,
    carta3d: carta3d,
    cifra: cifra,
    barras: barras,
    reducido: reducido,
  }
})()
