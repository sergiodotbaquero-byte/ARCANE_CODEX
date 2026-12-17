/* Codex Hobby Center — cómo le hablan la tienda y el panel al servidor (/api).

   AC_PEDIR(metodo, ruta, cuerpo) devuelve una promesa con la respuesta. Si algo sale mal, el error trae
   estado (0 = sin conexión), codigo, message (para mostrarlo tal cual) y datos. */
window.AC_PEDIR = function (metodo, ruta, cuerpo) {
  "use strict"
  var o = { method: metodo, headers: { Accept: "application/json" }, credentials: "same-origin" }
  if (metodo !== "GET") {
    o.headers["Content-Type"] = "application/json"
    o.body = JSON.stringify(cuerpo || {})
  }
  function fallo(estado, j, mensaje) {
    var e = new Error((j && j.mensaje) || mensaje)
    e.estado = estado
    e.codigo = (j && j.error) || (estado ? "servidor" : "sin-conexion")
    e.datos = j || {}
    return e
  }
  return fetch("/api/" + ruta, o).then(
    function (r) {
      return r.text().then(function (t) {
        var j = null
        try { j = JSON.parse(t) } catch (e) {}
        if (r.ok && j) return j
        throw fallo(r.status, j, "La tienda no respondió como esperábamos. Intenta de nuevo en un momento.")
      })
    },
    function () { throw fallo(0, null, "No hay conexión con la tienda. Revisa tu internet e intenta de nuevo.") },
  )
}
