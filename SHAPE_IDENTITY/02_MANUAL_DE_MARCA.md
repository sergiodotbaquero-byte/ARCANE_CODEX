# 02 · Manual de Identidad Visual (MVP)

**Marca Ancla:** **SIGILUM** *(Tienda especializada en Magic: The Gathering)*  
**Versión:** `1.0 · Identidad Puente (MVP)`  
**Dirección Estética:** Grimorio Nocturno · Magia Clásica · Taller de Reliquias  

> **Nota de modularidad:** Todo este manual está estructurado alrededor del nombre recomendado **SIGILUM**. Si eliges cualquiera de las alternativas del documento [01_ESTRATEGIA_Y_NAMING.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/01_ESTRATEGIA_Y_NAMING.md) (como *Archivum*, *El Cónclave* o *Folio Noctis*), el sistema cromático, el isotipo, las tipografías y las reglas de uso permanecen 100% vigentes.

---

## 1. Sistema Cromático Oficial

La paleta proviene íntegramente de los cinco tonos definidos en tu referencia visual. No se introducen colores externos (ni oro amarillo brillante, ni neones, ni negro puro `#000000`) para proteger la cohesión de la marca desde el primer día.

### 1.1 Ficha Técnica y Roles

| Muestra | Nombre Oficial | HEX | RGB | CMYK (aprox.) | Rol en el Sistema | Proporción Sugerida |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 🟦 | **Midnight Arcane** | `#0B1D3A` | `11, 29, 58` | `81, 50, 0, 77` | **Fondo Maestro.** Cielo nocturno abisal, base de avatares, cabeceras, flyers y fondos de marca. | **45%** |
| 🔷 | **Sapphire Codex** | `#163A63` | `22, 58, 99` | `78, 41, 0, 61` | **Secundario Místico.** Profundidad atmosférica, degradados sutiles sobre Midnight Arcane, botones y badges. | **15%** |
| ⬛ | **Obsidian Slate** | `#2E2A28` | `46, 42, 40` | `0, 9, 13, 82` | **Neutro Estructural.** Superficies mates de catálogo de singles, texto oscuro sobre pergamino y marcos neutros. | **15%** |
| 🟫 | **Grimoire Leather** | `#5B3A2B` | `91, 58, 43` | `0, 36, 53, 64` | **Acento Táctil.** Cuero curtido y madera de mesa; aporta calidez humana, empaques, sellos y textura física. | **10%** |
| 🟨 | **Aged Parchment** | `#E7DCCF` | `231, 220, 207` | `0, 5, 10, 9` | **Portador de Luz.** Único color claro de la paleta; tipografía principal sobre fondos oscuros, trazos del isotipo y fondos editoriales. | **15%** |

> **¿Por qué funciona en MTG?** El azul (`#0B1D3A` / `#163A63`) evoca conocimiento, estrategia e historia arcana; el marrón (`#5B3A2B`) y el carbón (`#2E2A28`) anclan el mazo físico, la madera de las mesas de Commander y la autenticidad coleccionista; y el pergamino (`#E7DCCF`) remite a grimorios antiguos y da legibilidad impecable.

---

### 1.2 Matriz de Contraste y Legibilidad (WCAG 2.1 Verificada)

Debido a que cuatro de los cinco tonos son profundos y oscuros, la **regla de oro de legibilidad** es estricta:

