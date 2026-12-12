# 03 · Guía y Librería de Prompts para Nano Banana

Esta guía convierte tu estrategia y manual de marca en **activos visuales reales** usando **Nano Banana** (`gemini-nano-banana-2.1` y `gemini-3-pro-image`), manteniendo bloqueada al 100% tu paleta de colores (`#0B1D3A`, `#163A63`, `#2E2A28`, `#5B3A2B`, `#E7DCCF`).

> **Nota de nombre:** Todos los prompts usan **`SIGILUM`** (nuestra recomendación ancla). Si eliges otro nombre de [01_ESTRATEGIA_Y_NAMING.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/01_ESTRATEGIA_Y_NAMING.md), reemplaza únicamente `"SIGILUM"` (y el descriptor `"BÓVEDA MTG"` si aplica) por el elegido.

---

## 1. Flujo de Trabajo Recomendado (Pipeline de Consistencia)

Para que las piezas no parezcan hechas por diez diseñadores distintos, **no generes todo por separado desde cero**. Sigue este orden:

### Paso 1 · Anclar el Isotipo y el Logo Maestro
- **Modelo recomendado:** `gemini-3-pro-image` (óptimo para renderizar texto tipográfico nítido y geometría limpia de logotipo) o `gemini-nano-banana-2.1`.
- **Imagen de entrada (opcional pero recomendada):** Adjunta tu imagen original de la paleta ([assets/paleta-referencia.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/paleta-referencia.png)) junto con la base del isotipo ([assets/sigilum-isotipo-base.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/sigilum-isotipo-base.png)) para fijar los tonos y la geometría exacta desde el primer intento.

