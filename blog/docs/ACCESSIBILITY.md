# Accesibilidad

> Última actualización: 2026-10-01

Qué está implementado, cómo se verificó y qué falta. El objetivo es WCAG 2.1 AA.
Los tokens de color y el foco están en [`DESIGN.md`](../DESIGN.md).

## Implementado

- **Saltar al contenido.** El primer elemento del `<body>` es un enlace
  (`.skip-link`) que solo se ve al recibir foco y lleva a `#main-content`. El
  `<main>` tiene `tabIndex={-1}` para recibir el foco programático.
- **Estructura.** `<html lang>` toma el idioma activo (`es` o `en`). Hay
  landmarks (`header`, `nav` con etiqueta, `main` y `footer`) y un solo `h1` por
  página, con encabezados jerárquicos.
- **Menús con teclado.** El hook `useMenu` da a los menús desplegables el patrón
  "menu button": al abrir enfoca la primera opción, las flechas, Inicio y Fin
  mueven el foco, Esc cierra y devuelve el foco al botón, y Tab o un clic fuera
  cierran. Lo usan el menú de cuenta del nav y el de compartir del artículo.
- **Diálogo de confirmación.** `ConfirmDialog` usa `role="alertdialog"` con
  `aria-modal`, título y mensaje enlazados, cierra con Esc y mantiene el foco
  dentro (Tab da la vuelta entre sus botones).
- **Regiones `aria-live`.** El aviso del artículo (`Toast`), la búsqueda del nav,
  `/search` y el formulario de la newsletter anuncian sus cambios con
  `role="status"`. Los errores de formulario usan `role="alert"`.
- **Estados y nombres.** `aria-pressed` en like, guardar y vistas, `aria-label`
  en botones de solo icono, `role="dialog"` en la búsqueda.
- **Imágenes y formularios.** Texto alternativo en las imágenes, `<label>` en los
  campos y `<time>` en las fechas.
- **Movimiento.** Las animaciones propias (carga entre rutas, resultados de
  búsqueda, menú de selección, transiciones de botones) se desactivan con
  `prefers-reduced-motion: reduce`.
- **Foco visible** en todos los controles (`outline: 2px solid var(--accent-link)`).

## Cómo se verificó

Con axe-core sobre las páginas principales: 0 violaciones, salvo las dos
pendientes de abajo (contraste y enlaces distinguidos solo por color). Los
contrastes se calcularon con la fórmula de WCAG sobre los tokens de
`src/styles/globals.css`. No hay una suite de accesibilidad automatizada en CI.

## Pendientes que requieren decisión de la dueña

Estos puntos cambian el diseño, que se porta al pixel del handoff, así que no se
tocaron sin su decisión.

### Contraste de texto (WCAG 1.4.3, mínimo 4,5:1)

No pasan:

| Texto | Fondo | Contraste |
|---|---|---|
| `--text-faint` `#8a8e95` | `#fafafa` | 3,15 |
| `--text-faint` `#8a8e95` | `#ffffff` | 3,29 |
| `--accent-link` `#1e90ff` | `#fafafa` | 3,10 |
| `--brand-blue` `#407bff` | `#fafafa` | 3,66 |
| `--brand-blue` `#407bff` | `#ffffff` | 3,82 |
| Blanco | `--brand-blue` `#407bff` | 3,82 |
| `--text-faint` oscuro `#6b7280` | `#1b1f28` | 3,41 |

Pasan: `--text-primary` (18,3), `--text-muted` (6,15) y
`--text-on-dark-muted` (6,68).

### Contraste de componentes (WCAG 1.4.11, mínimo 3:1)

Los bordes `--border-base` `#e6e6e8` sobre `#fafafa` dan 1,19. Es un rasgo del
sistema ("bordes de 1px como jerarquía"), pero los bordes que delimitan campos de
formulario deberían llegar a 3:1.

### Enlaces dentro de texto

Los enlaces de `.field__hint`, `.product-list__more` y `.auth__foot` se
distinguen del texto que los rodea solo por el color (WCAG 1.4.1). Falta un
subrayado u otra pista.

### Video con autoplay

Los `<video>` del Markdown con `autoPlay` no respetan `prefers-reduced-motion`.
Hoy solo los usa el post de TerraCore.

### Campos sin `aria-invalid`

Los campos de formulario no marcan `aria-invalid` ni enlazan el mensaje de error
con `aria-describedby`; el error se anuncia con `role="alert"` en el bloque del
formulario.

## Checklist para un componente nuevo

- Se puede usar solo con teclado y el foco siempre es visible.
- Un menú desplegable usa `useMenu`; un modal atrapa el foco y cierra con Esc
  (reutiliza `ConfirmDialog` si es una confirmación).
- Los botones de solo icono tienen `aria-label`; los estados llevan
  `aria-pressed`, `aria-expanded` o `aria-current` según corresponda.
- Los cambios que aparecen sin navegar (avisos, resultados) van en una región
  `aria-live`.
- Los textos nuevos (incluido `aria-label`) van en los dos diccionarios
  ([`I18N.md`](I18N.md)).
- Los colores de texto cumplen 4,5:1 contra su fondo; los de componentes, 3:1.
  No uses el color como única pista.
- Imágenes con `alt` descriptivo (o vacío si son decorativas), campos con
  `<label>` y fechas en `<time>`.
- Animaciones dentro de un bloque `prefers-reduced-motion`.
- Un `h1` por página y sin saltos de nivel.
