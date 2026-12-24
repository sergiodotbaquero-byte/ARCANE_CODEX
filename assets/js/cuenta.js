/* Codex Hobby Center — la cuenta de clientes: entrar, crear la cuenta, seguir los pedidos y guardar los
   datos de entrega. Necesita que la tienda tenga su base de datos conectada y la cuenta de administración
   creada (conexion.js); mientras tanto, el botón «Entrar» explica qué falta. El equipo entra igual que los
   clientes: su rol le muestra el botón para ir al panel.

   Enlaces que abre: #cuenta (la cuenta) y #enlace=… (elegir una clave; lo manda el staff por mensaje). */
(function () {
  "use strict"

  var NUBE = window.AC_NUBE, V = window.AC_VISUAL, CFG = window.AC_CONFIG || {}, esc = V.esc
  var T = null, caja = document.getElementById("cuentaCaja"), modal = document.getElementById("cuenta")
  var enlace = "", pedidos = null, abiertas = false
  var pendiente = null // se tocó «Entrar» (o se llegó con #cuenta) antes de que la tienda estuviera lista
  var sesion = null // mientras se pregunta de quién es la sesión guardada
  var alEntrar = null // qué hacer después de entrar, si se llegó desde el pedido o el recibo

  function $(s, r) { return (r || caja).querySelector(s) }
  function marca(si) {
    // la sesión la guarda el navegador en una galleta que esta página no puede leer; esta marca solo
    // dice si vale la pena preguntar por ella
    try { si ? localStorage.setItem("ac-sesion", "1") : localStorage.removeItem("ac-sesion") } catch (e) {}
  }
  function haySesion() {
    try { return localStorage.getItem("ac-sesion") === "1" } catch (e) { return false }
  }
  function ponerUsuario(u) {
    NUBE.usuario = u || null
    marca(!!u)
    document.querySelectorAll(".ac-cuenta-btn").forEach(function (b) {
      b.setAttribute("aria-label", u ? "Mi cuenta: " + u.nombre : "Entrar o crear cuenta")
      b.title = u ? "Mi cuenta" : "Entrar o crear cuenta"
      if (b.dataset.vacio === undefined) b.dataset.vacio = b.innerHTML
      b.innerHTML = u ? "<b>" + esc(Array.from(u.nombre)[0].toUpperCase()) + "</b><span>" + esc(u.nombre.split(" ")[0]) + "</span>" : b.dataset.vacio
    })
    document.querySelectorAll("[data-cuenta-texto]").forEach(function (b) { b.textContent = u ? "Mi cuenta" : "Entrar o crear cuenta" })
    if (T) T.repintarCheckout()
  }

  /* --------------------------------------------------------- formularios */

  function campo(nom, etiqueta, valor, o) {
    return T.campo(nom, etiqueta, valor, Object.assign({ pre: "cu" }, o))
  }
  function campoClave(nom, etiqueta, nueva, min) {
    return '<div class="ac-campo"><label for="cu-' + nom + '">' + etiqueta + '</label><span class="ac-clave"><input class="ac-field" id="cu-' + nom + '" name="' + nom + '" type="password" autocomplete="' + (nueva ? "new-password" : "current-password") +
      '" maxlength="200" required aria-describedby="cu-' + nom + '-error"><button type="button" class="ac-linkbtn" data-ver-clave aria-label="Mostrar la clave">Ver</button></span>' +
      (nueva ? '<small class="ac-campo-nota">Mínimo ' + (min || 8) + " caracteres. Tres o cuatro palabras sueltas funcionan muy bien.</small>" : "") +
      '<small class="ac-campo-error" id="cu-' + nom + '-error"></small></div>'
  }
  function ponerError(f, nom, txt) {
    var el = f.elements[nom], s = $("#cu-" + nom + "-error", f)
    if (el && el.setAttribute) txt ? el.setAttribute("aria-invalid", "true") : el.removeAttribute("aria-invalid")
    if (s) s.textContent = txt || ""
    return el
  }
  // Envía un formulario: apaga el botón mientras tanto y muestra cada error donde toca
  function enviar(f, metodo, ruta, cuerpo, bien) {
    var b = $("[type=submit]", f), msg = $(".ac-msg", f), texto = b.innerHTML
    if (b.disabled) return
    f.querySelectorAll("[aria-invalid]").forEach(function (el) { ponerError(f, el.name, "") })
    b.disabled = true
    b.innerHTML = '<span class="ac-spin" aria-hidden="true"></span>Un momento…'
    msg.textContent = ""
    delete msg.dataset.s
    NUBE.pedir(metodo, ruta, cuerpo).then(
      function (r) {
        b.disabled = false
        b.innerHTML = texto
        bien(r, msg)
      },
      function (e) {
        b.disabled = false
        b.innerHTML = texto
        if (sesionCerrada(e)) return
        var el = e.datos.campo && ponerError(f, e.datos.campo, e.message)
        if (el && el.focus) return el.focus()
        msg.dataset.s = "error"
        msg.textContent = e.message
      },
    )
  }
  function sesionCerrada(e) {
    if (e.codigo !== "entrar") return false
    ponerUsuario(null)
    verEntrar("entrar", e.message)
    return true
  }
  function valores(f) {
    var v = {}
    Array.prototype.forEach.call(f.elements, function (el) {
      if (el.name) v[el.name] = el.type === "checkbox" ? el.checked : el.value.trim()
    })
    return v
  }

  /* -------------------------------------------------------------- vistas */

  function pintar(vista, titulo, texto, cuerpo) {
    caja.dataset.vista = vista
    caja.innerHTML =
      '<button type="button" class="ac-icon ac-modal-close" data-cerrar-cuenta aria-label="Cerrar">' + T.iconos.cerrar + "</button>" +
      '<div class="ac-co"><header class="ac-co-head"><span class="ac-label">Tu cuenta</span><h2 id="cuentaTitulo" tabindex="-1">' + titulo + "</h2>" +
      (texto ? '<p class="ac-lede">' + texto + "</p>" : "") + "</header>" + cuerpo + "</div>"
    caja.scrollTop = 0
  }

  var PRIVACIDAD =
    '<details class="ac-cuenta-datos"><summary>Cómo usamos tus datos</summary><p>' + esc(CFG.tienda || "La tienda") + " guarda tu nombre, correo, celular y dirección para preparar, entregar y hacerle seguimiento a tus pedidos. " +
    "No los vendemos. Solo los ven las personas de la tienda, la transportadora que lleva tu envío y los servicios donde funciona esta página. " +
    "Puedes verlos, corregirlos o borrarlos cuando quieras desde tu cuenta, o escribiéndonos (Ley 1581 de 2012).</p></details>"

  function verEntrar(vista, mensaje) {
    var crear = vista === "crear"
    pintar("entrar", crear ? "Crea tu cuenta" : "Entra a tu cuenta",
      crear ? "Con ella sigues cada pedido y compras sin volver a escribir tus datos. Es gratis." : "Mira en qué va cada pedido y compra sin volver a escribir tus datos.",
      '<div class="ac-seg ac-cuenta-tabs" role="group" aria-label="Entrar o crear cuenta"><button type="button" data-vista-cuenta="entrar" aria-pressed="' + !crear + '">Ya tengo cuenta</button><button type="button" data-vista-cuenta="crear" aria-pressed="' + crear + '">Crear cuenta</button></div>' +
      '<form class="ac-cuenta-form" data-form="' + vista + '" novalidate>' +
      (crear
        ? campo("nombre", "Nombre", "", { req: true, auto: "name", max: 60 }) +
          campo("celular", "Celular (WhatsApp)", "", { req: true, auto: "tel", tipo: "tel", modo: "tel", max: 20 }) +
          campo("correo", "Correo", "", { req: true, auto: "email", tipo: "email", max: 120 }) + campoClave("clave", "Clave", true) +
          '<div class="ac-campo"><label class="ac-co-recordar ac-cuenta-acepta"><input type="checkbox" name="acepta" id="cu-acepta" required aria-describedby="cu-acepta-error"> <span>Autorizo a ' + esc(T.nombre) + ' a usar mis datos para atender mis pedidos.</span></label><small class="ac-campo-error" id="cu-acepta-error"></small></div>' + PRIVACIDAD
        : campo("correo", "Correo", "", { req: true, auto: "username", tipo: "email", max: 120 }) + campoClave("clave", "Clave")) +
      '<p class="ac-msg" role="alert"' + (mensaje ? ' data-s="error">' + esc(mensaje) : ">") + "</p>" +
      '<button type="submit" class="ac-btn ac-btn-solid">' + (crear ? "Crear mi cuenta" : "Entrar") + "</button>" +
      (crear ? "" : '<button type="button" class="ac-linkbtn" data-vista-cuenta="olvide">Olvidé mi clave</button>') + "</form>" + (crear ? "" : EQUIPO))
    enfocar(crear ? "[name=nombre]" : "[name=correo]")
  }
  var EQUIPO = '<p class="ac-cuenta-equipo">¿Trabajas en la tienda? <a class="ac-enlace" href="/staff/">Entra al panel</a></p>'

  // Todavía no hay cuentas que abrir: se dice por qué y qué se puede hacer mientras tanto
  function verCerradas(vista) {
    var seguir = function (texto, clase) { return '<button type="button" class="ac-btn ' + clase + '" data-cerrar-cuenta>' + texto + "</button>" }
    var acciones = function (html) { return '<div class="ac-cuenta-form">' + html + "</div>" }
    if (NUBE.falta === "respuesta") return esperar(NUBE.respuesta, vista)
    if (NUBE.falta === "servidor")
      pintar("entrar", "Abre la tienda desde su servidor", "Esta página se abrió con doble clic. Así funcionan el catálogo y los pedidos por mensaje, pero no las cuentas. En la carpeta del proyecto corre <code>npm run dev</code> y entra por la dirección que aparece.",
        acciones('<a class="ac-btn ac-btn-solid" href="http://localhost:8765/#cuenta">Abrir localhost:8765</a>' + seguir("Seguir aquí", "ac-btn-line")))
    else if (NUBE.falta === "conexion")
      pintar("entrar", "No pudimos conectar con la tienda", "Revisa tu internet e intenta de nuevo. Lo que llevas en el carrito sigue ahí.",
        acciones('<button type="button" class="ac-btn ac-btn-solid" data-reintentar>Intentar de nuevo</button>' + seguir("Seguir comprando", "ac-btn-line")))
    else if (NUBE.falta === "cuenta" && NUBE.enCasa)
      pintar("entrar", "Crea la primera cuenta", "Esta tienda todavía no tiene cuentas. La primera es la de administración: con ella entras al panel, y desde ese momento tus clientes también pueden crear la suya aquí.",
        acciones('<a class="ac-btn ac-btn-solid" href="/staff/">Crear la cuenta de administración</a>' + seguir("Ahora no", "ac-btn-line")))
    else
      pintar("entrar", "Aún no abrimos las cuentas", "No necesitas una para comprar: arma tu pedido, envíanoslo y coordinamos el pago y la entrega por mensaje.",
        acciones(seguir("Seguir comprando", "ac-btn-solid")) + EQUIPO)
    enfocar("#cuentaTitulo")
  }
  // El servidor todavía no contesta: la ventana espera y después abre lo que toca
  function esperar(promesa, vista) {
    pintar("entrar", "Un momento…", "", '<p class="ac-cargando" data-espera><span class="ac-spin" aria-hidden="true"></span>Conectando con la tienda</p>')
    promesa.then(function () { if (!modal.hidden && $("[data-espera]")) abrir(vista) })
  }
  function verOlvide() {
    pintar("entrar", "¿Olvidaste tu clave?",
      "Escríbenos desde el celular que tienes en tu cuenta y te mandamos un enlace para elegir una nueva.",
      '<div class="ac-cuenta-form">' + (CFG.whatsapp ? '<button type="button" class="ac-btn ac-btn-solid" data-pedir-clave>' + T.iconos.chat + "Pedirlo por WhatsApp</button>" : "") +
      '<button type="button" class="ac-btn ac-btn-line" data-vista-cuenta="entrar">Volver</button></div>')
    enfocar(".ac-cuenta-form button")
  }
  function verElegirClave() {
    pintar("entrar", "Un momento…", "", '<p class="ac-cargando"><span class="ac-spin" aria-hidden="true"></span>Revisando el enlace</p>')
    NUBE.pedir("POST", "cuenta/enlace/ver", { enlace: enlace }).then(
      function (r) {
        if (r.staff) return location.replace("/staff/#enlace=" + enlace)
        pintar("entrar", "Hola, " + esc(r.nombre.split(" ")[0]), "Elige la clave nueva de <b>" + esc(r.correo) + "</b>.",
          '<form class="ac-cuenta-form" data-form="enlace" novalidate><input type="hidden" autocomplete="username" value="' + esc(r.correo) + '">' + campoClave("clave", "Clave nueva", true) +
          '<p class="ac-msg" role="alert"></p><button type="submit" class="ac-btn ac-btn-solid">Guardar y entrar</button></form>')
        enfocar("[name=clave]")
      },
      function (e) {
        olvidarEnlace()
        verEntrar("entrar", e.message)
      },
    )
  }
  function olvidarEnlace() {
    enlace = ""
    if (/^#(?:enlace=|cuenta$)/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search)
  }

  /* ----------------------------------------------------------- mi cuenta */

  var ESTADOS = {
    pendiente: "Esperando pago", pagado: "Pagado", preparando: "En preparación", enviado: "En camino", listo: "Listo para entregar", entregado: "Entregado", cancelado: "Cancelado",
  }
  // cuántos pasos van hechos y cómo se llama el que sigue
  function ruta(p) {
    if (p.estado === "cancelado") return ""
    var persona = p.metodo === "personal"
    var pasos = ["Recibido", "Pago confirmado", persona ? "Listo para entregar" : "En camino", "Entregado"]
    var van = { pendiente: 1, pagado: 2, preparando: 2, enviado: 3, listo: 3, entregado: 4 }[p.estado]
    if (p.estado === "pendiente") pasos[1] = "Esperando pago"
    if (p.estado === "preparando") pasos[2] = "Lo estamos preparando"
    return '<ol class="ac-ruta" aria-label="Cómo va tu pedido">' + pasos.map(function (t, k) {
      return "<li" + (k < van ? ' data-hecho="true"' : "") + (k === van ? ' aria-current="step"' : "") + '><span class="ac-ruta-nodo" aria-hidden="true">' + (k < van ? T.iconos.visto : k + 1) + "</span><span>" + t + "</span></li>"
    }).join("") + "</ol>"
  }
  function fecha(iso) {
    var d = new Date(iso)
    return isNaN(d) ? "" : d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })
  }
  function imagenDe(l) {
    var id = l.k.split("|")[0]
    return l.img ? '<img src="https://cards.scryfall.io/small/front/' + id[0] + "/" + id[1] + "/" + id + '.jpg" alt="" loading="lazy">' : "<span></span>"
  }
  function pedidoHTML(p, abierto) {
    var total = p.subtotal + (p.costoEnvio || 0)
    return '<li class="ac-ped"><details' + (abierto ? " open" : "") + '><summary><span class="ac-ped-num">#' + p.numero + '</span><span class="ac-ped-estado" data-estado="' + p.estado + '">' + ESTADOS[p.estado] + "</span>" +
      "<small>" + fecha(p.creado) + " · " + T.cartasTxt(p.copias) + '</small><span class="ac-price">' + T.formato(total) + "</span></summary>" +
      '<div class="ac-ped-cuerpo">' + ruta(p) +
      (p.estado === "pendiente" ? '<p class="ac-ped-nota">Apartamos tus cartas. Te escribimos para coordinar el pago.</p>' : "") +
      (p.guia ? '<p class="ac-ped-nota">Guía de envío: <b>' + esc(p.guia) + "</b></p>" : "") +
      '<ul class="ac-co-lineas">' + p.lineas.map(function (l) {
        return "<li>" + imagenDe(l) + "<span><b>" + esc(l.nombre) + "</b><small>" + l.n + " × " + T.formato(l.precio) + " · " + esc(l.det) + '</small></span><span class="ac-price">' + T.formato(l.precio * l.n) + "</span></li>"
      }).join("") + "</ul>" +
      '<dl class="ac-co-cuentas"><div><dt>' + (p.metodo === "envio" ? "Envío a " + esc(p.direccion) + ", " + esc(p.ciudad) : "Entrega en persona") + "</dt><dd>" + (p.metodo !== "envio" ? "Gratis" : p.costoEnvio == null ? "Por confirmar" : p.costoEnvio ? T.formato(p.costoEnvio) : "Gratis") + "</dd></div></dl>" +
      '<div class="ac-ped-acciones"><button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-repetir="' + p.id + '">Pedir de nuevo</button>' +
      (p.estado === "pendiente" ? '<button type="button" class="ac-linkbtn" data-cancelar="' + p.id + '">Cancelar pedido</button>' : "") + "</div></div></details></li>"
  }
  function pintarPedidos() {
    var donde = $("#cuentaPedidos")
    if (!donde) return
    donde.innerHTML = !pedidos
      ? '<p class="ac-cargando"><span class="ac-spin" aria-hidden="true"></span>Buscando tus pedidos…</p>'
      : pedidos.length
        ? '<ul class="ac-peds">' + pedidos.map(function (p, k) { return pedidoHTML(p, k === 0 && p.estado !== "entregado" && p.estado !== "cancelado") }).join("") + "</ul>"
        : '<div class="ac-cuenta-vacio">' + V.chispa(24) + "<p>Aquí vas a ver cada pedido y en qué va.</p>" + '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-cerrar-cuenta>Buscar cartas</button></div>'
  }
  function verCuenta() {
    var u = NUBE.usuario, cliente = u.rol === "cliente", e = u.entrega
    pintar("cuenta", "Hola, " + esc(u.nombre.split(" ")[0]), esc(u.correo),
      '<div class="ac-cuenta-arriba">' + (cliente ? "" : '<a class="ac-btn ac-btn-solid ac-btn-sm" href="/staff/">Ir al panel (' + esc(u.rolNombre) + ")</a>") + '<button type="button" class="ac-btn ac-btn-line ac-btn-sm" data-salir>Salir</button></div>' +
      '<div class="ac-cuenta-grid">' +
      (cliente ? '<section aria-labelledby="cuPedidos"><h3 class="ac-cuenta-h" id="cuPedidos">Tus pedidos</h3><div id="cuentaPedidos" aria-live="polite"></div></section>' : "") +
      '<section class="ac-cuenta-lado"><form class="ac-cuenta-form" data-form="datos" novalidate><h3 class="ac-cuenta-h">Tus datos</h3>' +
      campo("nombre", "Nombre", u.nombre, { req: true, auto: "name", max: 60 }) + campo("celular", "Celular (WhatsApp)", u.celular, { req: cliente, auto: "tel", tipo: "tel", modo: "tel", max: 20 }) +
      (cliente
        ? '<div class="ac-campo"><label for="cu-metodo">Cómo prefieres recibir</label><span class="ac-select"><select id="cu-metodo" name="metodo"><option value="">Lo elijo en cada pedido</option><option value="envio"' + (e.metodo === "envio" ? " selected" : "") + '>Envío a domicilio</option><option value="personal"' + (e.metodo === "personal" ? " selected" : "") + ">Entrega en persona</option></select></span></div>" +
          campo("direccion", "Dirección", e.direccion, { auto: "street-address", max: 120, opcional: true }) + campo("ciudad", "Ciudad", e.ciudad, { auto: "address-level2", max: 60, opcional: true })
        : "") +
      '<p class="ac-msg" role="status"></p><button type="submit" class="ac-btn ac-btn-line ac-btn-sm">Guardar cambios</button></form>' +
      '<details class="ac-cuenta-mas"><summary>Cambiar mi clave</summary><form class="ac-cuenta-form" data-form="clave" novalidate><input type="hidden" autocomplete="username" value="' + esc(u.correo) + '">' + campoClave("actual", "Clave de ahora") + campoClave("clave", "Clave nueva", true, cliente ? 8 : 10) +
      '<p class="ac-msg" role="status"></p><button type="submit" class="ac-btn ac-btn-line ac-btn-sm">Cambiar clave</button></form></details>' +
      (cliente
        ? '<details class="ac-cuenta-mas"><summary>Borrar mi cuenta</summary><form class="ac-cuenta-form" data-form="borrar" novalidate><p class="ac-ped-nota">Borramos tu cuenta y tus datos de entrega guardados. Los pedidos que ya hiciste quedan en el registro de ventas de la tienda. No se puede deshacer.</p>' + campoClave("actual", "Escribe tu clave para confirmar").replace(/cu-actual/g, "cu-borrar") +
          '<p class="ac-msg" role="alert"></p><button type="submit" class="ac-btn ac-btn-line ac-btn-sm">Borrar mi cuenta</button></form></details>'
        : "") + "</section></div>")
    if (cliente) {
      pintarPedidos()
      NUBE.pedir("GET", "cuenta/pedidos").then(
        function (r) {
          pedidos = r.pedidos
          pintarPedidos()
        },
        function (er) {
          if (sesionCerrada(er)) return
          var d = $("#cuentaPedidos")
          if (d) d.innerHTML = '<p class="ac-msg" data-s="error">' + esc(er.message) + "</p>"
        },
      )
    }
    enfocar("#cuentaTitulo")
  }

  function enfocar(sel) {
    setTimeout(function () {
      var el = $(sel)
      if (el && !modal.hidden) el.focus()
    }, 60)
  }
  function abrir(vista) {
    T.abrirModal(modal)
    if (!NUBE.activa) return verCerradas(vista)
    if (enlace) return verElegirClave()
    if (NUBE.usuario) return verCuenta()
    if (sesion) return esperar(sesion, vista)
    verEntrar(vista === "crear" ? "crear" : "entrar")
  }
  function cerrar() {
    T.cerrarModal(modal)
    alEntrar = null
    olvidarEnlace()
  }
  function entro(r) {
    ponerUsuario(r.usuario)
    pedidos = null
    olvidarEnlace()
    var seguir = alEntrar
    alEntrar = null
    if (seguir) seguir()
    else verCuenta()
  }

  /* -------------------------------------------------------------- eventos */

  caja.addEventListener("submit", function (e) {
    e.preventDefault()
    var f = e.target, v = valores(f), que = f.dataset.form
    if (que === "entrar" || que === "crear") {
      var falta = que === "crear"
        ? [["nombre", v.nombre.length < 2 && "Escribe tu nombre."], ["celular", v.celular.replace(/\D/g, "").length < 7 && "Escribe un celular de al menos 7 números."], ["correo", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo) && "Revisa el correo: debe verse como nombre@ejemplo.com."], ["clave", f.elements.clave.value.length < 8 && "La clave debe tener al menos 8 caracteres."], ["acepta", !v.acepta && "Para crear la cuenta necesitamos que autorices el uso de tus datos."]]
        : [["correo", !v.correo && "Escribe tu correo."], ["clave", !f.elements.clave.value && "Escribe tu clave."]]
      var primero = null
      falta.forEach(function (x) {
        var el = ponerError(f, x[0], x[1] || "")
        if (x[1] && !primero) primero = el
      })
      if (primero) return primero.focus()
      v.clave = f.elements.clave.value
      return enviar(f, "POST", "cuenta/" + que, v, entro)
    }
    if (que === "enlace") return enviar(f, "POST", "cuenta/enlace", { enlace: enlace, clave: f.elements.clave.value }, entro)
    if (que === "datos")
      return enviar(f, "PATCH", "cuenta", v, function (r, msg) {
        ponerUsuario(r.usuario)
        msg.dataset.s = "ok"
        msg.textContent = "Guardado."
      })
    if (que === "clave")
      return enviar(f, "POST", "cuenta/clave", { actual: f.elements.actual.value, clave: f.elements.clave.value }, function (r, msg) {
        f.reset()
        msg.dataset.s = "ok"
        msg.textContent = "Clave cambiada. Cerramos tu sesión en los demás equipos."
      })
    if (que === "borrar")
      return enviar(f, "POST", "cuenta/borrar", { actual: f.elements.actual.value }, function () {
        ponerUsuario(null)
        cerrar()
        T.aviso("Borramos tu cuenta y tus datos.")
      })
  })
  caja.addEventListener("input", function (e) {
    var f = e.target.closest("form")
    if (f && e.target.getAttribute("aria-invalid") === "true") ponerError(f, e.target.name, "")
  })
  caja.addEventListener("click", function (e) {
    var b = e.target.closest("button")
    if (!b) return
    if (b.hasAttribute("data-cerrar-cuenta")) return cerrar()
    if (b.hasAttribute("data-reintentar")) {
      history.replaceState(null, "", location.pathname + location.search + "#cuenta") // al volver se abre otra vez
      return location.reload()
    }
    if (b.dataset.vistaCuenta) return b.dataset.vistaCuenta === "olvide" ? verOlvide() : verEntrar(b.dataset.vistaCuenta)
    if (b.hasAttribute("data-ver-clave")) {
      var i = b.previousElementSibling, ver = i.type === "password"
      i.type = ver ? "text" : "password"
      b.textContent = ver ? "Ocultar" : "Ver"
      b.setAttribute("aria-label", ver ? "Ocultar la clave" : "Mostrar la clave")
      return i.focus()
    }
    if (b.hasAttribute("data-pedir-clave")) return T.abrirWhatsApp("¡Hola! Olvidé la clave de mi cuenta en " + T.nombre + ". ¿Me mandan un enlace para elegir una nueva?")
    if (b.hasAttribute("data-salir")) {
      b.disabled = true
      return NUBE.pedir("POST", "cuenta/salir").then(
        function () {
          ponerUsuario(null)
          cerrar()
          T.aviso("Cerraste tu sesión.")
        },
        function (er) {
          b.disabled = false
          T.aviso(er.message)
        },
      )
    }
    if (b.dataset.repetir) {
      var p = pedidos.filter(function (x) { return x.id === b.dataset.repetir })[0], van = T.agregarLineas(p.lineas)
      if (!van) return T.aviso("Ya no quedan copias de esas cartas.")
      T.abrirCarrito()
      return T.aviso(van === p.copias ? "Agregamos las mismas cartas a tu pedido." : "Agregamos " + T.cartasTxt(van) + " de " + p.copias + ": de las demás ya no quedan copias.")
    }
    if (b.dataset.cancelar) {
      if (!b.dataset.seguro) {
        b.dataset.seguro = "1"
        b.textContent = "¿Seguro? Toca otra vez para cancelar"
        return
      }
      b.disabled = true
      return NUBE.pedir("POST", "cuenta/pedidos/" + b.dataset.cancelar + "/cancelar").then(
        function (r) {
          T.devolverCopias(pedidos.filter(function (x) { return x.id === b.dataset.cancelar })[0].lineas)
          pedidos = r.pedidos
          pintarPedidos()
          T.aviso("Cancelamos el pedido.")
        },
        function (er) {
          if (sesionCerrada(er)) return
          T.aviso(er.message)
          verCuenta()
        },
      )
    }
  })
  modal.addEventListener("click", function (e) {
    // un clic afuera no borra lo que se estaba escribiendo
    if (e.target === modal && !caja.querySelector("form[data-form=crear]")) cerrar()
  })
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) cerrar()
  })
  document.addEventListener("click", function (e) {
    // abierta con doble clic, el panel tampoco funciona: se explica cómo entrar en vez de mostrar la carpeta
    var b = e.target.closest(NUBE.falta === "servidor" ? "[data-cuenta-abrir], [data-equipo]" : "[data-cuenta-abrir]")
    if (!b) return
    if (b.hasAttribute("data-equipo")) e.preventDefault()
    window.AC_INICIO.cerrarMenu()
    if (!T) {
      pendiente = b.dataset.cuentaAbrir || "entrar"
      return window.AC_INICIO.esperar(b)
    }
    // desde el pedido se vuelve al pedido, ya con los datos de la cuenta
    var desde = T.checkoutAbierto()
    alEntrar = desde ? function () { T.abrirCheckout() } : null
    abrir(b.dataset.cuentaAbrir)
  })

  /* -------------------------------------------------------------- arranque */

  function iniciar() {
    if (!window.AC_TIENDA) return
    if (!T) {
      T = window.AC_TIENDA
      enlace = (/^#enlace=([\w-]{20,100})$/.exec(location.hash) || [])[1] || ""
      if (enlace || location.hash === "#cuenta") pendiente = pendiente || "entrar"
    }
    if (!NUBE.activa) return abrirPendiente()
    if (abiertas) return
    abiertas = true
    document.querySelectorAll("[data-con-cuenta]").forEach(function (el) { el.hidden = false })
    if (haySesion()) sesion = NUBE.pedir("GET", "cuenta").then(function (r) { ponerUsuario(r.usuario) }, function () {}).then(function () { sesion = null })
    abrirPendiente()
  }
  function abrirPendiente() {
    var vista = pendiente
    pendiente = null
    if (vista && modal.hidden) abrir(vista)
  }
  window.addEventListener("ac-tienda", iniciar) // la tienda ya abrió (app.js)
  window.addEventListener("ac-novedades", iniciar) // el servidor contestó tarde

  window.AC_CUENTA = {
    privacidad: PRIVACIDAD,
    // después de un pedido: lo que escribió queda en su cuenta para la próxima
    guardarDatos: function (cliente, entrega) {
      NUBE.pedir("PATCH", "cuenta", { nombre: cliente.nombre, celular: cliente.celular, metodo: entrega.metodo, direccion: entrega.direccion || NUBE.usuario.entrega.direccion, ciudad: entrega.ciudad || NUBE.usuario.entrega.ciudad }).then(
        function (r) { ponerUsuario(r.usuario) },
        function () {},
      )
    },
    // desde el recibo: muestra los pedidos o, si compró sin cuenta, la crea y le pasa ese pedido
    seguir: function (ped) {
      if (!ped.conCuenta && !NUBE.usuario)
        alEntrar = function () {
          NUBE.pedir("POST", "cuenta/pedidos/reclamar", { id: ped.id }).then(function () { ped.conCuenta = true }, function () {}).then(verCuenta)
        }
      abrir("crear")
    },
  }
})()
