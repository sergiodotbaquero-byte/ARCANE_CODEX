# Codex Hobby Center · tienda de cartas sueltas de Magic

Página estática (HTML, CSS y JavaScript sin dependencias) para vender las cartas del inventario.
El diseño sigue la identidad visual de la marca (ver «Identidad visual»); los datos de cada carta vienen de Scryfall.
Se maneja con Node.js (sin paquetes que instalar), se publica en Netlify y se instala como app.

- **Buscador en inglés y en español** que tolera tildes, mayúsculas y errores de ortografía (`eskeleto`, `berdiguardian`, `contra hechiso`). Las cartas salen en inglés, salvo que la búsqueda esté en español.
- **Filtros de Scryfall**: color, identidad, tipo, valor de maná, rareza, edición, formato, fuerza/resistencia, habilidades, acabado, idioma, precio, artista, año, borde, marco y más, en un menú desplegable o escritos en el buscador.
- **Cada carta tiene su propia página**: se mira en una vista rápida o se abre en otra pestaña, y el carrito es el mismo en todas.
- **Compra como en TOP DECK**: cada impresión es una sola carta en la vitrina (con sus versiones de acabado, estado e idioma), se agrega con la bolsa y vuela al carrito; la ficha se gira y se voltea, y el selector de cantidad avisa cuando no quedan más copias. Ver «Cómo compran los clientes».
- **Pedido sin cuentas**: el cliente escribe sus datos y elige la entrega, y el pedido sale escrito por WhatsApp (o se copia para pegarlo en cualquier chat), con un recibo y su número.
- **App instalable (PWA)**: se instala en el teléfono o el computador y abre sin conexión con la última copia.

## Abrir la página

Doble clic en `index.html`: funciona sin servidor. Hace falta internet para las fuentes y las imágenes de Scryfall.

