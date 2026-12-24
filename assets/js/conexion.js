/* Codex Hobby Center — la conexión con el servidor (/api): existencias al momento, cuentas y pedidos.

   La tienda funciona completa sin él. Si no hay base de datos conectada, si la página se abre con doble
   clic o si no hay internet, se usa el inventario publicado (data/inventario.js) y los pedidos salen por
   mensaje, como siempre. Este archivo se carga de primero para preguntar mientras baja lo demás. */
(function () {
  "use strict"

  var ESPERA = 3000 // si el servidor tarda más, la tienda abre con el inventario publicado
  var EN_WEB = /^https?:$/.test(location.protocol), EN_CASA = /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  var pedir = window.AC_PEDIR, cambios = null, tarde = false

  var respuesta = EN_WEB
    ? pedir("GET", "catalogo").then(
        function (r) {
          cambios = r
          NUBE.activa = !!r.activa
          // en el equipo de la tienda la base siempre existe (datos/tienda.db): solo puede faltar la cuenta
          NUBE.falta = r.activa ? "" : r.falta || (EN_CASA ? "cuenta" : "base")
          // llegó tarde: la tienda ya abrió con lo publicado y decide si ofrece actualizar
          if (tarde) window.dispatchEvent(new CustomEvent("ac-novedades"))
        },
        // donde solo están las páginas, sin el servidor, contesta «no existe»: ahí no hay cuentas que abrir
        function (e) { NUBE.falta = e.estado === 404 || e.estado === 405 ? "base" : "conexion" },
      )
    : Promise.resolve()
  var lista = Promise.race([respuesta, new Promise(function (listo) { setTimeout(listo, ESPERA) })]).then(function () { tarde = !cambios })

  // Pone en D (data/inventario.js) lo que cambió en la tienda desde que se publicó: copias, precios
  // puestos a mano y cartas nuevas. Lo agotado sale del catálogo. Devuelve si quedó al día.
  function aplicar(D) {
    if (!cambios || !cambios.activa || cambios.base !== D.generado) return false
    var donde = {}
    D.cartas.forEach(function (c, i) { donde[c.id] = i })
    cambios.cartas.forEach(function (c) {
      if (donde[c.id] !== undefined) return
      donde[c.id] = D.cartas.length
      D.cartas.push(c)
    })
    D.sets = D.sets || {}
    Object.keys(cambios.sets).forEach(function (s) { if (!D.sets[s]) D.sets[s] = cambios.sets[s] })
    D.productos.forEach(function (p) {
      var k = D.cartas[p.c].id + "|" + p.f + "|" + p.cd + "|" + p.lg
      if (cambios.q[k] !== undefined) p.q = cambios.q[k]
      if (cambios.p[k] !== undefined) p.pf = cambios.p[k]
    })
    cambios.productos.forEach(function (x) {
      var p = { c: donde[x.i], f: x.f, q: x.q, cd: x.cd, lg: x.lg, u: x.u }
      if (x.ad) p.ad = x.ad
      if (x.pf) p.pf = x.pf
      if (p.c !== undefined) D.productos.push(p)
    })
    D.productos = D.productos.filter(function (p) { return p.q > 0 })
    return true
  }

  var NUBE = (window.AC_NUBE = {
    activa: false, // hay servidor con base de datos: se puede entrar a una cuenta y los pedidos quedan registrados
    // por qué no está activa: "respuesta" (todavía no contesta), "cuenta" (falta crear la de administración),
    // "base" (falta conectar la base de datos), "conexion" (no contestó) o "servidor" (se abrió con doble clic)
    falta: EN_WEB ? "respuesta" : "servidor",
    enCasa: EN_CASA, // abierta en el mismo equipo donde corre npm run dev
    lista: lista,
    respuesta: respuesta, // a diferencia de lista, espera a que el servidor conteste, tarde lo que tarde
    aplicar: aplicar,
    hayCambios: function (D) {
      return !!cambios && !!cambios.activa && cambios.base === D.generado && (Object.keys(cambios.q).length > 0 || Object.keys(cambios.p).length > 0 || cambios.productos.length > 0)
    },
    pedir: pedir,
  })
})()
