# 03 · Guía y Librería de Prompts para Nano Banana (Codex Hobby Center)

Esta guía actualiza todos los prompts para producir la identidad visual real de **Codex Hobby Center (`CHC`)** con **Nano Banana** (`gemini-nano-banana-2.1` y `gemini-3-pro-image`), utilizando el **Sello del Códice Abierto** como emblema central y manteniendo bloqueada al 100% tu paleta (`#0B1D3A`, `#163A63`, `#2E2A28`, `#5B3A2B`, `#E7DCCF`).

---

## 1. Flujo de Trabajo y Referencias

1. **Imágenes ancla base:**
   - Geometría del libro: [assets/codex-isotipo-base.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/codex-isotipo-base.png)
   - Paleta exacta: [assets/paleta-referencia.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/paleta-referencia.png)
2. **Jerarquía de texto obligatoria:**
   - Siempre enfatizar **`"CODEX"`** como título grande en serif epigráfica clásica (`Cinzel`).
   - Colocar **`"HOBBY CENTER"`** debajo como subtítulo más pequeño en sans-serif limpia y espaciado amplio.
   - Usar **`"CHC"`** como sigla/monograma cuando el formato pida una marca compacta.
3. **Cláusula de seguridad cromática e IP:** Todos los prompts bloquean dorado amarillo metálico, luces neón y símbolos protegidos de Games Workshop (Aquila/calaveras) o Wizards of the Coast (símbolos de maná).

---

## 2. Librería de 8 Prompts Maestros

### Prompt 1 · Isotipo Maestro (Sello del Códice Abierto — Sin Texto)
- **Aspect Ratio:** `1:1` · **Referencia:** `codex-isotipo-base.png` + `paleta-referencia.png`

```text
Create a minimalist flat 2D vector-style master brand emblem (1:1) for a tabletop hobby center inspired by solemn sci-fi/fantasy lore tomes. Refine the exact geometry from the reference emblem: a thin circular astrolabe outer ring with four cardinal compass ticks and four subtle diagonal nodes, framing a bold symmetrical open armored Codex book with chamfered outer cover wings, crisp open pages with subtle minimal horizontal folio strokes, and a sharp four-pointed celestial star with a hollow diamond core floating centered above the open book spine, plus a small diamond clasp below. Strictly NO text, NO letters, NO skulls, NO eagles, NO mana symbols. Flat 2D graphic design, clean uniform lines, centered on a solid midnight navy background (#0B1D3A). Emblem strictly in warm aged parchment (#E7DCCF) with deep sapphire (#163A63) accents. No yellow gold, no metallic gradients, no 3D drop shadows, no neon glow.
```

---

### Prompt 2 · Imagotipo Vertical Principal (`CODEX` Dominante + `HOBBY CENTER`)
- **Aspect Ratio:** `1:1` · **Referencia:** `01-isotipo-maestro.png` + `paleta-referencia.png`

```text
Using the attached open-book Codex emblem as the exact geometric mark, create a clean, minimal luxury stacked brand lockup on a solid flat midnight navy background (#0B1D3A). Place the open-book Codex seal centered in the upper half. Directly below it, render the dominant primary wordmark "CODEX" in a large, bold, high-contrast classic engraved serif font (similar to Cinzel Bold) with wide letter spacing. Underneath "CODEX", add a crisp thin horizontal divider line with a tiny diamond center, followed by a significantly smaller, refined geometric sans-serif subtitle "HOBBY CENTER" in uppercase with wide tracking. Both emblem and typography are strictly warm aged parchment (#E7DCCF) with subtle deep sapphire (#163A63) architectural accents inside the emblem. Generous margin on all sides. Flat 2D vector layout, no yellow gold foil, no drop shadows, no neon.
```

---

### Prompt 3 · Imagotipo Horizontal (`16:9`)
- **Aspect Ratio:** `16:9` · **Referencia:** `01-isotipo-maestro.png` + `paleta-referencia.png`

```text
Using the attached open-book Codex emblem, create a clean horizontal brand lockup (16:9) on a solid flat midnight navy background (#0B1D3A). On the left, place the open-book Codex seal cleanly sized; separated by balanced breathing space on the right, stack the large dominant serif wordmark "CODEX" (similar to Cinzel Bold) above a thin horizontal divider line and the much smaller crisp uppercase sans-serif subtitle "HOBBY CENTER" with wide letter spacing. Emblem and all text strictly in warm aged parchment (#E7DCCF), with subtle deep sapphire (#163A63) ring accents. Generous negative space around all four borders. Clean flat 2D vector presentation, no yellow gold, no 3D shadows, no neon.
```

---

### Prompt 4 · Avatar Circular Oficial (`1:1` — Margen Seguro)
- **Aspect Ratio:** `1:1` · **Referencia:** `01-isotipo-maestro.png` + `paleta-referencia.png`

```text
Render the exact open-book Codex seal emblem from the reference image as an official social media avatar centered inside a 1:1 square frame designed for circular cropping. Keep the emblem neatly scaled to around 55%-60% of the frame width so generous clear margin surrounds all cardinal ticks without clipping in circular profiles. Background: deep midnight navy (#0B1D3A) with a very subtle centered radial glow of deep sapphire (#163A63) behind the tome and fine matte dark paper grain. Render the emblem sharply in warm aged parchment (#E7DCCF) with subtle tactile engraved depth. Strictly NO text, NO yellow gold, NO sparkles, NO purple or cyan hues.
```

