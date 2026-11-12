---
title: "Bordes de 1 px y cero sombras: el sistema de diseño de Blog W"
date: 2026-11-12
description: "Por qué este blog no usa sombras, casi no redondea esquinas y reserva el azul para la acción: las reglas del sistema de diseño de Blog W."
category: "diseno"
tags: [diseno, design-system, tipografia, accesibilidad, blog-w]
cover: "/images/posts/sistema-de-diseno-blog-w/cover-es.webp"
---

Hay una forma rápida de saber si un producto tiene sistema de diseño: mirar qué se repite. En este blog se repiten tres cosas, y ninguna es un adorno. Una línea de 1 px, una esquina casi cuadrada y un azul que solo aparece donde se puede hacer clic.

Diseñar un blog suena a escoger una plantilla. A nosotros nos interesaba lo contrario: un conjunto pequeño de reglas que pudiéramos explicar y sostener cuando el blog creciera más allá de las pantallas que dibujamos al comienzo.

## Sobrio, casi cuadrado, editorial

Esas tres palabras son la dirección del sistema, y cada una descarta cosas.

**Sobrio** descarta lo decorativo. **Casi cuadrado** descarta las esquinas muy redondeadas que hacen que todo parezca una aplicación móvil. **Editorial** pone el texto en el centro: el blog existe para leerse, y la interfaz debe retirarse cuando alguien está leyendo.

## La jerarquía se dibuja con bordes

La decisión más visible es que no hay sombras. Ninguna.

Las sombras se usan para decir "esto está encima de aquello". Nosotros lo decimos con bordes de 1 px. Una tarjeta, un formulario o un menú se separan del fondo con una línea, no con un degradado difuso.

Hay dos pesos de borde. Uno claro, para delimitar sin llamar la atención, y uno oscuro, del mismo color que el texto, para los separadores que estructuran una página como lo haría una regla en un periódico.

Los radios siguen la misma idea: 0, 2 o 4 píxeles. El círculo completo existe para una sola cosa, los avatares, porque una cara sí es redonda.

## El azul es solo acción

El azul de la marca tiene un trabajo: señalar lo que se puede hacer. Botones principales, enlaces, el foco del teclado, la barra de progreso de lectura.

No lo usamos para decorar un título ni para rellenar un fondo porque sí. Cuando un color aparece en todas partes, deja de significar algo. Al reservarlo, quien llega a una página nueva encuentra la acción principal sin buscarla.

El resto de la paleta es deliberadamente corta: un fondo casi blanco, blanco para las tarjetas, un gris suave para los estados de reposo y tres niveles de texto, del principal al de los metadatos.

El oscuro de la marca enmarca la página. La navegación y el pie siempre van sobre ese fondo, y también los bloques de código y la franja de la newsletter. Todo lo demás es claro.

## Dos tipografías y una voz en mayúsculas

Usamos dos familias. Una para los títulos, con peso alto y las letras ligeramente apretadas, que da el tono editorial. Otra para el cuerpo, pensada para leerse en párrafos largos.

Hay una tercera voz que no es una familia nueva, sino la fuente monoespaciada del sistema: en mayúsculas y con las letras separadas, para los metadatos. Fechas, categorías, tiempos de lectura. Es la manera de decir "esto es un dato, no una frase".

Los tamaños de los títulos no son fijos. Crecen con el ancho de la pantalla entre un mínimo y un máximo, así que no necesitamos una lista de saltos para cada dispositivo.

## El único adorno es geométrico

El sistema se permite un elemento decorativo: las portadas. Son composiciones de figuras angulares y planas, un eco del logo.

Un post sin imagen propia no queda con un hueco gris. Recibe una portada generada a partir de su categoría y de su dirección: un post de seguridad puede llevar un candado o un escudo, uno de desarrollo un esquema o unas ramas. La misma entrada produce siempre la misma portada, así que un post no cambia de cara entre visitas.

Los banners que sí diseñamos para cada post siguen esa gramática: fondo oscuro, figuras planas que simulan el producto del que se habla y un titular corto.

## Lo que el diseño no dibujó

El diseño original cubría las pantallas principales: el inicio, el artículo, las categorías. El blog necesitó muchas más: iniciar sesión, el editor, la cuenta, las notificaciones, el panel de administración.

No las diseñamos una por una. Las armamos con las mismas piezas que ya existían: el botón principal y el secundario, el campo de texto, la etiqueta, el aviso, el panel.

Esa es la prueba real de un sistema. Si para construir una pantalla nueva hay que inventar un componente, al sistema le falta algo. Si alcanza con combinar lo que hay, está haciendo su trabajo. Las piezas que el diseño no traía, como la paginación o el diálogo de confirmación, salieron de las primitivas existentes.

## Diseñar también es que funcione sin ratón

Una parte del sistema no se ve en una captura de pantalla. El foco del teclado siempre es visible, con un contorno del mismo azul de acción. Los menús se recorren con las flechas y se cierran con Esc. Hay un enlace para saltar directo al contenido, que solo aparece al navegar con teclado.

Las animaciones son pocas y se desactivan si la persona pidió a su sistema reducir el movimiento. Y los cambios que ocurren sin recargar la página, como un aviso o los resultados de una búsqueda, se anuncian a los lectores de pantalla.

## La idea clave

Un sistema de diseño no es una biblioteca de componentes bonitos. Es una lista corta de decisiones que se pueden decir en una frase: los bordes ordenan, el azul actúa, el texto manda.

Cuando una pantalla nueva respeta esas tres frases, se siente parte del blog aunque nadie la haya dibujado antes.