Con [Node.js](https://nodejs.org) 18 o más reciente, desde la carpeta del proyecto:

```powershell
npm run dev
```

y abre <http://localhost:8765>. No hace falta `npm install`: no hay dependencias. Para probar en el teléfono dentro de la misma red, usa `npm run dev -- --red` y abre la dirección que aparece en la consola.

`python -m http.server 8765 --bind 127.0.0.1` también sirve en tu equipo, pero no lo abras a la red: entregaría los CSV. El servidor de Node solo entrega lo que se publica.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local con la carpeta del proyecto. Otro puerto: `npm run dev -- --puerto 9000` |
| `npm run build` | Arma `dist/`, la versión que se publica |
| `npm run preview` | Arma `dist/` y la sirve: es exactamente lo que publica Netlify |
| `npm start` | Sirve `dist/` en hostings que corren Node (usa la variable `PORT`) |
| `npm run inventario` | Regenera `data/inventario.js` desde los CSV (corre el script de Python) |
| `npm run precios` | Pone al día los precios de mercado y la TRM en `data/precios.js` (ver [Precios y TRM](#precios-y-trm)) |
| `npm run iconos` | Vuelve a dibujar los íconos de la app |

## Actualizar el inventario

1. Deja los CSV del inventario en la carpeta del proyecto (o en una subcarpeta `inventario/`). Sirven las exportaciones de **ManaBox** y las listas tipo **list_export**. Se leen todos los `.csv`.
2. Ejecuta, desde la carpeta del proyecto, `npm run inventario` o directamente:

   ```powershell
   python scripts/construir_inventario.py
   ```

3. Ejecuta `npm run precios` para que `data/precios.js` corresponda al inventario nuevo.
4. Recarga la página.

El script consulta la API de Scryfall y escribe `data/inventario.js`, que es lo único que carga la página. La primera vez tarda unos minutos porque Scryfall limita la velocidad de las consultas. Las siguientes veces reutiliza la caché de `data/cache/` y termina en segundos.

- Los precios de mercado se vuelven a pedir pasadas 20 horas. Para forzarlo: `python scripts/construir_inventario.py --refrescar`.
- CSV en otra carpeta: `python scripts/construir_inventario.py --csv "ruta/a/la/carpeta"`.
- De cada fila se usan el ID de Scryfall, la edición y el número, el acabado (normal, foil o grabado), el estado, el idioma, la cantidad y la fecha en que se agregó. Las filas repetidas se suman.
- **Los precios de compra de los CSV nunca se leen ni se publican.** Si Scryfall no tiene precio de mercado para una carta, se aplica el mínimo por rareza de `config.js`.
- Si la carta física está en español (u otro idioma), la página muestra esa impresión. Los nombres y textos en español salen de las impresiones en español de Scryfall; hoy cubren el 97 % del inventario.

## Precios y TRM

Cada precio sale del precio de mercado de TCGplayer que publica Scryfall (en dólares, por impresión y acabado) y de la TRM oficial del día, que certifica la Superintendencia Financiera y se publica en datos.gov.co:

> precio = USD × TRM × `margen` × `recargoFoil` (solo foils) × factor del estado, nunca menos del mínimo por rareza, redondeado hacia arriba.

`npm run precios` consulta las dos fuentes y escribe `data/precios.js` (61 consultas a Scryfall, menos de un minuto). Si ese archivo falta o es de otro inventario, la página usa los precios con los que se generó el inventario. Si una carta en otro idioma no tiene precio propio, se usa el de su impresión en inglés.

```powershell
npm run precios               # escribe data/precios.js si toca (reglas abajo)
npm run precios -- --forzar   # lo escribe ya
npm run precios -- --revisar  # solo muestra qué cambió, sin escribir
```

**Se actualiza solo con GitHub Actions** (`.github/workflows/precios.yml`). Corre todos los días a las 6:17 a. m. y sube `data/precios.js` a `main`, lo que publica una versión nueva en Netlify, cuando:

- pasaron 7 días desde la última publicación;
- una carta subió 25 % y al menos US$3, o una carta que no tenía precio ahora vale US$3 o más;
- el inventario cambió.

No publica a diario porque en el plan gratis de Netlify por créditos cada despliegue gasta 15 de los 300 créditos del mes. Las cifras se cambian en el workflow (`DIAS_ENTRE_PUBLICACIONES`, `ALERTA_PORCENTAJE`, `ALERTA_USD`); con `DIAS_ENTRE_PUBLICACIONES: "1"` publica todos los días.

- **Publicar ya**: en GitHub, pestaña **Actions → Precios → Run workflow**.
- **Apagarlo**: **Actions → Precios → ··· → Disable workflow**. Se vuelve a encender con **Enable workflow**.
- GitHub apaga los workflows programados de un repositorio público después de 60 días sin actividad; se encienden igual.
- Cada ejecución deja un resumen con la TRM, cuántos precios cambiaron y las subidas fuertes.

## Ajustes: `assets/js/config.js`

No hace falta regenerar el inventario después de editar este archivo.

| Ajuste | Para qué sirve |
|---|---|
| `moneda`, `locale` | Moneda y formato de los precios (`"COP"`, `"es-CO"`). Usa `"USD"` para no convertir. |
| `tasaUSD` | `"trm"` usa la TRM oficial del día (viene en `data/precios.js`). Un número, por ejemplo `4000`, fija la tasa a mano. |
| `tasaRespaldo` | Tasa que se usa con `"trm"` si no hay TRM disponible. |
| `margen` | Multiplicador sobre el precio de mercado (`1.1` = +10 %). |
| `recargoFoil` | Multiplicador extra solo para foils (`1` = sin recargo). |
| `redondeo` | Redondea hacia arriba a múltiplos de este valor (500 → $ 12.500). |
| `minimos` | Precio mínimo por rareza (común, infrecuente, rara, mítica, especial). |
| `condiciones` | Multiplicador por estado (`NM` 1, `LP` 0,9, `MP` 0,75, `HP` 0,6, `DMG` 0,45). Scryfall da un solo precio, el de una carta en buen estado. |
| `whatsapp` | Número con indicativo y sin `+` (por ejemplo `"573001234567"`). Vacío = el pedido se copia para pegarlo donde quieras. |
| `entrega.envio` | `costo`: lo que cuesta el envío a domicilio (`null` = se confirma por mensaje). `gratisDesde`: subtotal desde el que es gratis (`null` = nunca); el carrito dice cuánto falta. |
| `entrega.personal` | Texto de la entrega en persona (`""` = no se ofrece). |
| `instagram`, `correo` | Opcionales; aparecen en el pie de página. |
| `porPagina`, `destacadas` | Cartas por tanda en el catálogo y cuántas mostrar en «Destacadas» (las de mayor precio). |

## Cómo compran los clientes

La experiencia de compra viene de la tienda TOP DECK (que a su vez partió de componentes de [21st.dev](https://21st.dev)), reescrita sin dependencias en `assets/js/compra.js`:

1. **Vitrina**: una carta por impresión, centradas en la página. Muestra precio «desde» si sus versiones cuestan distinto, los estados e idiomas que hay, el ilustrador y cuántas copias quedan. Con mouse se inclina hacia el puntero con un reflejo de vela; las más buscadas (EDHREC y precio) tienen un aura detrás.
2. **Bolsa**: agrega la versión más barata que quede libre. Una carta boca abajo, con el dorso de la casa, vuela en arco hasta el botón del carrito.
3. **Vista rápida u otra pestaña**: un clic en la carta abre su ficha ahí mismo. Con la rueda del ratón, `Ctrl` + clic o el botón de la flecha se abre en otra pestaña, en su propia página (`?carta=fdn-192`: edición y número), que también se puede compartir o guardar en favoritos. Lo que se agrega en una pestaña aparece en las demás.
4. **Ficha**: la carta se arrastra para girarla y un toque la voltea (las de dos caras muestran su reverso; las demás, el dorso de la casa). Debajo se elige el acabado y, si hay varias, la versión de estado e idioma. La cantidad no pasa de las copias libres: en el límite el selector tiembla y dice por qué. Al agregar, la carta vuela al carrito y la vista rápida se cierra; la página propia sigue abierta.
5. **Carrito**: cada línea tiene su selector (en cero se quita, con «Deshacer») y papelera. El total rueda hasta el valor nuevo.
6. **Finalizar pedido**: nombre, celular y correo opcional; envío a domicilio (dirección y ciudad) o entrega en persona; notas. Si el cliente lo pide, sus datos quedan guardados solo en su navegador. El pedido sale por WhatsApp, o se copia si `whatsapp` está vacío.
7. **Recibo**: número del pedido, los pasos que siguen y un tiquete con lo que pidió. «Ver tu último pedido» lo vuelve a abrir desde el carrito vacío.

No hay pasarela de pago: el pago y la entrega se acuerdan por mensaje.

## Cómo buscan los clientes

**Por nombre**, en inglés o en español. Casi todas las cartas del inventario son en inglés, así que así se muestran: nombre, tipo y texto. Si la búsqueda está en español («relámpago», «esqueleto», «contrahechizo»), la página lo reconoce y muestra las cartas en español, con el nombre en inglés debajo y primero las copias impresas en español. Cuando una palabra existe en los dos idiomas («dragon», «angel») gana el inglés. El botón **EN / ES** de los resultados cambia los nombres de esa búsqueda, y la ficha tiene el suyo. En el carrito y en el pedido los nombres van siempre en inglés.

Se aceptan errores según el largo de la palabra: ninguno hasta 3 letras, 1 hasta 5, 2 hasta 9 y 3 en palabras más largas. Además se comparan por sonido (b/v, c/s/z, h muda, ll/y, g/j, qu/k), se aceptan palabras partidas o pegadas («spider woman», «contra hechizo») y, mientras se escribe, el autocompletado sugiere la carta. Si nada coincide, aparece «¿Quisiste decir…?» y un botón para pedir que la consigan.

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

La página no explica estos filtros, para no llenar el buscador de texto: son un atajo para quien ya usa Scryfall. Casi todos están también en el menú **Filtros**.

## Publicarla en internet

**Netlify**: conecta el repositorio de GitHub. `netlify.toml` le indica que corra `npm run build` y publique la carpeta `dist/`, así que no hay nada que configurar en la interfaz. Cada `git push` a `main` publica una versión nueva.

`npm run build` copia la página tal cual: `index.html`, `manifest.webmanifest`, `sw.js`, `assets/` y los `.js` de `data/`. Nunca copia los CSV, `data/cache/` ni los scripts. Si la página enlaza un archivo que no existe, el build falla en vez de publicar una página rota.

En otros hostings estáticos (Cloudflare Pages, Vercel, GitHub Pages…) usa el mismo comando y la carpeta `dist/`. En un hosting de Node: `npm run build` y después `npm start`.

**Nunca subas los CSV ni `data/cache/`**; el `.gitignore` ya los deja fuera del repositorio. Después de actualizar el inventario, sube `data/inventario.js` y `data/precios.js`.

## App instalable (PWA)

Publicada (https) o con `npm run dev`, la página se puede instalar:

- **Android y computador (Chrome, Edge)**: el navegador ofrece instalarla y aparece el botón **Instalar app** en el menú y en el pie de página.
- **iPhone (Safari)**: Compartir → **Agregar a inicio**.

El service worker (`sw.js`) guarda una copia de la página y del inventario. Con internet siempre pide la versión más reciente, así que los cambios se ven en la siguiente visita. Sin conexión abre la última copia: el buscador y el carrito funcionan, y las imágenes de las cartas solo aparecen si el navegador ya las tenía guardadas. Al abrir `index.html` con doble clic nada de esto se activa.

Los íconos de la app llevan el sello de la marca. Para volver a dibujarlos (por ejemplo, si cambia la paleta) edita `PALETA` en `scripts/iconos.mjs` y corre `npm run iconos`.

## Identidad visual

La página sigue el manual de marca de la carpeta `SHAPE_IDENTITY/` (esa carpeta no se publica):

- **Nombre**: `CODEX` manda y `HOBBY CENTER` va debajo de un filete, tres veces más pequeño (clase `.ac-rotulo`). La sigla es `CHC`; como nombre de la app instalada se usa solo `Codex`. El que sale en los pedidos, el recibo y el título de la pestaña es `tienda`, en `assets/js/config.js`.
- **Sello**: un códice abierto de tapas biseladas bajo una estrella de cuatro puntas, dentro de un anillo de astrolabio. Se dibuja en código (`assets/js/magia.js`), con una versión más simple para tamaños pequeños; el ícono de la pestaña es `assets/icons/sello.svg`.
- **Cinco colores y ninguno más**: Midnight Arcane `#0B1D3A` (fondo), Sapphire Codex `#163A63`, Obsidian Slate `#2E2A28`, Grimoire Leather `#5B3A2B` y Aged Parchment `#E7DCCF` (el texto sobre fondos oscuros).
- **Tipografías**: Cinzel para títulos, Cormorant Garamond para citas, Plus Jakarta Sans para la interfaz y JetBrains Mono para datos técnicos.
- **Dos modos**: noche (por defecto) y pergamino, con el botón de sol y luna.
- **Cuero**: la barra de desplazamiento es un cinturón cosido, con sus agujeros y una hebilla que corre por él (en Firefox, que no deja dibujarla, conserva los colores). La página no lleva marco.
- **Toque mágico**: un cielo estrellado que reacciona al puntero (constelaciones, luz de vela y estrellas fugaces; al tocarlo se encienden estrellas), el sello que se traza solo mientras el libro se abre, un astrolabio que gira, una banda de cuero con costura y reflejos de luz en botones y cartas. Con «reducir movimiento» activado en el sistema, todo queda quieto.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Estructura de la página |
| `assets/css/estilos.css` | Diseño con la identidad de la marca, modos noche y pergamino, y adaptación a teléfono |
| `assets/js/config.js` | Ajustes de la tienda |
| `assets/js/mtg-es.js` | Vocabulario de Magic en español: tipos, habilidades, colores, formatos, búsqueda por efecto y jerga de cada idioma |
| `assets/js/busqueda.js` | Motor de búsqueda (tolerancia a errores, filtros escritos, idioma de la búsqueda) |
| `assets/js/magia.js` | Sello, astrolabio, cielos estrellados, cintas y efectos |
| `assets/js/compra.js` | Piezas de la compra: selector de cantidad, carta que vuela al carrito, carta 3D de la ficha, inclinación de la vitrina, cifras que ruedan y código de barras del recibo |
| `assets/js/app.js` | Catálogo, filtros, ficha de carta (vista rápida y página propia), carrito, finalizar pedido y recibo, destacadas y ediciones |
| `assets/js/pwa.js` | Registra el service worker y muestra «Instalar app» |
| `assets/icons/` | Íconos de la app (generados con `npm run iconos`) y el sello de la pestaña (`sello.svg`) |
| `manifest.webmanifest` | Nombre, colores e íconos de la app instalable |
| `sw.js` | Service worker: copia de la página para usarla sin conexión |
| `data/inventario.js` | Inventario generado (no editar a mano) |
| `data/precios.js` | Precios de mercado y TRM más recientes (generado, no editar a mano) |
| `scripts/construir_inventario.py` | Genera el inventario a partir de los CSV y Scryfall |
| `scripts/actualizar_precios.mjs` | Trae los precios de Scryfall y la TRM, y escribe `data/precios.js` |
| `.github/workflows/precios.yml` | Corre el script de precios todos los días en GitHub |
| `package.json` | Comandos de npm (sin dependencias) |
| `netlify.toml` | Configuración de Netlify: build, carpeta publicada y cabeceras |
| `scripts/build.mjs` | Arma `dist/` y revisa que no falte nada |
| `scripts/servidor.mjs` | Servidor local |
| `scripts/publico.mjs` | Lista de lo que se publica; la usan el build y el servidor |
| `scripts/iconos.mjs` | Dibuja los íconos de la app |
| `dist/` | Versión publicable que arma el build (no va al repositorio) |

Magic: The Gathering, sus símbolos de maná y los nombres de las cartas son propiedad de Wizards of the Coast. Las imágenes, los textos y los precios de referencia provienen de [Scryfall](https://scryfall.com). Codex Hobby Center no está afiliado a ninguno de los dos.