| Combinación (Texto / Icono sobre Fondo) | Ratio de Contraste | Nivel WCAG 2.1 | Dictamen de Uso |
| :--- | :---: | :---: | :--- |
| `#E7DCCF` sobre `#0B1D3A` | **12.42 : 1** | **AAA** | ✅ **Uso Principal.** Logo, títulos, precios, texto largo e isotipo. |
| `#E7DCCF` sobre `#2E2A28` | **10.51 : 1** | **AAA** | ✅ **Uso Principal.** Fichas de singles, UI oscura y etiquetas. |
| `#E7DCCF` sobre `#163A63` | **8.54 : 1** | **AAA** | ✅ **Aprobado.** Botones, cintillos de torneo y cabeceras secundarias. |
| `#E7DCCF` sobre `#5B3A2B` | **7.45 : 1** | **AAA** | ✅ **Aprobado.** Etiquetas de cuero, sellos y botones cálidos. |
| `#0B1D3A` sobre `#E7DCCF` | **12.42 : 1** | **AAA** | ✅ **Uso Positivo.** Stickers claros, tarjetas impresas y modo pergamino. |
| `#2E2A28` sobre `#E7DCCF` | **10.51 : 1** | **AAA** | ✅ **Uso Positivo.** Cuerpo de texto sobre fondos claros/pergamino. |
| Cualquier par oscuro entre sí (`#0B1D3A`, `#163A63`, `#2E2A28`, `#5B3A2B`) | **1.15 : 1 a 1.67 : 1** | **FAIL** | ❌ **Prohibido para texto.** Solo permitido para capas de fondo, sombras, bordes arquitectónicos o relieves sutiles (*debossing*). |

---

## 2. Sistema de Logotipo (*El Sello del Sigilo*)

### 2.1 Concepto y Anatomía del Isotipo

El emblema se construye con **geometría arcana original** (sin usar símbolos de maná ni el pentágono de 5 colores de *Magic: The Gathering*):

1. **Anillo Astrolabio (Contorno Circular Fino):** Representa la órbita de los planos y el círculo de protección.
2. **Marco del Relicario (Octágono Biselado en proporción ~5:7):** Evoca silenciosamente la silueta vertical de una carta de MTG convertida en sello arquitectónico con esquinas biseladas a 45°.
3. **Estrella Cardinal de 4 Puntas (Chispa Arcana):** Simboliza la convergencia de estrategia y magia; utiliza **4 puntos cardinales** para diferenciarse por completo de la rueda de 5 puntas de WotC.
4. **Núcleo Diamante Calado:** Punto focal de equilibrio y precisión de archivo.

```text
           . - ~ ~ ~ - .              <-- Anillo astrolabio exterior (trazo fino)
       . '       |       ' .
     /    +-------------+    \
    /    /               \    \       <-- Marco biselado (proporción carta)
   |    |        ^        |    |
   |----|----< ( ◊ ) >----|----|      <-- Estrella de 4 puntas + núcleo diamante
   |    |        v        |    |
    \    \               /    /
     \    +-------------+    /
       ' .       |       . '
           ' - . _ . - '
```

---

### 2.2 Configuraciones Oficiales del Sistema

Para operar con agilidad en etapa MVP, el logotipo se despliega en **4 versiones**:

#### A. Imagotipo Horizontal *(Principal — Web, Headers, Banners)*
El isotipo a la izquierda separado por un espacio `1x` del wordmark `SIGILUM` (y un descriptor opcional en tracking amplio debajo).

```text
  [ Isotipo ]   S I G I L U M
                B Ó V E D A   M T G
```

#### B. Imagotipo Apilado / Vertical *(Carteles, Portadas, Stickers Cuadrados)*
El isotipo centrado en la parte superior, un filete horizontal fino (`#E7DCCF` o `#5B3A2B`) opcional y el wordmark centrado abajo.

```text
           [ Isotipo ]

         S I G I L U M
       — BÓVEDA  M T G —
```

#### C. Isotipo Monograma / Sello Puro *(Avatares, Favicon, Marca de Agua, Lacre)*
Uso exclusivo del símbolo sin texto. **Obligatorio** para fotos de perfil circulares (Instagram, WhatsApp Business, Discord), esquinas de fotos de cartas singles y stickers de menos de 25 mm.

#### D. Wordmark Tipográfico *(Encabezados estrechos o cintillos horizontales)*
Solo el texto `SIGILUM` en la fuente `Cinzel SemiBold` con espaciado de letras (`letter-spacing: 0.16em`).

---

### 2.3 Versiones Cromáticas Autorizadas

