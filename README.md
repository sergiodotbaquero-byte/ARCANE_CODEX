# Arcane Codex · tienda de cartas sueltas de Magic

Página estática (HTML, CSS y JavaScript sin dependencias) para vender las cartas del inventario.
El diseño parte de la plantilla de pósteres con burbujas; los datos de cada carta vienen de Scryfall.
Se maneja con Node.js (sin paquetes que instalar), se publica en Netlify y se instala como app.

- **Buscador en español** que tolera tildes, mayúsculas y errores de ortografía (`eskeleto`, `berdiguardian`, `contra hechiso`).
- **Filtros de Scryfall**: color, identidad, tipo, valor de maná, rareza, edición, formato, fuerza/resistencia, habilidades, acabado, idioma, precio, artista, año, borde, marco y más, en un panel o escritos en la barra de búsqueda.
- **Pedido sin cuentas**: el cliente arma el carrito y lo envía por WhatsApp (o lo copia para pegarlo en cualquier chat).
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
| `npm run iconos` | Vuelve a dibujar los íconos de la app |

## Actualizar el inventario

1. Deja los CSV del inventario en la carpeta del proyecto (o en una subcarpeta `inventario/`). Sirven las exportaciones de **ManaBox** y las listas tipo **list_export**. Se leen todos los `.csv`.
2. Ejecuta, desde la carpeta del proyecto, `npm run inventario` o directamente:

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

**Netlify**: conecta el repositorio de GitHub. `netlify.toml` le indica que corra `npm run build` y publique la carpeta `dist/`, así que no hay nada que configurar en la interfaz. Cada `git push` a `main` publica una versión nueva.

`npm run build` copia la página tal cual: `index.html`, `manifest.webmanifest`, `sw.js`, `assets/` y los `.js` de `data/`. Nunca copia los CSV, `data/cache/` ni los scripts. Si la página enlaza un archivo que no existe, el build falla en vez de publicar una página rota.

En otros hostings estáticos (Cloudflare Pages, Vercel, GitHub Pages…) usa el mismo comando y la carpeta `dist/`. En un hosting de Node: `npm run build` y después `npm start`.

**Nunca subas los CSV ni `data/cache/`**; el `.gitignore` ya los deja fuera del repositorio. Después de actualizar el inventario, sube `data/inventario.js`.

## App instalable (PWA)

Publicada (https) o con `npm run dev`, la página se puede instalar:

- **Android y computador (Chrome, Edge)**: el navegador ofrece instalarla y aparece el botón **Instalar app** en el menú y en el pie de página.
- **iPhone (Safari)**: Compartir → **Agregar a inicio**.

El service worker (`sw.js`) guarda una copia de la página y del inventario. Con internet siempre pide la versión más reciente, así que los cambios se ven en la siguiente visita. Sin conexión abre la última copia: el buscador y el carrito funcionan, y las imágenes de las cartas solo aparecen si el navegador ya las tenía guardadas. Al abrir `index.html` con doble clic nada de esto se activa.

Para cambiar el color de los íconos edita `FONDO` y `TINTA` en `scripts/iconos.mjs` y corre `npm run iconos`.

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
| `assets/js/pwa.js` | Registra el service worker y muestra «Instalar app» |
| `assets/icons/` | Íconos de la app (generados con `npm run iconos`) |
| `manifest.webmanifest` | Nombre, colores e íconos de la app instalable |
| `sw.js` | Service worker: copia de la página para usarla sin conexión |
| `data/inventario.js` | Inventario generado (no editar a mano) |
| `scripts/construir_inventario.py` | Genera el inventario a partir de los CSV y Scryfall |
| `package.json` | Comandos de npm (sin dependencias) |
| `netlify.toml` | Configuración de Netlify: build, carpeta publicada y cabeceras |
| `scripts/build.mjs` | Arma `dist/` y revisa que no falte nada |
| `scripts/servidor.mjs` | Servidor local |
| `scripts/publico.mjs` | Lista de lo que se publica; la usan el build y el servidor |
| `scripts/iconos.mjs` | Dibuja los íconos de la app |
| `dist/` | Versión publicable que arma el build (no va al repositorio) |

Magic: The Gathering, sus símbolos de maná y los nombres de las cartas son propiedad de Wizards of the Coast. Las imágenes, los textos y los precios de referencia provienen de [Scryfall](https://scryfall.com). Arcane Codex no está afiliado a ninguno de los dos.
