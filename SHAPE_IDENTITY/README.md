# SHAPE_IDENTITY · Identidad Puente (MVP) para Tienda de *Magic: The Gathering*

Sistema completo de estrategia, naming, manual de identidad visual y librería de prompts para **Nano Banana**, construido estrictamente sobre tu paleta de cinco colores (`#0B1D3A`, `#163A63`, `#2E2A28`, `#5B3A2B`, `#E7DCCF`).

---

## Mapa del Proyecto

| Archivo | Contenido |
| :--- | :--- |
| [01_ESTRATEGIA_Y_NAMING.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/01_ESTRATEGIA_Y_NAMING.md) | Posicionamiento MVP ("El Grimorio Nocturno"), cumplimiento IP/WPN de Wizards of the Coast, 6 propuestas de naming en 3 territorios, tabla comparativa y ruta de migración a marca definitiva. |
| [02_MANUAL_DE_MARCA.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/02_MANUAL_DE_MARCA.md) | Especificación HEX/RGB/CMYK, matriz de contraste WCAG 2.1, sistema de logotipo (*El Sello del Sigilo*), tipografías gratuitas de Google Fonts, materiales y reglas de aplicación MVP. |
| [03_NANO_BANANA_PROMPTS.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/03_NANO_BANANA_PROMPTS.md) | Pipeline de consistencia en 3 pasos, 8 prompts listos para copiar-pegar, guía de iteración conversacional y ejemplos para CLI (`gemini-api`) y Python (`google-genai`). |
| [assets/sigilum-isotipo.svg](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/sigilum-isotipo.svg) | Base vectorial geométrica del isotipo maestro (editable en Figma/Illustrator). |
| [assets/sigilum-isotipo-base.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/sigilum-isotipo-base.png) | Exportación limpia (`1024×1024 px`) del isotipo maestro, lista para adjuntar directamente como referencia en Nano Banana. |
| [assets/paleta-oficial.svg](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/paleta-oficial.svg) | Tarjeta de referencia cromática con los cinco códigos HEX y nombres oficiales. |
| [assets/paleta-referencia.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/paleta-referencia.png) | Tu imagen original de paleta lista para adjuntar en Nano Banana. |

### Activos Visuales Generados (`generated/`)

| Archivo | Formato / Tamaño | Descripción |
| :--- | :---: | :--- |
| [generated/01-isotipo-maestro.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/01-isotipo-maestro.png) | `1:1` (`1024×1024`) | Isotipo maestro del sello arcano (`#E7DCCF` y `#163A63` sobre `#0B1D3A`). |
| [generated/02-imagotipo-vertical.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/02-imagotipo-vertical.png) | `1:1` (`1024×1024`) | Imagotipo apilado nocturno (`SIGILUM · BÓVEDA MTG`). |
| [generated/03-imagotipo-horizontal.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/03-imagotipo-horizontal.png) | `16:9` (`1376×768`) | Imagotipo horizontal para cabeceras y banners. |
| [generated/04-imagotipo-pergamino.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/04-imagotipo-pergamino.png) | `1:1` (`1024×1024`) | Versión positiva en pergamino (`#0B1D3A` sobre `#E7DCCF`). |
| [generated/05-avatar-redes.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/05-avatar-redes.png) | `1:1` (`1024×1024`) | Avatar oficial optimizado con margen seguro para recorte circular (Instagram, WhatsApp, Discord). |
| [generated/06-banner-web-discord.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/06-banner-web-discord.png) | `16:9` (`1376×768`) | Banner panorámico con grimorio de cuero `#5B3A2B` y logotipo horizontal. |
| [generated/08-flyer-commander-night.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/08-flyer-commander-night.png) | `3:4` (`896×1200`) | Plantilla vertical editorial para *Commander Night* con zona inferior limpia para textos. |
| [generated/09-mockup-packaging-envio.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/09-mockup-packaging-envio.png) | `3:4` (`896×1200`) | Mockup de sobre protector `#2E2A28`, sticker sello y tarjeta pergamino. |
| [generated/10-mockup-playmat-deckbox.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/generated/10-mockup-playmat-deckbox.png) | `16:9` (`1376×768`) | Mockup de playmat cosido y deckbox de cuero con sello grabado. |

> **Pendiente por cuota del modelo (`429 RESOURCE_EXHAUSTED`):** `07-base-singles-flatlay` quedó pendiente al agotarse la cuota del generador de imágenes (`gemini-3.1-flash-image`). Puedes generarlo con el **Prompt 5** de [03_NANO_BANANA_PROMPTS.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/03_NANO_BANANA_PROMPTS.md) una vez se restablezca la cuota.

---

## Resumen Ejecutivo

- **Nombre ancla recomendado:** **SIGILUM** *(con 5 alternativas listas: Archivum, El Cónclave, Folio Noctis, El Talismán, Arcane Codex / Codex Velo)*.
- **Personalidad:** Magia clásica de grimorio, cuero y pergamino — seria para coleccionistas de singles, cálida para mesas nocturnas de Commander.
- **Regla de Oro de Contraste:** Todos los textos e iconos legibles sobre fondos oscuros (`#0B1D3A`, `#163A63`, `#2E2A28`, `#5B3A2B`) deben ir exclusivamente en **Aged Parchment (`#E7DCCF`)**, logrando contraste **AAA (7.45:1 a 12.42:1)**.
- **Checklist de Lanzamiento en 48 horas:**
  1. Confirma tu nombre elegido (por defecto **SIGILUM**).
  2. Corre el **Prompt 1** y **Prompt 2** de [03_NANO_BANANA_PROMPTS.md](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/03_NANO_BANANA_PROMPTS.md) adjuntando [assets/paleta-referencia.png](file:///c:/Users/sergi/OneDrive/Documents/CODING/PROTOTIPOS%20DE%20LA%20IMAGINACION/ARCANE%20CODEX/SHAPE_IDENTITY/assets/paleta-referencia.png).
  3. Usa tu logo generado + paleta como referencias múltiples para sacar el **Avatar (`Prompt 3`)**, la **Mesa de Singles (`Prompt 5`)** y la **Plantilla de Torneos (`Prompt 7`)**.
