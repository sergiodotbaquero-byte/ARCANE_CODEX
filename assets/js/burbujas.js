/* Arcane Codex — piezas visuales: campos de burbujas en canvas, logo, marquesinas,
   contadores animados. Adaptado del diseño tipo póster suizo de la plantilla de
   referencia (burbujas que flotan, se apartan del puntero y explotan al hacer clic). */
(function () {
  "use strict"

  var reducido = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v))
  }
  function mulberry32(seed) {
    var a = seed >>> 0
    return function () {
      a = (a + 0x6d2b79f5) >>> 0
      var t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  function hashStr(s) {
    var h = 2166136261
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    })
  }

  // Confeti de círculos con semilla. Los grandes primero para que los pequeños queden encima.
  function crearBurbujas(seed, w, h, nColores, densidad, escala) {
    densidad = densidad || 1
    escala = escala || 1
    var rnd = mulberry32(seed)
    var unidad = Math.max(6, Math.min(w, h) * 0.12 * escala)
    var n = Math.round(clamp(((w * h) / (unidad * unidad * 1.25)) * densidad, 12, 1400))
    var out = []
    for (var i = 0; i < n; i++) {
      var r = unidad * (0.22 + 1.3 * Math.pow(rnd(), 2.3))
      out.push({
        x: rnd() * (w + r) - r / 2,
        y: rnd() * (h + r) - r / 2,
        r: r,
        c: 1 + Math.floor(rnd() * Math.max(1, nColores - 1)),
        ph: rnd() * Math.PI * 2,
        amp: 1 + rnd() * 3.5,
        sp: 0.25 + rnd() * 0.6,
        ox: 0, oy: 0, s: 1,
      })
    }
    return out.sort(function (a, b) {
      return b.r - a.r
    })
  }

  // El mismo confeti como fondo CSS (para superficies pequeñas sin canvas)
  function burbujasCss(seed, colores, n, maxR) {
    n = n || 34
    maxR = maxR || 46
    var rnd = mulberry32(seed), capas = []
    for (var i = 0; i < n; i++) {
      var r = Math.round(6 + (maxR - 6) * Math.pow(rnd(), 1.8))
      var x = Math.round(rnd() * 100), y = Math.round(rnd() * 100)
      var c = colores[1 + Math.floor(rnd() * Math.max(1, colores.length - 1))] || colores[0]
      capas.push("radial-gradient(circle at " + x + "% " + y + "%, " + c + " 0 " + r + "px, transparent " + (r + 0.6) + "px)")
    }
    return capas.reverse().join(", ") + ", " + (colores[0] || "#2b3bff")
  }

  /* ------------------------------------------------------------- logo */

  // Anillo + cinco gemas de maná en pentágono + aguja de brújula que sigue al puntero.
  var LOGO = {
    anillo: "M14 50a36 36 0 1 0 72 0a36 36 0 1 0-72 0",
    corte: "M8 50H86",
    flecha: "M86 50H98",
    punta: "M85 38L98 50L85 62",
  }
  var GEMAS = []
  for (var k = 0; k < 5; k++) {
    var ang = -Math.PI / 2 + (k * 2 * Math.PI) / 5
    GEMAS.push([50 + Math.cos(ang) * 17.5, 50 + Math.sin(ang) * 17.5])
  }
  var MANA = "WUBRG"

  function logo(o) {
    o = o || {}
    var t = o.tam || 40
    var gemas = GEMAS.map(function (p, i) {
      var fill = o.color ? "var(--mana-" + MANA[i] + ")" : "currentColor"
      return '<circle cx="' + p[0].toFixed(2) + '" cy="' + p[1].toFixed(2) + '" r="5.6" fill="' + fill + '" stroke="none"/>'
    }).join("")
    var aria = o.titulo ? 'role="img" aria-label="' + esc(o.titulo) + '"' : 'aria-hidden="true"'
    return (
      '<svg class="ac-logo ' + (o.clase || "") + '"' + (o.seguir ? " data-seguir" : "") + ' width="' + t + '" height="' + t +
      '" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linecap="round" ' + aria + ">" +
      '<g class="ac-logo-spin"><path d="' + LOGO.anillo + '" stroke-width="9"/>' + gemas +
      '<circle cx="50" cy="50" r="2.8" fill="currentColor" stroke="none"/></g>' +
      '<g class="ac-logo-arrow" style="transform:rotate(-45deg)">' +
      '<path d="' + LOGO.corte + '" stroke-width="5" stroke="' + (o.hueco || "var(--ac-paper)") + '" stroke-linecap="butt" style="transform:translate(0,8px)"/>' +
      '<path d="' + LOGO.flecha + '" stroke-width="8"/>' +
      '<path d="' + LOGO.punta + '" stroke-width="7" stroke-linejoin="round"/></g></svg>'
    )
  }

  // Dibuja el logo (en caja de 100 unidades) sobre un contexto ya escalado
  function dibujarLogo(o, barra, w, h, dpr) {
    o.lineCap = "round"
    o.strokeStyle = "#000"
    o.fillStyle = "#000"
    o.lineWidth = 9
    o.stroke(new Path2D(LOGO.anillo))
    GEMAS.forEach(function (p) {
      o.beginPath()
      o.arc(p[0], p[1], 5.6, 0, Math.PI * 2)
      o.fill()
    })
    o.beginPath()
    o.arc(50, 50, 2.8, 0, Math.PI * 2)
    o.fill()
    o.translate(50, 50)
    o.rotate(-Math.PI / 4)
    o.translate(-50, -50)
    o.globalCompositeOperation = "destination-out"
    o.lineCap = "butt"
    o.lineWidth = 5
    o.translate(0, 8)
    o.stroke(new Path2D(LOGO.corte))
    o.translate(0, -8)
    o.globalCompositeOperation = "source-over"
    o.lineCap = "round"
    o.lineWidth = 8
    o.stroke(new Path2D(LOGO.flecha))
    o.lineJoin = "round"
    o.lineWidth = 7
    o.stroke(new Path2D(LOGO.punta))
    if (barra) {
      o.setTransform(dpr, 0, 0, dpr, 0, 0)
      o.fillRect(w * 0.72, h * 0.74, w * 0.3, h * 0.1)
    }
  }

  // Todas las agujas con data-seguir apuntan al puntero
  ;(function () {
    var px = 0, py = 0, raf = 0
    function unwrap(prev, next) {
      var d = (next - prev) % 360
      if (d > 180) d -= 360
      if (d < -180) d += 360
      return prev + d
    }
    function aplicar() {
      raf = 0
      var svgs = document.querySelectorAll(".ac-logo[data-seguir]")
      for (var i = 0; i < svgs.length; i++) {
        var el = svgs[i], g = el.querySelector(".ac-logo-arrow")
        var r = el.getBoundingClientRect()
        if (!r.width || r.bottom < 0 || r.top > innerHeight) continue
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2
        if (Math.hypot(px - cx, py - cy) < r.width * 0.3) continue
        var prev = +(el.dataset.ang || -45)
        var ang = unwrap(prev, (Math.atan2(py - cy, px - cx) * 180) / Math.PI)
        el.dataset.ang = ang
        g.style.transform = "rotate(" + ang.toFixed(1) + "deg)"
      }
    }
    if (!reducido)
      addEventListener(
        "pointermove",
        function (e) {
          px = e.clientX
          py = e.clientY
          if (!raf) raf = requestAnimationFrame(aplicar)
        },
        { passive: true },
      )
  })()

  /* -------------------------------------------------- campo de burbujas */

  // host: contenedor (position:relative). opciones: seed, colores, densidad, escala,
  // mascara ({tipo:"texto",texto,fuente,ajuste,x,base} | {tipo:"logo",cx,cy,tam,barra}),
  // interactivo, alExplotar, eventos (elemento que recibe el puntero)
  function CampoBurbujas(host, op) {
    var self = this
    var envoltura = document.createElement("div")
    envoltura.className = "ac-bub"
    envoltura.setAttribute("aria-hidden", "true")
    var cv = document.createElement("canvas")
    envoltura.appendChild(cv)
    host.insertBefore(envoltura, host.firstChild)
    var ctx = cv.getContext("2d")
    var vivo = { colores: op.colores, mascara: op.mascara || null }
    var rand = mulberry32((op.seed || 1) ^ 0x5bd1e995)
    var w = 0, h = 0, dpr = 1, lista = [], chispas = [], raf = 0, corriendo = false, visible = true, hueco = null
    var ptr = { x: -1e4, y: -1e4, on: false, dx: 0, dy: 0 }
    var eventos = op.eventos || host
    var interactivo = op.interactivo !== false
    var tamTexto = 0, textoPara = ""

    function armarHueco() {
      var m = vivo.mascara
      hueco = null
      if (!m || m.tipo !== "logo" || typeof Path2D !== "function" || !w || !h) return
      var off = document.createElement("canvas")
      off.width = Math.round(w * dpr)
      off.height = Math.round(h * dpr)
      var o = off.getContext("2d")
      if (!o) return
      var s = (h * m.tam) / 100
      o.setTransform(dpr, 0, 0, dpr, 0, 0)
      o.translate(m.cx * w - s * 50, m.cy * h - s * 50)
      o.scale(s, s)
      dibujarLogo(o, m.barra, w, h, dpr)
      hueco = off
    }

    function dibujar(t) {
      var cols = vivo.colores, m = vivo.mascara
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = "source-over"
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = cols[0] || "#2233ff"
      ctx.fillRect(0, 0, w, h)
      var ts = t / 1000, R = Math.max(70, Math.min(h, w) * 0.34)
      for (var i = 0; i < lista.length; i++) {
        var b = lista[i], tx = 0, ty = 0
        if (ptr.on) {
          var dx = b.x + b.ox - ptr.x, dy = b.y + b.oy - ptr.y
          var d = Math.hypot(dx, dy) || 1, alcance = R + b.r
          if (d < alcance) {
            var f = 1 - d / alcance, empuje = f * f * R * 0.6
            tx = (dx / d) * empuje + ptr.dx * f * 0.6
            ty = (dy / d) * empuje + ptr.dy * f * 0.6
          }
        }
        if (reducido) {
          b.ox = tx
          b.oy = ty
          b.s = 1
        } else {
          b.ox += (tx - b.ox) * 0.09
          b.oy += (ty - b.oy) * 0.09
          b.s += (1 - b.s) * 0.07
        }
        var wx = reducido ? 0 : Math.sin(ts * b.sp + b.ph) * b.amp
        var wy = reducido ? 0 : Math.cos(ts * b.sp * 0.8 + b.ph) * b.amp
        ctx.fillStyle = cols[b.c % cols.length]
        ctx.beginPath()
        ctx.arc(b.x + b.ox + wx, b.y + b.oy + wy, Math.max(0.1, b.r * b.s), 0, Math.PI * 2)
        ctx.fill()
      }
      ptr.dx *= 0.85
      ptr.dy *= 0.85
      if (chispas.length) {
        for (var k = 0; k < chispas.length; k++) {
          var s = chispas[k]
          s.x += s.vx
          s.y += s.vy
          s.vx *= 0.94
          s.vy = s.vy * 0.94 - 0.05
          s.life -= 0.022
          if (s.life <= 0) continue
          ctx.fillStyle = cols[s.c % cols.length]
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2)
          ctx.fill()
        }
        chispas = chispas.filter(function (s) {
          return s.life > 0
        })
      }
      if (m && m.tipo === "texto") {
        var clave = m.fuente + "|" + m.texto + "|" + w + "|" + h + "|" + m.ajuste
        if (clave !== textoPara) {
          ctx.font = "800 100px " + m.fuente
          var mw = ctx.measureText(m.texto).width || 1
          tamTexto = Math.min((100 * w * m.ajuste) / mw, h * 1.32)
          textoPara = clave
        }
        ctx.globalCompositeOperation = "destination-in"
        ctx.fillStyle = "#000"
        ctx.font = "800 " + tamTexto.toFixed(1) + "px " + m.fuente
        ctx.textBaseline = "alphabetic"
        ctx.fillText(m.texto, w * m.x, h * m.base)
      } else if (hueco) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.globalCompositeOperation = "destination-out"
        ctx.drawImage(hueco, 0, 0)
      }
    }

    function bucle(t) {
      dibujar(t)
      raf = requestAnimationFrame(bucle)
    }
    function iniciar() {
      if (corriendo || reducido || !visible || !w) return
      corriendo = true
      raf = requestAnimationFrame(bucle)
    }
    function parar() {
      corriendo = false
      cancelAnimationFrame(raf)
    }
    function redibujar() {
      if (!corriendo) dibujar(performance.now())
    }

    function medir() {
      if (!cv.clientWidth || !cv.clientHeight) return
      w = cv.clientWidth
      h = cv.clientHeight
      dpr = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      lista = crearBurbujas(op.seed || 1, w, h, vivo.colores.length, op.densidad, op.escala)
      textoPara = ""
      armarHueco()
      dibujar(performance.now())
      iniciar()
    }

    function local(e) {
      var r = cv.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    function mover(e) {
      var p = local(e), x = p[0], y = p[1]
      if (ptr.on) {
        ptr.dx = clamp(x - ptr.x, -40, 40)
        ptr.dy = clamp(y - ptr.y, -40, 40)
      }
      ptr.x = x
      ptr.y = y
      ptr.on = x >= -40 && y >= -40 && x <= w + 40 && y <= h + 40
      redibujar()
    }
    function salir() {
      ptr.on = false
      redibujar()
    }
    var abajo = [0, 0]
    function presionar(e) {
      abajo = [e.clientX, e.clientY]
    }
    function soltar(e) {
      if (Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return
      if (e.target && e.target.closest && e.target.closest("a,button,input,label,select,textarea,form")) return
      var p = local(e), x = p[0], y = p[1]
      if (x < 0 || y < 0 || x > w || y > h) return
      // solo explota lo que se ve: el píxel bajo el puntero debe estar pintado
      var px = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data
      if (px[3] < 10) return
      for (var i = lista.length - 1; i >= 0; i--) {
        var b = lista[i]
        if (Math.hypot(b.x + b.ox - x, b.y + b.oy - y) > b.r * b.s + 2) continue
        var n = vivo.colores.length, viejo = b.c
        b.c = 1 + ((b.c + Math.floor(rand() * (n - 2))) % Math.max(1, n - 1))
        b.s = reducido ? 1 : 0
        if (!reducido) {
          for (var k = 0; k < 9; k++) {
            var a = (k / 9) * Math.PI * 2 + rand() * 0.5, sp = 2 + rand() * 4
            chispas.push({ x: b.x + b.ox, y: b.y + b.oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: b.r * (0.18 + rand() * 0.22), c: viejo, life: 1 })
          }
        }
        if (op.alExplotar) op.alExplotar()
        redibujar()
        break
      }
    }

    var ro = typeof ResizeObserver === "function" ? new ResizeObserver(medir) : null
    if (ro) ro.observe(cv)
    var io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(function (es) {
            visible = es.some(function (e) {
              return e.isIntersecting
            })
            if (visible) iniciar()
            else parar()
          })
        : null
    if (io) io.observe(cv)
    function vis() {
      if (document.hidden) parar()
      else iniciar()
    }
    document.addEventListener("visibilitychange", vis)
    if (interactivo) {
      eventos.addEventListener("pointermove", mover, { passive: true })
      eventos.addEventListener("pointerleave", salir)
      eventos.addEventListener("pointerdown", presionar)
      eventos.addEventListener("pointerup", soltar)
    }
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        textoPara = ""
        redibujar()
      })
    medir()

    self.colores = function (c) {
      vivo.colores = c
      redibujar()
    }
    self.mascara = function (m) {
      vivo.mascara = m
      textoPara = ""
      armarHueco()
      redibujar()
    }
    self.destruir = function () {
      parar()
      if (ro) ro.disconnect()
      if (io) io.disconnect()
      document.removeEventListener("visibilitychange", vis)
      eventos.removeEventListener("pointermove", mover)
      eventos.removeEventListener("pointerleave", salir)
      eventos.removeEventListener("pointerdown", presionar)
      eventos.removeEventListener("pointerup", soltar)
      envoltura.remove()
    }
  }

  /* ------------------------------------------------------- marquesina */

  function marquesina(texto, op) {
    op = op || {}
    var REPS = 10, dur = op.duracion || 26
    var item = '<span class="ac-marq-item">' + esc(texto) + logo({ tam: op.grande ? 64 : 36, hueco: "var(--ac-ink)" }) + "</span>"
    var tira = function (oculta) {
      return '<div style="display:flex"' + (oculta ? ' aria-hidden="true"' : "") + ">" + new Array(REPS + 1).join(item) + "</div>"
    }
    return '<div class="ac-marq' + (op.reversa ? " ac-marq-r" : "") + '" style="--d:' + (dur * REPS) / 4 + 's">' + tira(false) + tira(true) + "</div>"
  }

  /* -------------------------------------------------------- contadores */

  function contar(el, final, sufijo) {
    sufijo = sufijo || ""
    var fmt = function (v) {
      return Math.round(v).toLocaleString("es-CO") + sufijo
    }
    if (reducido) {
      el.textContent = fmt(final)
      return
    }
    var t0 = performance.now()
    function paso(now) {
      var p = clamp((now - t0) / 1600, 0, 1), e = 1 - Math.pow(1 - p, 3)
      el.textContent = fmt(final * e)
      if (p < 1) requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  }

  // Revela elementos .ac-reveal al entrar en pantalla
  function revelar(raiz) {
    var els = (raiz || document).querySelectorAll(".ac-reveal:not([data-in])")
    if (typeof IntersectionObserver !== "function" || reducido) {
      els.forEach(function (el) {
        el.dataset.in = "true"
        el.dispatchEvent(new CustomEvent("ac-visible"))
      })
      return
    }
    var io = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return
          e.target.dataset.in = "true"
          e.target.dispatchEvent(new CustomEvent("ac-visible"))
          io.unobserve(e.target)
        })
      },
      { threshold: 0.12 },
    )
    els.forEach(function (el) {
      io.observe(el)
    })
  }

  window.AC_VISUAL = {
    reducido: reducido,
    mulberry32: mulberry32,
    hashStr: hashStr,
    esc: esc,
    burbujasCss: burbujasCss,
    logo: logo,
    CampoBurbujas: CampoBurbujas,
    marquesina: marquesina,
    contar: contar,
    revelar: revelar,
  }
})()