1. **Versión Nocturna (Master):** Fondo `#0B1D3A` · Símbolo y texto en `#E7DCCF` · Anillo interior o sombra arquitectónica opcional en `#163A63`.
2. **Versión Pergamino (Positiva):** Fondo `#E7DCCF` · Símbolo y texto en `#0B1D3A` (o `#2E2A28` para tintas económicas en impresión rápida).
3. **Versión Sello de Cuero (Táctil):** Fondo `#5B3A2B` · Símbolo y texto en `#E7DCCF` (ideal para mockups de deckboxes, etiquetas de envíos y acentos físicos).
4. **Versión Monocromática 1 Tinta (Económica MVP):** `#2E2A28` o `#0B1D3A` puro al 100% sin degradados ni grises, pensada para **sellos de caucho sobre bolsas de papel** o **etiquetas térmicas de envío**.

---

### 2.4 Área de Respeto y Tamaños Mínimos

- **Unidad modular (`x`):** Equivale a la altura de la letra `I` del wordmark (o a 1/4 del ancho total del isotipo cuando va solo).
- **Zona de seguridad:** Mantener un margen libre mínimo de **`1x`** por los cuatro lados en todas las piezas. Ningún texto, precio o borde de foto debe invadir esa zona.

| Versión | Mínimo Digital | Mínimo Impreso |
| :--- | :---: | :---: |
| **Imagotipo Horizontal / Apilado** | `140 px` de ancho | `32 mm` de ancho |
| **Wordmark sin descriptor** | `90 px` de ancho | `22 mm` de ancho |
| **Isotipo solo (Sello)** | `24 × 24 px` | `10 × 10 mm` |

---

### 2.5 Usos Incorrectos (Prohibiciones)

- ❌ **No** usar colores fuera de la paleta (nada de dorado amarillo chillón, rojo carmesí, verde esmeralda o cian neón).
- ❌ **No** colocar el logo en azul (`#163A63`) o marrón (`#5B3A2B`) directamente sobre fondos oscuros (`#0B1D3A` / `#2E2A28`) sin respaldo en `#E7DCCF`.
- ❌ **No** añadir sombras paralelas suaves de Photoshop/Canva, resplandores exteriores neón ni efectos 3D plásticos.
- ❌ **No** deformar, estirar ni inclinar el emblema.
- ❌ **No** insertar el texto `SIGILUM` demasiado pequeño dentro de un avatar circular de WhatsApp/Instagram (usar siempre el **Isotipo solo** en avatares).
- ❌ **No** incorporar símbolos de maná, el símbolo de Planeswalker ni arte con derechos de autor de cartas como parte del logotipo.

---

## 3. Sistema Tipográfico (100% Google Fonts Gratuitas)

Diseñado para implementarse inmediatamente en Canva, Figma, Notion, tienda web o plantillas de redes sin pagar licencias.

| Nivel | Fuente | Peso | Tracking (`letter-spacing`) | Uso Específico |
| :--- | :--- | :--- | :---: | :--- |
| **Display / Wordmark** | **Cinzel** | `SemiBold 600` / `Bold 700` | `+0.14em` a `+0.18em` | Nombre de marca, títulos de torneos (*COMMANDER NIGHT*), encabezados principales. |
| **Editorial / Citas** | **Cormorant Garamond** | `SemiBold 600` (o Italic) | `+0.02em` | Subtítulos evocadores, citas de lore de la tienda, nombres de ligas o colecciones. |
| **UI / Cuerpo / Redes** | **Plus Jakarta Sans** *(o **Inter**)* | `Regular 400` / `Medium 500` / `SemiBold 600` | `0em` (cuerpo) · `+0.20em` (micro-etiquetas) | Reglas de torneo, horarios, descripciones de estado (*NM / LP*), respuestas rápidas y web. |
| **Precios y Datos** | **Inter** *(con números tabulares)* o **JetBrains Mono** | `Medium 500` | `+0.04em` | Precios de singles, códigos de expansión, rondas suizas, cupos y fechas. |

