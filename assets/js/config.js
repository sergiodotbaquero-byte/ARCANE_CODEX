/* Arcane Codex — ajustes de la tienda.
   Cambia aquí la moneda, cómo se calculan los precios y los datos de contacto.
   No hace falta volver a generar el inventario después de editar este archivo. */
window.AC_CONFIG = {
  tienda: "Arcane Codex",

  /* --- Precios ---------------------------------------------------------
     El precio de mercado de cada carta viene de Scryfall en dólares (USD),
     según su acabado (normal, foil o foil grabado). Aquí se convierte. */
  moneda: "COP",        // código ISO de la moneda que verá el cliente ("USD" para no convertir)
  locale: "es-CO",      // formato de números (es-CO → $ 12.500)
  tasaUSD: 4000,        // cuántas unidades de tu moneda equivalen a 1 USD (ajústalo a la tasa del día)
  margen: 1,            // multiplicador sobre el precio de mercado (1.1 = +10 %)
  recargoFoil: 1,       // multiplicador extra solo para foils (1 = sin recargo)
  redondeo: 500,        // redondea hacia arriba a múltiplos de este valor (0 = sin redondeo)
  // precio mínimo por rareza, en tu moneda (c = común, u = infrecuente, r = rara, m = mítica, s = especial)
  minimos: { c: 1000, u: 1500, r: 3000, m: 5000, s: 3000 },

  /* --- Pedidos ---------------------------------------------------------
     Si pones un número de WhatsApp, el botón del carrito abre WhatsApp con el
     pedido escrito. Si lo dejas vacío, el pedido se copia para pegarlo donde quieras. */
  whatsapp: "",         // con indicativo y sin "+" ni espacios, por ejemplo "573001234567"
  instagram: "",        // usuario sin @ (opcional, aparece en el pie de página)
  correo: "",           // opcional, aparece en el pie de página

  /* --- Catálogo -------------------------------------------------------- */
  porPagina: 48,        // cartas que se cargan cada vez en el catálogo
  destacadas: 8,        // cuántas cartas mostrar en "Destacadas" (las de mayor precio)
}
