/* Codex Hobby Center — service worker de la app (PWA).
   Guarda una copia de la página para que abra sin conexión y se pueda instalar.
   Siempre pide primero a la red: con internet se ven el inventario, los precios y el código
   más recientes; la copia guardada solo se usa cuando no hay conexión.
   Las imágenes de Scryfall y las fuentes de Google no pasan por aquí: las guarda el navegador.
   Del servidor (/api/) solo se guarda el catálogo, que es público; nada de cuentas, pedidos ni panel. */

var VERSION = "dev" // npm run build escribe aquí una huella del contenido publicado
var ARCHIVOS = null // npm run build escribe aquí la lista de archivos publicados
// Nombre de las copias guardadas. No cambió con la marca: es lo que permite encontrar y borrar las
// que dejó la versión anterior en el navegador de cada visitante.
var PREFIJO = "arcane-codex-"
var CACHE = PREFIJO + VERSION

// Sin build (npm run dev): lo indispensable para abrir sin conexión
var BASICOS = [
  "./",
  "manifest.webmanifest",
  "assets/css/estilos.css",
  "assets/js/config.js",
  "assets/js/magia.js",
  "assets/js/inicio.js",
  "assets/js/pedir.js",
  "assets/js/conexion.js",
  "assets/js/cuenta.js",
  "assets/js/mtg-es.js",
  "assets/js/precio.js",
  "assets/js/busqueda.js",
  "assets/js/compra.js",
  "data/inventario.js",
  "data/precios.js",
  "data/textos.js",
  "assets/js/app.js",
  "assets/js/pwa.js",
  "assets/icons/sello.svg",
]

self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return Promise.all(
          (ARCHIVOS || BASICOS).map(function (url) {
            // no-cache: pregunta al servidor; si el archivo no cambió, no se descarga de nuevo
            return cache.add(new Request(url, { cache: "no-cache" })).catch(function () {})
          }),
        )
      })
      .then(function () {
        return self.skipWaiting()
      }),
  )
})

self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches
      .keys()
      .then(function (claves) {
        return Promise.all(
          claves.map(function (clave) {
            if (clave.indexOf(PREFIJO) === 0 && clave !== CACHE) return caches.delete(clave)
          }),
        )
      })
      .then(function () {
        // la página se pide a la red mientras este archivo despierta, en vez de esperarlo
        var previa = self.registration.navigationPreload
        return previa && previa.enable().catch(function () {})
      })
      .then(function () {
        return self.clients.claim()
      }),
  )
})

// Los archivos de esta versión que la instalación alcanzó a guardar: no se vuelven a escribir en cada visita
// (son varios megas). Sin build no hay lista fija, así que se guarda siempre lo último.
var fijos = null
function yaGuardados() {
  if (!fijos)
    fijos = !ARCHIVOS
      ? Promise.resolve(new Set())
      : caches
          .open(CACHE)
          .then(function (cache) {
            return cache.keys()
          })
          .then(function (pedidos) {
            var lista = new Set(
              ARCHIVOS.map(function (a) {
                return new URL(a, self.registration.scope).href
              }),
            )
            return new Set(
              pedidos
                .map(function (p) {
                  return p.url
                })
                .filter(function (u) {
                  return lista.has(u)
                }),
            )
          })
          .catch(function () {
            return new Set()
          })
  return fijos
}

self.addEventListener("fetch", function (evento) {
  var pedido = evento.request, url = new URL(pedido.url)
  if (pedido.method !== "GET" || url.origin !== self.location.origin) return
  if (/^\/(?:api|staff|data\/huellas)(?:\/|$)/.test(url.pathname) && url.pathname !== "/api/catalogo") return
  // la página es la misma con ?carta=… o ?q=…: se guarda una sola vez
  var clave = pedido.mode === "navigate" ? pedido.url.replace(/[?#].*$/, "") : pedido.url
  evento.respondWith(
    Promise.all([
      Promise.resolve(evento.preloadResponse).then(function (previa) {
        return previa || fetch(pedido)
      }),
      yaGuardados(),
    ])
      .then(function (r) {
        var respuesta = r[0]
        if (respuesta.ok && respuesta.status === 200 && respuesta.type === "basic" && !respuesta.redirected && !r[1].has(clave)) {
          var copia = respuesta.clone()
          evento.waitUntil(
            caches
              .open(CACHE)
              .then(function (cache) {
                return cache.put(clave, copia)
              })
              .catch(function () {}),
          )
        }
        return respuesta
      })
      .catch(function () {
        return caches.match(pedido, { ignoreSearch: true }).then(function (guardada) {
          if (guardada) return guardada
          if (pedido.mode !== "navigate") return Response.error()
          return caches.match("./").then(function (inicio) {
            return (
              inicio ||
              new Response(
                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
                  '<title>Sin conexión · Codex Hobby Center</title><p style="font:16px system-ui;padding:24px">' +
                  "Sin conexión. Abre Codex Hobby Center cuando vuelvas a tener internet.</p>",
                { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
              )
            )
          })
        })
      }),
  )
})
