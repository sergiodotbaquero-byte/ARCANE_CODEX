/* Arcane Codex — piezas visuales de la identidad «Grimorio nocturno» (carpeta SHAPE_IDENTITY):
   el sello (logo), el astrolabio, cielos estrellados en canvas que reaccionan al puntero, cielos
   en CSS para superficies pequeñas, cintas con texto, contadores animados y el revelado al hacer
   scroll. Con «reducir movimiento» activado nada se anima: las estrellas quedan quietas. */
(function () {
  "use strict"

  var reducido = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

  // Los cinco colores oficiales (SHAPE_IDENTITY/02_MANUAL_DE_MARCA.md). Nada fuera de ellos.
  var PALETA = { noche: "#0B1D3A", zafiro: "#163A63", pizarra: "#2E2A28", cuero: "#5B3A2B", pergamino: "#E7DCCF" }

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
  function rgba(hex, a) {
    var n = parseInt(String(hex).replace("#", ""), 16)
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"
  }

  /* ------------------------------------------------------------- el sello */

  // Isotipo maestro (SHAPE_IDENTITY/assets/sigilum-isotipo.svg, caja de 512): anillo astrolabio,
  // cuatro puntos cardinales, nodos diagonales, marco biselado con proporción de carta, estrella
  // de cuatro puntas y núcleo de diamante calado. Sin símbolos de maná (regla de la marca).
  var SELLO = {
    cardinales: "M256 42V82M256 430V470M42 256H82M430 256H470",
    nodos: [[117.4, 117.4], [394.6, 117.4], [394.6, 394.6], [117.4, 394.6]],
    marco: "190,116 322,116 356,150 356,362 322,396 190,396 156,362 156,150",
    filete: "196,130 316,130 342,156 342,356 316,382 196,382 170,356 170,156",
    estrella: "M256 158Q268 244 324 256Q268 268 256 354Q244 268 188 256Q244 244 256 158Z",
    hueco: "M256 232L274 256L256 280L238 256Z",
    nucleo: "M256 246L263 256L256 266L249 256Z",
  }

  // o.tam: tamaño en px · o.titulo: nombre accesible (sin él es decorativo) · o.vivo: se traza al
  // aparecer y la estrella respira · o.clase: clases extra. Los trazos claros usan currentColor;
  // el anillo y el filete, --ac-logo-anillo (zafiro). En tamaños pequeños los trazos engruesan
  // para no perderse y se omiten el anillo fino y el filete interior.
  function logo(o) {
    o = o || {}
    var t = o.tam || 40
    var u = 440 / t // unidades del dibujo por píxel en pantalla
    var g = function (base, px) {
      return +Math.max(base, px * u).toFixed(1)
    }
    var detalle = t >= 56
    var at = function (clase) {
      var c = [clase, o.vivo ? "ac-trazo" : ""].filter(Boolean).join(" ")
      return (c ? ' class="' + c + '"' : "") + (o.vivo ? ' pathLength="1"' : "")
    }
    var azul = "var(--ac-logo-anillo, " + PALETA.zafiro + ")"
    var nodos = SELLO.nodos
      .map(function (p) {
        return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + g(3.5, 0.9) + '"/>'
      })
      .join("")
    var aria = o.titulo ? 'role="img" aria-label="' + esc(o.titulo) + '"' : 'aria-hidden="true" focusable="false"'
    return (
      '<svg class="ac-logo' + (o.vivo ? " ac-logo-vivo" : "") + (o.clase ? " " + o.clase : "") + '" width="' + t + '" height="' + t +
      '" viewBox="36 36 440 440" fill="none" ' + aria + ">" +
      '<g class="ac-logo-orbita">' +
      "<circle" + at("") + ' cx="256" cy="256" r="196" stroke="' + azul + '" stroke-width="' + g(5, 1.1) + '"/>' +
      (detalle ? "<circle" + at("") + ' cx="256" cy="256" r="180" stroke="currentColor" stroke-opacity=".55" stroke-width="' + g(2, 0.7) + '"/>' : "") +
      "<path" + at("") + ' d="' + SELLO.cardinales + '" stroke="currentColor" stroke-width="' + g(4, 1.2) + '" stroke-linecap="round"/>' +
      '<g class="ac-logo-nodos" fill="currentColor" fill-opacity=".75">' + nodos + "</g></g>" +
      (detalle ? "<polygon" + at("ac-logo-filete") + ' points="' + SELLO.filete + '" fill="' + azul + '" fill-opacity=".22" stroke="' + azul + '" stroke-width="' + g(3, 0.6) + '"/>' : "") +
      "<polygon" + at("") + ' points="' + SELLO.marco + '" stroke="currentColor" stroke-width="' + g(8, 1.6) + '"/>' +
      '<g class="ac-logo-chispa"><path d="' + SELLO.estrella + SELLO.hueco + '" fill="currentColor" fill-rule="evenodd"/>' +
      '<path class="ac-logo-nucleo" d="' + SELLO.nucleo + '" fill="currentColor"/></g>' +
      "</svg>"
    )
  }

  // La estrella de cuatro puntas del sello como ícono suelto (separadores y adornos)
  var CHISPA = "M12 1Q13.35 10.65 19.63 12Q13.35 13.35 12 23Q10.65 13.35 4.37 12Q10.65 10.65 12 1Z"
  function chispa(t, clase) {
    return (
      '<svg class="ac-chispa-ico' + (clase ? " " + clase : "") + '" width="' + t + '" height="' + t +
      '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + CHISPA + '" fill="currentColor"/></svg>'
    )
  }

  // Astrolabio grabado: anillos finos con graduación cada 5°, para poner detrás del sello
  function astrolabio() {
    var marcas = "", nodos = ""
    for (var i = 0; i < 72; i++) {
      var a = (i * 5 * Math.PI) / 180, largo = i % 6 === 0 ? 3 : 1.3
      marcas +=
        "M" + (50 + Math.cos(a) * 47).toFixed(2) + " " + (50 + Math.sin(a) * 47).toFixed(2) +
        "L" + (50 + Math.cos(a) * (47 - largo)).toFixed(2) + " " + (50 + Math.sin(a) * (47 - largo)).toFixed(2)
    }
    for (var k = 0; k < 4; k++) {
      var b = (k * Math.PI) / 2, x = 50 + Math.cos(b) * 40.5, y = 50 + Math.sin(b) * 40.5
      nodos += '<rect x="' + (x - 0.9).toFixed(2) + '" y="' + (y - 0.9).toFixed(2) + '" width="1.8" height="1.8" transform="rotate(45 ' + x.toFixed(2) + " " + y.toFixed(2) + ')" fill="currentColor" stroke="none"/>'
    }
    return (
      '<svg class="ac-astro" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">' +
      '<g class="ac-astro-a"><circle cx="50" cy="50" r="48.4" stroke-width=".16"/><circle cx="50" cy="50" r="47" stroke-width=".12"/><path d="' + marcas + '" stroke-width=".16"/></g>' +
      '<g class="ac-astro-b"><circle cx="50" cy="50" r="40.5" stroke-width=".14" stroke-dasharray=".35 1.4"/>' + nodos + "</g>" +
      '<g class="ac-astro-c"><circle cx="50" cy="50" r="35" stroke-width=".1"/><path d="M50 13V19M50 81V87M13 50H19M81 50H87" stroke-width=".14"/></g>' +
      "</svg>"
    )
  }

  /* ------------------------------------------------- cielo en CSS (sin canvas) */

  // Fondo de cielo nocturno para superficies pequeñas: estrellas de pergamino, una niebla zafiro y
  // un resplandor cálido de cuero. La misma semilla da siempre el mismo cielo.
  function cieloCss(seed, o) {
    o = o || {}
    var rnd = mulberry32(seed || 1), n = o.estrellas || 28, capas = []
    for (var i = 0; i < n; i++) {
      var x = (rnd() * 100).toFixed(1), y = (rnd() * 100).toFixed(1)
      var r = 0.5 + 1.5 * Math.pow(rnd(), 3), a = (0.35 + 0.6 * rnd()).toFixed(2)
      capas.push("radial-gradient(circle at " + x + "% " + y + "%, " + rgba(PALETA.pergamino, a) + " 0 " + r.toFixed(2) + "px, transparent " + (r + 0.9).toFixed(2) + "px)")
    }
    var nx = Math.round(18 + rnd() * 64), ny = Math.round(12 + rnd() * 50)
    capas.push("radial-gradient(ellipse 75% 65% at " + nx + "% " + ny + "%, " + rgba(PALETA.zafiro, 0.95) + ", transparent 72%)")
    capas.push("radial-gradient(ellipse 60% 50% at " + (100 - nx) + "% " + Math.round(78 + rnd() * 20) + "%, " + rgba(PALETA.cuero, 0.5) + ", transparent 70%)")
    return capas.join(", ") + ", " + PALETA.noche
  }

  /* ------------------------------------------------------- cielo en canvas */

  // Estrella de cuatro puntas cóncava, como la del sello (rx: medio ancho, ry: medio alto)
  function trazarChispa(c, x, y, rx, ry) {
    c.beginPath()
    c.moveTo(x, y - ry)
    c.quadraticCurveTo(x + rx * 0.18, y - ry * 0.12, x + rx, y)
    c.quadraticCurveTo(x + rx * 0.18, y + ry * 0.12, x, y + ry)
    c.quadraticCurveTo(x - rx * 0.18, y + ry * 0.12, x - rx, y)
    c.quadraticCurveTo(x - rx * 0.18, y - ry * 0.12, x, y - ry)
    c.closePath()
  }

  // host: contenedor con position:relative (el canvas lo cubre). op: seed, densidad (1 = normal),
  // tinta (color de las estrellas), interactivo (luz de vela y constelaciones junto al puntero;
  // tocar enciende una estrella), alEncender(), eventos (elemento que recibe el puntero) y
  // fugaces (de vez en cuando cruza una estrella fugaz).
  function CampoEstelar(host, op) {
    op = op || {}
    var self = this
    var capa = document.createElement("div")
    capa.className = "ac-cielo-capa"
    capa.setAttribute("aria-hidden", "true")
    var cv = document.createElement("canvas")
    capa.appendChild(cv)
    host.insertBefore(capa, host.firstChild)
    var ctx = cv.getContext("2d")
    var tinta = op.tinta || PALETA.pergamino
    var rand = mulberry32(((op.seed || 1) ^ 0x9e3779b9) >>> 0)
    var interactivo = op.interactivo !== false
    var eventos = op.eventos || host
    var RADIO = 150 // alcance de las constelaciones alrededor del puntero
    var w = 0, h = 0, dpr = 1, base = 0, ultimo = 0
    var estrellas = [], chispas = [], fugaz = null, proxFugaz = 0
    var raf = 0, corriendo = false, visible = true
    var ptr = { x: 0, y: 0, on: false }
    var luz = { x: 0, y: 0, a: 0 } // luz de vela: sigue al puntero con un poco de retraso
    var par = { x: 0, y: 0 } // paralaje suave según el puntero (de -1 a 1)

    function crear() {
      var r = mulberry32(op.seed || 1)
      var n = Math.round(clamp(((w * h) / 5200) * (op.densidad || 1), 16, 520))
      estrellas = []
      for (var i = 0; i < n; i++) {
        var z = r() // profundidad: las cercanas son más grandes, más brillantes y se mueven más
        estrellas.push({ x: r() * w, y: r() * h, z: z, r: 0.35 + Math.pow(z, 3) * 1.45, a: 0.22 + z * 0.62, ph: r() * 6.283, sp: 0.35 + r() * 1.3, cruz: z > 0.95, b: 0, bf: 0 })
      }
      base = n
    }
    function px(s) {
      return s.x + par.x * 14 * s.z
    }
    function py(s) {
      return s.y + par.y * 10 * s.z
    }

    function dibujar(t) {
      var dt = ultimo ? clamp((t - ultimo) / 16.7, 0.5, 3) : 1
      ultimo = t
      var ts = t / 1000, activo = ptr.on && interactivo, i, s, x, y
      if (reducido) {
        luz.x = ptr.x
        luz.y = ptr.y
        luz.a = activo ? 1 : 0
      } else {
        par.x += ((activo ? (ptr.x / w - 0.5) * 2 : 0) - par.x) * 0.04 * dt
        par.y += ((activo ? (ptr.y / h - 0.5) * 2 : 0) - par.y) * 0.04 * dt
        luz.x += (ptr.x - luz.x) * Math.min(1, 0.14 * dt)
        luz.y += (ptr.y - luz.y) * Math.min(1, 0.14 * dt)
        luz.a += ((activo ? 1 : 0) - luz.a) * Math.min(1, 0.06 * dt)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)

      if (luz.a > 0.01) {
        var gr = ctx.createRadialGradient(luz.x, luz.y, 0, luz.x, luz.y, 240)
        gr.addColorStop(0, rgba(tinta, 0.085 * luz.a))
        gr.addColorStop(1, rgba(tinta, 0))
        ctx.fillStyle = gr
        ctx.fillRect(luz.x - 240, luz.y - 240, 480, 480)

        // constelaciones: las estrellas cerca de la luz se unen con sus dos vecinas más próximas
        var cerca = []
        for (i = 0; i < estrellas.length; i++) {
          s = estrellas[i]
          x = px(s)
          y = py(s)
          var d = Math.hypot(x - luz.x, y - luz.y)
          if (d < RADIO) cerca.push([x, y, d])
        }
        ctx.strokeStyle = tinta
        ctx.lineWidth = 0.6
        for (var a = 0; a < cerca.length; a++) {
          var m1 = -1, m2 = -1, d1 = 1e9, d2 = 1e9
          for (var b = 0; b < cerca.length; b++) {
            if (a === b) continue
            var dd = Math.hypot(cerca[a][0] - cerca[b][0], cerca[a][1] - cerca[b][1])
            if (dd < d1) {
              d2 = d1
              m2 = m1
              d1 = dd
              m1 = b
            } else if (dd < d2) {
              d2 = dd
              m2 = b
            }
          }
          var fuerza = 0.38 * luz.a * (1 - cerca[a][2] / RADIO)
          if (m1 >= 0 && d1 < RADIO * 0.8) {
            ctx.globalAlpha = fuerza
            ctx.beginPath()
            ctx.moveTo(cerca[a][0], cerca[a][1])
            ctx.lineTo(cerca[m1][0], cerca[m1][1])
            ctx.stroke()
          }
          if (m2 >= 0 && d2 < RADIO * 0.6) {
            ctx.globalAlpha = fuerza * 0.6
            ctx.beginPath()
            ctx.moveTo(cerca[a][0], cerca[a][1])
            ctx.lineTo(cerca[m2][0], cerca[m2][1])
            ctx.stroke()
          }
        }
      }

      ctx.fillStyle = tinta
      for (i = 0; i < estrellas.length; i++) {
        s = estrellas[i]
        x = px(s)
        y = py(s)
        if (s.b > s.bf) s.b = reducido ? s.bf : s.b + (s.bf - s.b) * Math.min(1, 0.025 * dt)
        var titila = reducido ? 1 : 0.72 + 0.28 * Math.sin(ts * s.sp + s.ph)
        var al = Math.min(1, s.a * titila + s.b * 0.7)
        var rr = s.r * (1 + s.b * 1.6)
        ctx.globalAlpha = al
        ctx.beginPath()
        ctx.arc(x, y, rr, 0, 6.283)
        ctx.fill()
        if (s.cruz || s.b > 0.04) {
          var largo = rr * (3.4 + s.b * 5)
          ctx.globalAlpha = al * 0.55
          trazarChispa(ctx, x, y, largo * 0.7, largo)
          ctx.fill()
        }
      }

      if (chispas.length) {
        for (i = 0; i < chispas.length; i++) {
          var c = chispas[i]
          c.x += c.vx * dt
          c.y += c.vy * dt
          c.vx *= Math.pow(0.95, dt)
          c.vy = c.vy * Math.pow(0.95, dt) - 0.035 * dt
          c.v -= 0.016 * dt
          if (c.v <= 0) continue
          ctx.globalAlpha = c.v
          trazarChispa(ctx, c.x, c.y, c.r * 1.6 * c.v + 0.3, c.r * 2.3 * c.v + 0.4)
          ctx.fill()
        }
        chispas = chispas.filter(function (c) {
          return c.v > 0
        })
      }

      if (op.fugaces && !reducido) {
        if (!fugaz && t > proxFugaz) {
          if (proxFugaz) {
            var dir = rand() < 0.5 ? 1 : -1
            fugaz = { x: w * (0.15 + rand() * 0.7), y: h * rand() * 0.4, vx: dir * (6 + rand() * 4), vy: 2.2 + rand() * 2, v: 1 }
          }
          proxFugaz = t + 6000 + rand() * 9000
        }
        if (fugaz) {
          fugaz.x += fugaz.vx * dt
          fugaz.y += fugaz.vy * dt
          fugaz.v -= 0.02 * dt
          if (fugaz.v <= 0 || fugaz.x < -80 || fugaz.x > w + 80 || fugaz.y > h + 80) fugaz = null
          else {
            var cx = fugaz.x - fugaz.vx * 16, cy = fugaz.y - fugaz.vy * 16
            var lg = ctx.createLinearGradient(cx, cy, fugaz.x, fugaz.y)
            lg.addColorStop(0, rgba(tinta, 0))
            lg.addColorStop(1, rgba(tinta, 0.85 * Math.min(1, fugaz.v * 1.6)))
            ctx.globalAlpha = 1
            ctx.strokeStyle = lg
            ctx.lineWidth = 1.3
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(cx, cy)
            ctx.lineTo(fugaz.x, fugaz.y)
            ctx.stroke()
          }
        }
      }
      ctx.globalAlpha = 1
    }

    function bucle(t) {
      dibujar(t)
      raf = requestAnimationFrame(bucle)
    }
    function iniciar() {
      if (corriendo || reducido || !visible || !w || document.hidden) return
      corriendo = true
      ultimo = 0
      raf = requestAnimationFrame(bucle)
    }
    function parar() {
      corriendo = false
      cancelAnimationFrame(raf)
    }
    function redibujar() {
      if (!corriendo && w) dibujar(performance.now())
    }

    function medir() {
      if (!cv.clientWidth || !cv.clientHeight) return
      w = cv.clientWidth
      h = cv.clientHeight
      dpr = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      crear()
      dibujar(performance.now())
      iniciar()
    }

    function local(e) {
      var r = cv.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    function mover(e) {
      var p = local(e)
      ptr.x = p[0]
      ptr.y = p[1]
      ptr.on = p[0] >= 0 && p[1] >= 0 && p[0] <= w && p[1] <= h
      if (luz.a < 0.05) {
        luz.x = ptr.x
        luz.y = ptr.y
      }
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
      if (e.target && e.target.closest && e.target.closest("a,button,input,label,select,textarea,form,summary")) return
      var p = local(e), x = p[0], y = p[1]
      if (x < 0 || y < 0 || x > w || y > h) return
      // enciende la estrella más cercana; si no hay ninguna a mano, nace una nueva donde tocaste
      var mejor = null, dmin = 26
      for (var i = 0; i < estrellas.length; i++) {
        var s = estrellas[i], d = Math.hypot(px(s) - x, py(s) - y)
        if (d < dmin) {
          dmin = d
          mejor = s
        }
      }
      if (!mejor) {
        mejor = { x: x - par.x * 14 * 0.9, y: y - par.y * 10 * 0.9, z: 0.9, r: 1.1, a: 0.8, ph: rand() * 6.283, sp: 0.8, cruz: true, b: 0, bf: 0 }
        estrellas.push(mejor)
        if (estrellas.length > base + 80) estrellas.splice(base, 1)
      }
      mejor.b = 1
      mejor.bf = 0.45
      mejor.cruz = true
      if (!reducido) {
        for (var k = 0; k < 12; k++) {
          var ang = (k / 12) * Math.PI * 2 + rand() * 0.4, vel = 1.2 + rand() * 2.6
          chispas.push({ x: px(mejor), y: py(mejor), vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 0.8, r: 0.7 + rand() * 1.3, v: 1 })
        }
      }
      if (op.alEncender) op.alEncender()
      redibujar()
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
    medir()

    self.tinta = function (c) {
      tinta = c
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
      capa.remove()
    }
  }

  /* ------------------------------------------------------- marquesina */

  function marquesina(texto, op) {
    op = op || {}
    var REPS = 10, dur = op.duracion || 26
    var item = '<span class="ac-marq-item">' + esc(texto) + chispa(op.grande ? 28 : 16) + "</span>"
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

  // Revela los elementos .ac-reveal al entrar en pantalla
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
    PALETA: PALETA,
    mulberry32: mulberry32,
    hashStr: hashStr,
    esc: esc,
    logo: logo,
    chispa: chispa,
    astrolabio: astrolabio,
    cieloCss: cieloCss,
    CampoEstelar: CampoEstelar,
    marquesina: marquesina,
    contar: contar,
    revelar: revelar,
  }
})()