---

### Prompt 5 · Banner Panorámico Web / Discord (`16:9`)
- **Aspect Ratio:** `16:9` · **Referencia:** `03-imagotipo-horizontal.png` + `paleta-referencia.png`

```text
Create an atmospheric editorial wide banner (16:9) for Codex Hobby Center (CHC). Keep the left 55% calm and spacious in deep midnight navy (#0B1D3A) with subtle veiled sapphire depth (#163A63), featuring the crisp horizontal "CODEX / HOBBY CENTER" lockup cleanly positioned on the left with generous negative space. On the right side, show a moody close-up of a heavy, antique dark espresso leather Codex tome (#5B3A2B) resting closed on a matte obsidian slate tabletop (#2E2A28), gently lit by warm side light in aged parchment tones (#E7DCCF), with the open-book Codex emblem subtly blind-embossed into the leather cover. Strictly follow the five-color palette (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No bright yellow gold, no skulls, no neon magic, photographic chiaroscuro lighting.
```

---

### Prompt 6 · Base *Flat-Lay* Universal para Fotografiar Singles y Miniaturas (`3:4`)
- **Aspect Ratio:** `3:4` · **Referencia:** `01-isotipo-maestro.png` + `paleta-referencia.png`

```text
A photorealistic top-down flat-lay studio backdrop designed for photographing collectible trading cards and painted tabletop miniatures in the center. Surface: a smooth, matte obsidian charcoal slate slab (#2E2A28) framed along the edges by stitched dark espresso leather (#5B3A2B) and an outer midnight navy border (#0B1D3A) with a thin fine-line beveled frame in aged parchment (#E7DCCF). Keep the entire central 70% completely empty, flat, matte, and unobstructed with soft diffused neutral overhead lighting so placed cards or miniatures retain accurate colors without glare. In the bottom-right corner outside the central zone, place the subtle open-book Codex seal emblem stamped cleanly in muted aged parchment (#E7DCCF) above tiny clean tracking text "CHC". Strictly no cards, no miniatures, no clutter, no yellow gold.
```

---

### Prompt 7 · Plantilla de Flyer para Eventos (`3:4` — *Commander / Wargames / Pintura*)
- **Aspect Ratio:** `3:4` · **Referencia:** `02-imagotipo-vertical.png` + `paleta-referencia.png`

```text
Create a vertical editorial event poster template (3:4) for Codex Hobby Center. Background: matte deep midnight navy (#0B1D3A) with subtle dark sapphire atmospheric depth (#163A63) and delicate paper grain. Frame the perimeter with a crisp thin double-line architectural border in warm aged parchment (#E7DCCF) featuring 45-degree beveled corners and tiny geometric diamond nodes. In the upper third only (top 38%), center the exact open-book Codex emblem above the bold serif header "CODEX" and crisp smaller subtitle "HOBBY CENTER · NOCHE DE JUEGO". Leave the entire lower 55% completely clean, calm, and uncluttered dark midnight navy so tournament dates, formats, and entry details can be overlaid cleanly later. Strictly use only #0B1D3A, #163A63, #2E2A28, and #E7DCCF. No gibberish placeholder text, no yellow gold.
```

---

### Prompt 8 · Mockups Físicos: Packaging MVP (`3:4`) y Playmat + Deckbox (`16:9`)

#### 8A · Mockup de Packaging de Envío (`3:4`)
```text
A photorealistic editorial product photograph of a rigid protective hobby mailer envelope in matte obsidian charcoal (#2E2A28) resting on a dark brown leather desk surface (#5B3A2B) with deep midnight navy studio shadows (#0B1D3A). Sealing the flap is a matte circular adhesive sticker in deep midnight navy (#0B1D3A) featuring the exact open-book Codex seal and dominant "CODEX" / smaller "HOBBY CENTER" lockup printed sharply in warm aged parchment (#E7DCCF). Beside the mailer lies a thick textured parchment thank-you card (#E7DCCF) framed by a dark navy fine-line beveled border (#0B1D3A) with the tiny open-book Codex emblem centered at the top and clean typography "CHC". Soft warm natural side lighting, strict palette lock (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No yellow gold foil, no plastic glare.
```

#### 8B · Mockup de Playmat & Deckbox / Caja de Accesorios (`16:9`)
```text
A photorealistic studio product mockup on a dark walnut espresso tabletop showing a bespoke stitched tabletop gaming playmat and a leather deck/dice box for Codex Hobby Center. The fabric playmat features a deep midnight navy (#0B1D3A) surface with delicate architectural astrolabe and codex geometry in muted sapphire (#163A63), matte charcoal stitched edges (#2E2A28), and the exact open-book Codex emblem with dominant "CODEX" and smaller "HOBBY CENTER" lockup printed sharply in warm aged parchment (#E7DCCF) in the bottom-right corner. Next to the playmat stands a structured handcrafted saddle-brown leather box (#5B3A2B) with the open-book Codex seal cleanly blind-debossed on the front flap and subtle aged parchment trim (#E7DCCF). Soft side studio lighting, strict five-color palette (#0B1D3A, #163A63, #2E2A28, #5B3A2B, #E7DCCF). No bright gold, no cards or miniatures cluttering the scene.
```