### Paso 2 · Refinar en Conversación (Sin reiniciar desde cero)
- Si un logo te gusta al 85%, **responde en el mismo hilo** (o usa `--previous-interaction-id` en CLI/SDK) con ajustes precisos en lugar de empezar otro chat. Ver sección [4. Prompts de Iteración Conversacional](#4-prompts-de-iteración-conversacional).

### Paso 3 · Fusión Multi-Referencia para Mockups y Escenas
- Una vez apruebes tu `01_isotipo_maestro.png` y tu `02_imagotipo_maestro.png`, **adjúntalos como imágenes de referencia junto con tu paleta** al ejecutar los Prompts 3 al 8. Tanto `gemini-nano-banana-2.1` como `gemini-3-pro-image` combinan múltiples imágenes de referencia para aplicar exactamente tu sello en avatares, empaques, playmats y banners.

---

## 2. Reglas Críticas para que Nano Banana Respete tu Paleta

1. **Bloqueo anti-dorado y anti-neón:** Cuando un modelo de imagen lee *"magical"* o *"arcane"*, tiende a inyectar amarillo dorado, brillo morado o cian fosforescente. Cada prompt aquí incluye una **cláusula de restricción cromática estricta** para que la luz sea únicamente marfil pergamino (`#E7DCCF`) y profundidad zafiro (`#163A63`).
2. **Prompts en inglés + texto literal entre comillas:** Según las guías de Nano Banana, los prompts en inglés (`EN`) y `es-MX` ofrecen la mayor fidelidad de ejecución y renderizado tipográfico; por eso las instrucciones visuales van en inglés y las palabras exactas de tu marca van entre comillas dobles.
3. **Aspect Ratios exactos para tu operación MTG:**

| Pieza | Aspect Ratio | Modelo Sugerido | Uso en Tienda |
| :--- | :---: | :--- | :--- |
| Isotipo e Imagotipo | `1:1` | `gemini-3-pro-image` | Archivo maestro y recorte |
| Avatar de Redes / WhatsApp | `1:1` | `gemini-nano-banana-2.1` | Instagram, WhatsApp Business, Discord |
| Banner Web / Discord | `16:9` | `gemini-nano-banana-2.1` | Portadas, encabezados web |
| Mesa *Flat-lay* Singles & Flyers | `4:5` | `gemini-nano-banana-2.1` | Feed de Instagram y catálogo |
| Historias / Estados | `9:16` | `gemini-nano-banana-2.1` | Instagram Stories y WhatsApp Status |
| Mockup Playmat / Deckbox | `16:9` o `3:2` | `gemini-nano-banana-2.1` | Preventas y vista previa de producto |

---

## 3. Librería de 8 Prompts Maestros

### Prompt 1 · Isotipo Maestro (Sello Arcano Puro — Sin Texto)
- **Aspect Ratio:** `1:1` · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta* (opcional)
- **Qué resuelve:** Tu símbolo principal para avatares pequeños, marca de agua en cartas y stickers.

```text
Create a minimalist flat vector-style brand emblem for a trading card and Magic store. Subject: a perfectly symmetrical arcane reliquary seal composed of a thin circular astrolabe outer ring with four subtle cardinal compass ticks, framing a tall vertical beveled octagon (5:7 card-like proportions) with crisp 45-degree chamfered corners, and inside its center a sharp four-pointed celestial star with a clean hollow diamond core. Strictly NO text, NO letters, NO numbers, NO five-pointed pentagon, and NO mana symbols. Flat 2D graphic design, uniform clean vector strokes, centered on a solid flat midnight navy background (#0B1D3A). The emblem itself is rendered strictly in warm aged parchment (#E7DCCF) with subtle inner architectural accents in deep sapphire (#163A63). No gradients, no 3D bevels, no drop shadows, no yellow gold, no neon glow.
```

---

### Prompt 2 · Imagotipo Completo (Sello + Wordmark Tipográfico)
- **Aspect Ratio:** `1:1` (o `16:9` si lo quieres horizontal desde el inicio) · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta + resultado del Prompt 1*
- **Qué resuelve:** Tu logotipo principal con nombre y descriptor listo para cabeceras y portadas.

```text
Using the attached emblem as the exact geometric mark, create a clean, minimal luxury brand lockup on a solid flat midnight navy background (#0B1D3A). Place the arcane emblem centered above the brand name "SIGILUM" written in a refined, high-contrast classic engraved serif font (similar to Cinzel) with wide letter spacing, and directly underneath a thin horizontal divider line with a tiny diamond center, followed by the subtitle "BÓVEDA MTG" in a clean geometric sans-serif font with wide tracking. Both the emblem and all typography are strictly warm ivory parchment (#E7DCCF). Clean flat 2D graphic design layout with generous negative space around the borders. Strictly limit the color palette to #0B1D3A and #E7DCCF. No yellow gold foil, no neon, no glowing effects, no textures or shadows.
```

---

### Prompt 3 · Avatar Circular Oficial (Instagram / WhatsApp / Discord)
- **Aspect Ratio:** `1:1` · **Tamaño:** `1K` o `2K` · **Referencia:** *Resultado del Prompt 1 (Isotipo)*
- **Qué resuelve:** Foto de perfil con profundidad atmosférica sin perder legibilidad en miniatura.

```text
Take the exact arcane seal emblem from the reference image and render it as a refined store avatar centered inside a square frame designed to be cropped into a circle. Background: deep midnight navy (#0B1D3A) transitioning very subtly into a soft centered radial glow of dark sapphire (#163A63) behind the emblem, with fine matte paper grain. The emblem sits neatly at 55% of the frame width in crisp warm aged parchment (#E7DCCF) with an ultra-subtle tactile debossed edge. Keep at least 20% clear margin around the emblem so nothing is clipped by a circular avatar crop. No text, no yellow gold, no bright sparkles, no purple or cyan hues.
```

---

### Prompt 4 · Banner Panorámico (Web / Discord / Facebook / Tienda)
- **Aspect Ratio:** `16:9` · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta + Imagotipo (Prompt 2)*
- **Qué resuelve:** Cabecera con atmósfera mágica clásica que deja espacio limpio para texto o botones.

```text
Create an atmospheric editorial wide banner (16:9) for an upscale Magic: The Gathering boutique store. Left and center composition features rich empty negative space in deep midnight navy (#0B1D3A) and subtle veiled sapphire mist (#163A63) suitable for placing website headlines. On the right side, a moody close-up of an antique dark leather grimoire (#5B3A2B) resting on a matte charcoal slate table (#2E2A28), subtly illuminated by soft warm candle-like side light in aged parchment tones (#E7DCCF), with the brand emblem faintly embossed on the leather surface. Strictly adhere to the five-color palette (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No bright gold, no neon magic effects, no copyrighted card artwork, photographic chiaroscuro lighting, 35mm lens depth of field.
```

---

### Prompt 5 · Escenario *Flat-Lay* para Fotografiar Cartas Singles (Base de Catálogo)
- **Aspect Ratio:** `4:5` · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta + Isotipo (Prompt 1)*
- **Qué resuelve:** Un fondo elegante que puedes imprimir en cartulina/playmat o usar en fotomontaje para tus singles de venta sin distorsionar colores.

```text
A photorealistic top-down flat-lay studio background designed for photographing collectible trading cards in the center. Surface: a smooth, matte dark charcoal slate stone slab (#2E2A28) framed along the edges by stitched dark espresso leather (#5B3A2B) and a subtle outer midnight navy border (#0B1D3A). Leave the entire central 70% completely clean, flat, matte, and unobstructed with soft diffused neutral-warm overhead lighting so real cards placed there show true colors without glare. In the bottom corner only, place the small arcane seal emblem from the reference image subtly stamped in muted aged parchment (#E7DCCF). Strictly stay within #0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF. No cards, no clutter, no bright reflections.
```

---

### Prompt 6 · Mockup de Packaging MVP (Sobre de Envío + Sticker Sello)
- **Aspect Ratio:** `4:5` · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta + Imagotipo (Prompt 2)*
- **Qué resuelve:** Validar cómo se verán tus envíos de singles a domicilio antes de mandar a imprimir stickers reales.

```text
A photorealistic editorial product photograph of a rigid protective collectible card mailer envelope in matte obsidian charcoal (#2E2A28) resting angled on a rich dark brown leather desk surface (#5B3A2B), with deep midnight navy studio shadows (#0B1D3A). Sealing the flap of the envelope is a crisp circular adhesive brand sticker in deep midnight navy (#0B1D3A) featuring the exact arcane emblem and "SIGILUM" lockup from the reference image printed cleanly in warm aged parchment (#E7DCCF). Next to the mailer lies a thick textured parchment thank-you card (#E7DCCF) with subtle dark navy fine-line border framing (#0B1D3A). Soft natural side lighting, sharp focus on paper and leather textures, strict palette adherence (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No yellow gold foil, no plastic glare.
```

---

### Prompt 7 · Plantilla Base para Flyer de Torneos (*Commander Night* / *FNM*)
- **Aspect Ratio:** `4:5` (cambia a `9:16` para Stories) · **Tamaño:** `2K` · **Referencia:** *Imagotipo (Prompt 2)*
- **Qué resuelve:** Un fondo gráfico reutilizable donde luego solo agregas fecha, hora y premio en Canva o Figma.

```text
Create a vertical editorial event poster background template (4:5) for a nocturnal Magic: The Gathering Commander Night. Background: deep midnight navy (#0B1D3A) with subtle atmospheric clouds in dark sapphire (#163A63) and delicate matte parchment grain. Frame the entire perimeter with a thin double-line architectural border in warm aged parchment (#E7DCCF) featuring 45-degree beveled corners and tiny geometric diamond nodes. At the top center, place the subtle arcane seal from the reference image in #E7DCCF. Keep the large central rectangle completely clean, dark, and uncluttered so event dates and tournament details can be overlaid later in crisp typography. Strictly use only #0B1D3A, #163A63, #2E2A28, and #E7DCCF. No random gibberish text, no glowing runes, no gold yellow.
```

---

### Prompt 8 · Mockup de Playmat y Deckbox de Marca (Visión de Producto)
- **Aspect Ratio:** `16:9` · **Tamaño:** `2K` · **Referencia:** *Imagen de paleta + Imagotipo (Prompt 2)*
- **Qué resuelve:** Visualizar merch/accesorios propios para medir interés en tu comunidad antes de producir inventario.

```text
A photorealistic studio product mockup showing a bespoke stitched trading card playmat and a leather deck box on a dark walnut wooden game table. The fabric playmat features a deep midnight navy (#0B1D3A) surface with subtle astrolabe constellation geometry in muted sapphire (#163A63), matte charcoal stitched edges (#2E2A28), and the exact arcane seal and "SIGILUM" mark from the reference image printed sharply in warm aged parchment (#E7DCCF) in the bottom corner. Beside the playmat sits a structured handcrafted leather deck box in rich saddle-espresso brown (#5B3A2B) with the arcane emblem cleanly blind-debossed and accented in #E7DCCF. Soft warm-side studio lighting, sharp textile and leather grain, strict five-color palette (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No bright metallic gold, no distracting props.
```

---

## 4. Prompts de Iteración Conversacional (Edición Rápida)

Cuando Nano Banana te devuelva una imagen casi perfecta, **responde en el mismo turno/hilo** con cualquiera de estos micro-prompts de corrección:

- **Si metió dorado amarillo:**  
  `Replace all yellow gold tones with flat matte warm aged parchment (#E7DCCF). Keep the background strictly deep midnight navy (#0B1D3A) with zero metallic yellow reflections.`
- **Si el texto salió con error tipográfico o muy pegado:**  
  `Keep the exact arcane emblem and colors unchanged, but fix the typography so it spells exactly "SIGILUM" in clean classic serif capitals with slightly wider letter spacing in #E7DCCF.`
- **Para generar al instante la versión positiva (modo Pergamino):**  
  `Invert the color application of this exact logo cleanly: make the background solid warm aged parchment (#E7DCCF) and render the emblem and "SIGILUM" typography in solid deep midnight navy (#0B1D3A). Keep proportions identical.`
- **Para simplificar trazos si salió demasiado recargado:**  
  `Simplify the inner linework of the emblem by removing small decorative dots and thinning strokes slightly so it stays legible even at 32px icon size.`

---

## 5. Ejecución Opcional por Terminal (`gemini-api` CLI) o Python SDK

Si prefieres ejecutar la generación directamente desde tu terminal en lugar de copiar y pegar en la web:

### Vía `gemini-api` CLI (Ejemplo Fase 1 y Fase 3)
```bash
# 1) Generar el Isotipo Maestro usando tu imagen de paleta como referencia
gemini-api image "Create a minimalist flat vector-style brand emblem... (Prompt 1)" \
  -m gemini-3-pro-image \
  -i "./ruta-a-tu-paleta.png" \
  --aspect-ratio 1:1 \
  --image-size 2K \
  --out ./assets/01-isotipo-maestro.png

# 2) Generar el Mockup de Packaging usando el Isotipo/Logo + Paleta como múltiples referencias
gemini-api image "A photorealistic editorial product photograph... (Prompt 6)" \
  -m gemini-nano-banana-2.1 \
  -i "./assets/02-imagotipo-maestro.png" \
  -i "./ruta-a-tu-paleta.png" \
  --aspect-ratio 4:5 \
  --image-size 2K \
  --out ./assets/06-mockup-packaging.png
```

### Vía Python (`google-genai` >= 3.2.0 — Interactions API)
```python
import base64
from google import genai

client = genai.Client()

# Ejemplo: generar el Imagotipo Maestro en 1:1 a 2K
with open("ruta-a-tu-paleta.png", "rb") as f:
    palette_b64 = base64.b64encode(f.read()).decode("utf-8")

prompt = """
Using the exact five colors from the attached palette (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF),
create a clean minimal luxury brand lockup on a solid flat midnight navy background (#0B1D3A)...
"""

interaction = client.interactions.create(
    model="gemini-3-pro-image",
    input=[
        {"type": "image", "data": palette_b64, "mime_type": "image/png"},
        {"type": "text", "text": prompt.strip()},
    ],
    response_format={
        "type": "image",
        "aspect_ratio": "1:1",
        "image_size": "2K",
    },
)

if interaction.output_image and interaction.output_image.data:
    with open("02-imagotipo-maestro.png", "wb") as f:
        f.write(base64.b64decode(interaction.output_image.data))
```

---

## 6. Checklist de Control de Calidad antes de Publicar

Antes de aprobar una imagen generada por Nano Banana, valida estos 5 puntos:
1. [ ] **Ortografía exacta:** Todas las letras de `"SIGILUM"` (o tu nombre elegido) están completas y bien espaciadas.
2. [ ] **Fidelidad cromática:** No se filtró dorado amarillo, rojo, verde ni cian fuera de tus 5 códigos HEX.
3. [ ] **Cero IP ajena:** El símbolo no tiene 5 orbes/puntas tipo rueda de maná ni iconos de Planeswalker.
4. [ ] **Prueba de miniatura:** Reduce la imagen del Isotipo al tamaño de un ícono de WhatsApp (`40×40 px`) y confirma que se sigue leyendo la silueta.
5. [ ] **Espacio negativo:** En banners (`Prompt 4`) y flyers (`Prompt 7`), quedó zona limpia suficiente para colocar textos de fecha, precio o botones encima.
