# Arcane Codex · tienda de cartas sueltas de Magic

Página estática (HTML, CSS y JavaScript sin dependencias) para vender las cartas del inventario.
El diseño parte de la plantilla de pósteres con burbujas; los datos de cada carta vienen de Scryfall.

- **Buscador en español** que tolera tildes, mayúsculas y errores de ortografía (`eskeleto`, `berdiguardian`, `contra hechiso`).
- **Filtros de Scryfall**: color, identidad, tipo, valor de maná, rareza, edición, formato, fuerza/resistencia, habilidades, acabado, idioma, precio, artista, año, borde, marco y más, en un panel o escritos en la barra de búsqueda.
- **Pedido sin cuentas**: el cliente arma el carrito y lo envía por WhatsApp (o lo copia para pegarlo en cualquier chat).

## Abrir la página

Doble clic en `index.html`: funciona sin servidor. Hace falta internet para las fuentes y las imágenes de Scryfall.

Si prefieres un servidor local (por ejemplo, para probar en el teléfono dentro de la misma red):

```powershell
python -m http.server 8765
```

y abre <http://localhost:8765>.

## Actualizar el inventario

1. Deja los CSV del inventario en la carpeta del proyecto (o en una subcarpeta `inventario/`). Sirven las exportaciones de **ManaBox** y las listas tipo **list_export**. Se leen todos los `.csv`.
2. Ejecuta, desde la carpeta del proyecto:

   ```powershell
   python scripts/construir_inventario.py
   ```

3. Recarga la página.

El script consulta la API de Scryfall y escribe `data/inventario.js`, que es lo único que carga la página. La primera vez tarda unos minutos porque Scryfall limita la velocidad de las consultas. Las siguientes veces reutiliza la caché de `data/cache/` y termina en segundos.

- Los precios de mercado se vuelven a pedir pasadas 20 horas. Para forzarlo: `python scripts/construir_inventario.py --refrescar`.
- CSV en otra carpeta: `python scripts/construir_inventario.py --csv "ruta/a/la/carpeta"`.
- De cada fila se usan el ID de Scryfall, la edición y el número, el acabado (normal, foil o grabado), el estado, el idioma, la cantidad y la fecha en que se agregó. Las filas repetidas se suman.
- **Los precios de compra de los CSV nunca se leen ni se publican.** Si Scryfall no tiene precio de mercado para una carta, se aplica el mínimo por rareza de `config.js`.
- Si la carta física está en español (u otro idioma), la página muestra esa impresión. Los nombres y textos en español salen de las impresiones en español de Scryfall; hoy cubren el 97 % del inventario.

## Ajustes: `assets/js/config.js`

No hace falta regenerar el inventario después de editar este archivo.

| Ajuste | Para qué sirve |
|---|---|
| `moneda`, `locale` | Moneda y formato de los precios (`"COP"`, `"es-CO"`). Usa `"USD"` para no convertir. |
| `tasaUSD` | Cuántos pesos vale 1 USD. **Está en 4.000 de ejemplo: ponle la tasa del día.** |
| `margen` | Multiplicador sobre el precio de mercado (`1.1` = +10 %). |
| `recargoFoil` | Multiplicador extra solo para foils (`1` = sin recargo). |
| `redondeo` | Redondea hacia arriba a múltiplos de este valor (500 → $ 12.500). |
| `minimos` | Precio mínimo por rareza (común, infrecuente, rara, mítica, especial). |
| `whatsapp` | Número con indicativo y sin `+` (por ejemplo `"573001234567"`). Vacío = el pedido se copia para pegarlo donde quieras. |
| `instagram`, `correo` | Opcionales; aparecen en el pie de página. |
| `porPagina`, `destacadas` | Cartas por tanda en el catálogo y cuántas mostrar en «Destacadas» (las de mayor precio). |

## Cómo buscan los clientes

**Por nombre**, en español o en inglés. Se aceptan errores según el largo de la palabra: ninguno hasta 3 letras, 1 hasta 5, 2 hasta 9 y 3 en palabras más largas. Además se comparan por sonido (b/v, c/s/z, h muda, ll/y, g/j, qu/k), se aceptan palabras partidas o pegadas («spider woman», «contra hechizo») y, mientras se escribe, el autocompletado sugiere la carta. Si nada coincide, aparece «¿Quisiste decir…?» y un botón para pedir que la consigan.

**Por lo que hace la carta**: `contrahechizo`, `tutor`, `rampa`, `removal`, `limpiamesa`, `robo`, `reanimar`, `burn`, `mill`. La lista está en `M.conceptos`, dentro de `assets/js/mtg-es.js`, y se le pueden agregar más.

**Con filtros escritos**, como en Scryfall, con claves en español o en inglés:

| Ejemplo | Qué busca |
|---|---|
| `t:criatura c:verde mv<=3` | Criaturas verdes de valor de maná 3 o menos |
| `id:golgari f:commander` | Cartas que caben en un mazo Golgari de Commander |
| `o:"roba una carta"` | Texto de reglas (en español o en inglés) |
| `k:vuela fue>=4` | Con la habilidad vuela y fuerza 4 o más |
| `fuerza>resistencia` | Compara dos características |
| `r>=rara año>=2020` | Raras y míticas impresas desde 2020 |
| `es:foil precio<10000` | Foils por menos de $ 10.000 |
| `-t:tierra c:m` | Multicolores que no sean tierras (`-` excluye) |
| `t:dragon or t:angel` | Una cosa u otra |
| `e:fdn`, `set:hobbit` | Edición por código o por nombre |
| `lang:es`, `stock>=2`, `prohibida:commander`, `produce:g`, `m:{G}{G}`, `a:"john avon"` | Idioma, copias, prohibidas, maná que produce, coste, artista |

El botón **Sintaxis** del catálogo muestra la lista completa, con ejemplos que se prueban con un toque.

## Publicarla en internet

Sirve cualquier hosting de páginas estáticas (GitHub Pages, Netlify, Cloudflare Pages…). Sube solo:

- `index.html`
- la carpeta `assets/`
- `data/inventario.js`

**No subas los CSV ni `data/cache/`.** Después de actualizar el inventario, vuelve a subir `data/inventario.js`; algunos visitantes pueden ver la versión anterior durante unos minutos por la caché del navegador.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Estructura de la página |
| `assets/css/estilos.css` | Diseño, tema claro y oscuro, y adaptación a teléfono |
| `assets/js/config.js` | Ajustes de la tienda |
| `assets/js/mtg-es.js` | Vocabulario de Magic en español: tipos, habilidades, colores, formatos y búsqueda por efecto |
| `assets/js/busqueda.js` | Motor de búsqueda (tolerancia a errores, sintaxis, filtros) |
| `assets/js/burbujas.js` | Burbujas, cintas y logo |
| `assets/js/app.js` | Catálogo, ficha de carta, carrito, destacadas y ediciones |
| `data/inventario.js` | Inventario generado (no editar a mano) |
| `scripts/construir_inventario.py` | Genera el inventario a partir de los CSV y Scryfall |

Magic: The Gathering, sus símbolos de maná y los nombres de las cartas son propiedad de Wizards of the Coast. Las imágenes, los textos y los precios de referencia provienen de [Scryfall](https://scryfall.com). Arcane Codex no está afiliado a ninguno de los dos.
