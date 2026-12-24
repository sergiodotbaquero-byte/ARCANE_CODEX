/* Codex Hobby Center — piezas visuales de la identidad de la marca (carpeta SHAPE_IDENTITY):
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

  // El sello del códice (SHAPE_IDENTITY/assets/codex-isotipo.svg, caja de 512): anillo astrolabio con
  // cuatro puntos cardinales y nodos diagonales; adentro, un libro abierto de tapas biseladas con
  // sus renglones y su remate en diamante y, encima, la estrella de cuatro puntas con el núcleo
  // calado. Sin símbolos de maná ni emblemas de otras marcas (regla del manual).
  var SELLO = {
    cardinales: "M256 42V82M256 430V470M42 256H82M430 256H470",
    nodos: [[117.4, 117.4], [394.6, 117.4], [394.6, 394.6], [117.4, 394.6]],
    tapas: "M124 232L138 220L146 338L244 352L256 364L268 352L366 338L374 220L388 232L380 350L272 366L256 382L240 366L132 350ZM256 360L268 378L256 396L244 378Z",
    paginas: "M252 240C228 216 178 214 148 222L154 328C186 322 228 326 252 346ZM260 240C284 216 334 214 364 222L358 328C326 322 284 326 260 346Z",
    renglones: "M170 250C194 246 222 248 236 258M172 274C196 270 222 272 236 282M174 298C198 294 222 296 236 306M342 250C318 246 290 248 276 258M340 274C316 270 290 272 276 282M338 298C314 294 290 296 276 306",
    lomo: "M256 239V346",
    estrella: "M256 106Q264 148 300 156Q264 164 256 206Q248 164 212 156Q248 148 256 106Z",
    hueco: "M256 143L266 156L256 169L246 156Z",
    nucleo: "M256 150L261 156L256 162L251 156Z",
  }
  // Para tamaños pequeños, el mismo dibujo con más aire entre las tapas y las páginas y la estrella
  // maciza y un poco mayor: con la geometría maestra todo se junta en una mancha.
  var SELLO_CHICO = {
    tapas: "M118 234L135 219L143 339L244 354L256 366L268 354L369 339L377 219L394 234L386 354L272 371L256 388L240 371L126 354Z",
    paginas: "M256 243C232 217 186 215 155 223L161 322C191 317 230 321 256 341C282 321 321 317 351 322L357 223C326 215 280 217 256 243Z",
    lomo: "M256 243V341",
    estrella: "M256 98Q266 144 304 153Q266 162 256 208Q246 162 208 153Q246 144 256 98Z",
  }

  // o.tam: tamaño en px · o.titulo: nombre accesible (sin él es decorativo) · o.vivo: al aparecer
  // se traza el anillo, se abre el libro y la estrella queda respirando · o.clase: clases extra.
  // Los trazos claros usan currentColor; el anillo, --ac-logo-anillo (zafiro), y las páginas,
  // --ac-logo-pagina. En tamaños pequeños los trazos engruesan para no perderse y se omiten el
  // anillo fino, los renglones y el calado de la estrella.
  function logo(o) {
    o = o || {}
    var t = o.tam || 40
    var u = 440 / t // unidades del dibujo por píxel en pantalla
    var g = function (base, px) {
      return +Math.max(base, px * u).toFixed(1)
    }
    var detalle = t >= 56
    var d = detalle ? SELLO : SELLO_CHICO
    var trazo = o.vivo ? ' class="ac-trazo" pathLength="1"' : ""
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
      "<circle" + trazo + ' cx="256" cy="256" r="196" stroke="' + azul + '" stroke-width="' + g(5, 1.1) + '"/>' +
      (detalle ? "<circle" + trazo + ' cx="256" cy="256" r="180" stroke="currentColor" stroke-opacity=".55" stroke-width="' + g(2, 0.7) + '"/>' : "") +
      "<path" + trazo + ' d="' + SELLO.cardinales + '" stroke="currentColor" stroke-width="' + g(4, 1.2) + '" stroke-linecap="round"/>' +
      '<g class="ac-logo-nodos" fill="currentColor" fill-opacity=".75">' + nodos + "</g></g>" +
      '<g class="ac-logo-libro"><path d="' + d.tapas + '" fill="currentColor"/>' +
      '<path d="' + d.paginas + '" fill="var(--ac-logo-pagina, none)" stroke="currentColor" stroke-width="' + g(6.5, 1.15) + '" stroke-linejoin="round"/>' +
      (detalle ? '<path d="' + SELLO.renglones + '" stroke="currentColor" stroke-opacity=".45" stroke-width="' + g(3, 0.7) + '" stroke-linecap="round"/>' : "") +
      '<path d="' + d.lomo + '" stroke="currentColor" stroke-width="' + g(6, 1.3) + '"/></g>' +
      '<g class="ac-logo-chispa"><path d="' + d.estrella + (detalle ? SELLO.hueco : "") + '" fill="currentColor" fill-rule="evenodd"/>' +
      (detalle ? '<path class="ac-logo-nucleo" d="' + SELLO.nucleo + '" fill="currentColor"/>' : "") + "</g>" +
      "</svg>"
    )
  }

  // La estrella de cuatro puntas del sello como ícono suelto (separadores y adornos)
  var CHISPA = "M12 1Q13.76 10.24 21.68 12Q13.76 13.76 12 23Q10.24 13.76 2.32 12Q10.24 10.24 12 1Z"
  function chispa(t, clase) {
    return (
      '<svg class="ac-chispa-ico' + (clase ? " " + clase : "") + '" width="' + t + '" height="' + t +
      '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + CHISPA + '" fill="currentColor"/></svg>'
    )
  }

  // Astrolabio grabado: anillos finos con graduación cada 5°, para poner detrás del sello. Cada anillo es un
  // dibujo aparte: así girar no obliga al navegador a redibujar (dentro de un mismo SVG sí, en cada cuadro)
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
    var anillo = function (clase, dibujo) {
      return '<svg class="' + clase + '" viewBox="0 0 100 100" fill="none" stroke="currentColor" focusable="false">' + dibujo + "</svg>"
    }
    return (
      '<div class="ac-astro" aria-hidden="true">' +
      anillo("ac-astro-a", '<circle cx="50" cy="50" r="48.4" stroke-width=".16"/><circle cx="50" cy="50" r="47" stroke-width=".12"/><path d="' + marcas + '" stroke-width=".16"/>') +
      anillo("ac-astro-b", '<circle cx="50" cy="50" r="40.5" stroke-width=".14" stroke-dasharray=".35 1.4"/>' + nodos) +
      anillo("ac-astro-c", '<circle cx="50" cy="50" r="35" stroke-width=".1"/><path d="M50 13V19M50 81V87M13 50H19M81 50H87" stroke-width=".14"/>') +
      "</div>"
    )
  }

  /* ------------------------------------------------- cielo en CSS (sin canvas) */

  // Fondo de cielo nocturno para superficies pequeñas: estrellas de pergamino, una niebla zafiro y
  // un resplandor cálido de cuero. La misma semilla da siempre el mismo cielo.
  // o.libre: [x0, y0, x1, y1] en %, la zona del logo, donde no se pone ninguna estrella.
  function cieloCss(seed, o) {
    o = o || {}
    var rnd = mulberry32(seed || 1), n = o.estrellas || 28, capas = [], l = o.libre
    for (var i = 0; i < n; i++) {
      var x = (rnd() * 100).toFixed(1), y = (rnd() * 100).toFixed(1)
      var r = 0.5 + 1.5 * Math.pow(rnd(), 3), a = (0.35 + 0.6 * rnd()).toFixed(2)
      if (l && x > l[0] && x < l[2] && y > l[1] && y < l[3]) continue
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
  // tocar enciende una estrella), alEncender(), eventos (elemento que recibe el puntero),
  // fugaces (de vez en cuando cruza una estrella fugaz) y despejar (elementos del logo: el manual
  // pide aire a su alrededor, así que ahí no se pone ninguna estrella).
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
    var raf = 0, reloj = 0, corriendo = false, visible = true
    var calma = false // nada se mueve: las estrellas solo titilan
    var ptr = { x: 0, y: 0, on: false }
    var luz = { x: 0, y: 0, a: 0 } // luz de vela: sigue al puntero con un poco de retraso
    var par = { x: 0, y: 0 } // paralaje suave según el puntero (de -1 a 1)

    function crear() {
      var r = mulberry32(op.seed || 1)
      var n = Math.round(clamp(((w * h) / 5200) * (op.densidad || 1), 16, 520))
      var o = cv.getBoundingClientRect()
      var logos = (op.despejar || []).map(function (e) {
        var b = e.getBoundingClientRect(), aire = Math.min(24, b.height * 0.2)
        return [b.left - o.left - aire, b.top - o.top - aire, b.right - o.left + aire, b.bottom - o.top + aire]
      })
      estrellas = []
      for (var i = 0; i < n; i++) {
        var z = r() // profundidad: las cercanas son más grandes, más brillantes y se mueven más
        var s = { x: r() * w, y: r() * h, z: z, r: 0.35 + Math.pow(z, 3) * 1.45, a: 0.22 + z * 0.62, ph: r() * 6.283, sp: 0.35 + r() * 1.3, cruz: z > 0.95, b: 0, bf: 0 }
        var tapa = logos.some(function (l) { return s.x > l[0] && s.x < l[2] && s.y > l[1] && s.y < l[3] })
        if (!tapa) estrellas.push(s)
      }
      base = estrellas.length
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
      var haciaX = activo ? (ptr.x / w - 0.5) * 2 : 0, haciaY = activo ? (ptr.y / h - 0.5) * 2 : 0
      if (reducido) {
        luz.x = ptr.x
        luz.y = ptr.y
        luz.a = activo ? 1 : 0
      } else {
        par.x += (haciaX - par.x) * 0.04 * dt
        par.y += (haciaY - par.y) * 0.04 * dt
        luz.x += (ptr.x - luz.x) * Math.min(1, 0.14 * dt)
        luz.y += (ptr.y - luz.y) * Math.min(1, 0.14 * dt)
        luz.a += ((activo ? 1 : 0) - luz.a) * Math.min(1, 0.06 * dt)
      }
      calma = !fugaz && !chispas.length && Math.abs(haciaX - par.x) + Math.abs(haciaY - par.y) < 0.01 &&
        Math.abs((activo ? 1 : 0) - luz.a) < 0.02 && (!activo || Math.hypot(ptr.x - luz.x, ptr.y - luz.y) < 1)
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
        if (s.b - s.bf > 0.02) calma = false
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
            calma = false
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

    // Titilan tan despacio que en calma bastan 10 cuadros por segundo: se ve igual y el teléfono descansa. Con el
    // puntero en movimiento, chispas o una estrella fugaz, el cielo va a la par de la pantalla.
    function bucle(t) {
      reloj = 0
      dibujar(t)
      if (calma) reloj = setTimeout(seguir, 90)
      else seguir()
    }
    function seguir() {
      reloj = 0
      raf = requestAnimationFrame(bucle)
    }
    function despertar() {
      if (!reloj) return
      clearTimeout(reloj)
      seguir()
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
      clearTimeout(reloj)
      reloj = 0
    }
    function redibujar() {
      if (corriendo) despertar()
      else if (w) dibujar(performance.now())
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
    // el logo cambia de tamaño cuando llega su letra
    if (op.despejar && document.fonts) document.fonts.ready.then(medir)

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
