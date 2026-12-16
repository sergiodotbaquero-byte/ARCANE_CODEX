/* Codex Hobby Center — ajustes de la tienda.
   Cambia aquí la moneda, cómo se calculan los precios y los datos de contacto.
   No hace falta volver a generar el inventario después de editar este archivo. */
window.AC_CONFIG = {
  tienda: "Codex Hobby Center",

  /* --- Precios ---------------------------------------------------------
     El precio de mercado de cada carta es el de TCGplayer que publica Scryfall,
     en dólares (USD), según su acabado (normal, foil o foil grabado). Lo renueva
     scripts/actualizar_precios.mjs en data/precios.js, junto con la TRM del día.
     Precio final = USD × tasa × margen × recargoFoil × estado, nunca menos del
     mínimo por rareza, redondeado hacia arriba. */
  moneda: "COP",        // código ISO de la moneda que verá el cliente ("USD" para no convertir)
  locale: "es-CO",      // formato de números (es-CO → $ 12.500)
  tasaUSD: "trm",       // "trm" = TRM oficial del día (Superfinanciera); o un número fijo, por ejemplo 4000
  tasaRespaldo: 3500,   // se usa con "trm" si no hay TRM disponible (por ejemplo, si falta data/precios.js)
  margen: 1,            // multiplicador sobre el precio de mercado (1.1 = +10 %)
  recargoFoil: 1,       // multiplicador extra solo para foils (1 = sin recargo)
  redondeo: 500,        // redondea hacia arriba a múltiplos de este valor (0 = sin redondeo)
  // precio mínimo por rareza, en tu moneda (c = común, u = infrecuente, r = rara, m = mítica, s = especial)
  minimos: { c: 1000, u: 1500, r: 3000, m: 5000, s: 3000 },
  // multiplicador por estado de la carta: el precio de mercado es el de una carta en buen estado (NM)
  condiciones: { NM: 1, LP: 0.9, MP: 0.75, HP: 0.6, DMG: 0.45 },

  /* --- Pedidos ---------------------------------------------------------
     Al finalizar el pedido, el cliente escribe sus datos y elige la entrega. Si pones
     un número de WhatsApp, se abre WhatsApp con el pedido escrito. Si lo dejas vacío,
     el pedido se copia para pegarlo donde quieras. */
  whatsapp: "",         // con indicativo y sin "+" ni espacios, por ejemplo "573001234567"
  entrega: {
    // envío a domicilio: costo fijo en tu moneda (null = se confirma por mensaje) y desde
    // qué subtotal es gratis (null = nunca); el carrito muestra cuánto falta para lograrlo
    envio: { costo: null, gratisDesde: null },
    // entrega en persona: el texto que ve el cliente ("" = no se ofrece)
    personal: "Acordamos el punto y la hora por mensaje.",
  },
  instagram: "",        // usuario sin @ (opcional, aparece en el pie de página)
  correo: "",           // opcional, aparece en el pie de página

  /* --- Catálogo -------------------------------------------------------- */
  porPagina: 48,        // cartas que se cargan cada vez en el catálogo
  destacadas: 8,        // cuántas cartas mostrar en "Destacadas" (las de mayor precio)
}