### Jerarquía Recomendada en Flyers (Ej. Instagram `1080×1350`)
1. **Micro-descriptor superior:** `Plus Jakarta Sans SemiBold` · `14–16 px` · Tracking `+0.22em` · `#E7DCCF` (80% opacidad) → `TORNEO SEMANAL · MAGIC: THE GATHERING`
2. **Título principal:** `Cinzel Bold` · `56–72 px` · Tracking `+0.10em` · `#E7DCCF` → `NOCHE DE COMMANDER`
3. **Subtítulo narrativo:** `Cormorant Garamond Italic` · `26–30 px` · `#E7DCCF` → *"Mesas abiertas, promos y espíritu de grimorio."*
4. **Bloque informativo (Fecha / Hora / Inscripción):** `Plus Jakarta Sans Medium` · `22–26 px` sobre tarjeta `#2E2A28` o `#163A63` con borde fino `1px` en `#E7DCCF` (40% opacidad).

---

## 4. Universo Gráfico, Materiales y Dirección de Arte

Esta sección conecta directamente el manual con la generación visual en **Nano Banana**:

### 4.1 Lenguaje de Materiales
Cada pieza visual debe sentirse **física y arcana**, nunca digital-plástica:
- **Piel / Cuero Curtido (`#5B3A2B`):** Sobremesas, carpetas de colección, deckboxes, fondos para fotografiar singles.
- **Pergamino / Vitela (`#E7DCCF`):** Papel grueso de grano fino, sellos, tarjetas de premio, tipografía cálida.
- **Pizarra y Hierro Oscuro (`#2E2A28`):** Superficies mates neutras que absorben el brillo para que las cartas reales destaquen.
- **Noche Estelar y Tinta Zafiro (`#0B1D3A` y `#163A63`):** Atmósfera de fondo, cielos nocturnos sutiles, humo contenido o niebla arcana muy tenue (sin destellos llamativos).

### 4.2 Iluminación y Atmósfera ("Chiaroscuro de Grimorio")
- Luz lateral suave y cálida (color vela apagada / pergamino `#E7DCCF`) acariciando las texturas de cuero (`#5B3A2B`), dejando caer las sombras hacia el azul medianoche (`#0B1D3A`).
- **Cero saturación artificial:** Prohibido agregar brillos morados, magentas, verdes radioactivos o amarillos dorados. La magia se siente por el **contraste íntimo entre la penumbra azulada y la calidez del cuero y pergamino**.

### 4.3 Recursos Gráficos de Apoyo
- **Filetes dobles arquitectónicos:** Marcos de `1px` a `2px` en `#E7DCCF` con esquinas biseladas a 45° o pequeños nodos en diamante en las cuatro esquinas.
- **Divisores arcanos:** Línea horizontal fina interrumpida en el centro por un rombo pequeño (`◊`).

---

## 5. Aplicaciones Prioritarias MVP (Día 1)

### 5.1 Avatar Oficial (Instagram · WhatsApp Business · Discord)
- Fondo sólido o con viñeta muy sutil de `#0B1D3A` a `#163A63` en el centro.
- **Isotipo solo** en `#E7DCCF` ocupando el **55%–60%** del diámetro del círculo (garantiza lectura limpia incluso en miniatura de chat).

### 5.2 Fotografía de Singles (Catálogo WhatsApp / Instagram)
- **Superficie:** Tapete o base en `#2E2A28` (pizarra mate) o `#5B3A2B` (cuero mate) generada o real.
- **Regla crítica de fidelidad:** Nunca aplicar filtros cálidos ni viñetas pesadas encima de la carta física; el jugador debe ver el color y el brillo *foil* reales. Solo se coloca una **marca de agua discreta del Isotipo** (`#E7DCCF` al `35%–45%` de opacidad) en la esquina inferior o superior fuera del arte principal de la carta, más una pastilla inferior `#0B1D3A` con texto `#E7DCCF` para el **Nombre · Edición · Estado (NM/LP) · Precio**.

### 5.3 Sello de Despacho / Packaging MVP
- Sobre rígido o caja estándar neutra + **1 sticker circular de 40–50 mm** en `#0B1D3A` con el Isotipo y wordmark en `#E7DCCF` (o sello de tinta `#0B1D3A` sobre etiqueta `#E7DCCF`). Bajo costo, máxima percepción de cuidado y marca.
