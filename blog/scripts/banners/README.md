# Generador de banners

> Última actualización: 2026-10-01

Genera `cover-es.webp` y `cover-en.webp` (1200 x 630, WebP, hasta 150 KB) de un
post con el estándar del blog. Lo usa Claude (tarea semanal de posts); el
estándar completo está en `docs/CONTENT.md`.

```bash
node scripts/banners/generate.mjs scripts/banners/specs/<slug>.json
```

Escribe en `public/images/posts/<slug>/`. Necesita `sharp` (ya es dependencia) y
un Chromium (`CHROME_PATH`, o `/opt/pw-browsers/chromium-*`) con `playwright-core`.

## Qué se escribe por post

1. **`art/<slug>.svg`**: el arte del lado derecho, `<svg viewBox="0 0 560 630">`.
   Solo figuras geométricas angulares, planas y sin sombras que simulan el
   producto del que habla el post (panel con indicadores, pila de artículos,
   navegador y terminal...). Parte de `art/terracore.svg`, `art/bienvenida.svg` o
   `art/portal-olvidado-pentesting-dockerlabs.svg` y conserva la cuadrícula de
   fondo (`<g stroke="rgba(255,255,255,0.09)">`).
   Paleta: `#1b1f28` (fondo), `#407bff` (acento), `#1b4ebf`, `#dee9ff`, blanco y
   grises neutros.
2. **`specs/<slug>.json`**: slug del original, ruta del arte y, por idioma, la
   etiqueta de categoría en mayúsculas y el titular (hasta 6 palabras, sin
   párrafos):

```json
{
  "slug": "mi-post",
  "art": "scripts/banners/art/mi-post.svg",
  "es": { "chip": "PRODUCTO", "title": "Titular corto en español" },
  "en": { "chip": "PRODUCT", "title": "Short headline in English" }
}
```

La composición es la misma en los dos idiomas: solo cambia el texto (Inter
ExtraBold, ~68 px, a la izquierda, con la marca de Lúmina W abajo). Revisa las
imágenes resultantes antes de commitearlas: el titular debe quedar dentro de
la zona segura y el arte no puede tapar el texto.
