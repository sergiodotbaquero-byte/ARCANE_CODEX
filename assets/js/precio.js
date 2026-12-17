/* Codex Hobby Center — cómo se calcula el precio de una carta.
   Lo usan la tienda, el panel de staff y el servidor, para que los tres digan siempre lo mismo.
   Los ajustes (margen, mínimos, redondeo…) están en config.js. */
(function (g) {
  "use strict"

  // La tasa para pasar de dólares a la moneda de la tienda: la TRM del día (data/precios.js), un
  // número fijo de config.js o, si no hay ninguna, la de respaldo.
  function tasa(CFG, PR) {
    if ((CFG.moneda || "USD") === "USD") return { valor: 1 }
    var fija = Number(CFG.tasaUSD)
    if (CFG.tasaUSD !== "trm" && fija > 0) return { valor: fija }
    if (PR && PR.tasa && PR.tasa.valor > 0) return PR.tasa
    return { valor: Number(CFG.tasaRespaldo) || 4000 }
  }

  // Pone en cada producto del inventario su precio de mercado más reciente (data/precios.js). Solo vale
  // si se calculó para este mismo inventario; si falta o es de otro, quedan los precios con los que se
  // generó. Devuelve de cuándo son.
  function unir(D, PR) {
    var alDia = !!(PR && PR.inventario === D.generado && PR.u && PR.u.length === D.productos.length)
    if (alDia) D.productos.forEach(function (p, i) { if (PR.u[i] != null) p.u = PR.u[i] })
    return alDia ? PR.fecha : D.generado
  }

  // x: { u: precio de mercado en dólares (o null), f: acabado (n, f, e), cd: estado, r: rareza,
  //      pf: precio puesto a mano por el staff, que manda sobre todo lo demás }
  function calcular(CFG, valorTasa, x) {
    if (x.pf > 0) return x.pf
    var min = (CFG.minimos && CFG.minimos[x.r]) || 0, v = 0
    if (x.u != null) {
      v = x.u * valorTasa * (CFG.margen || 1)
      if (x.f !== "n") v *= CFG.recargoFoil || 1
      var fe = Number((CFG.condiciones || {})[x.cd])
      if (fe > 0) v *= fe
    }
    v = Math.max(v, min)
    if (CFG.redondeo) v = Math.ceil(v / CFG.redondeo - 1e-9) * CFG.redondeo
    return v
  }

  g.AC_PRECIO = { tasa: tasa, unir: unir, calcular: calcular }
})(typeof window === "undefined" ? globalThis : window)
