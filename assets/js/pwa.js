/* Codex Hobby Center — instalación como app (PWA).
   Registra el service worker cuando la página llega por https o desde localhost. Al abrir
   index.html con doble clic (file://) no hace nada y la página funciona igual que siempre.
   Si el navegador permite instalarla, muestra los botones «Instalar app» (data-instalar). */
;(function () {
  "use strict"

  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || local)) return

  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {})
  })

  var oferta = null
  var botones = Array.prototype.slice.call(document.querySelectorAll("[data-instalar]"))
  function mostrar(si) {
    botones.forEach(function (b) { b.hidden = !si })
  }

  // No se cancela el aviso propio del navegador: el botón es una forma más de instalarla
  window.addEventListener("beforeinstallprompt", function (e) {
    oferta = e
    mostrar(true)
  })
  window.addEventListener("appinstalled", function () {
    oferta = null
    mostrar(false)
  })
  botones.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!oferta) return mostrar(false)
      var o = oferta
      oferta = null
      mostrar(false)
      Promise.resolve()
        .then(function () { return o.prompt() })
        .catch(function () {})
    })
  })
})()
