---
title: "Un blog en dos idiomas: rutas, slugs y lo que no se traduce"
date: 2026-11-12
description: "Direcciones escritas en cada idioma, un slug por versión y likes compartidos: las decisiones técnicas detrás de servir Blog W en español e inglés."
category: "desarrollo"
tags: [i18n, nextjs, seo, hreflang, blog-w]
cover: "/images/posts/blog-en-dos-idiomas-rutas-y-slugs/cover-es.webp"
---

Poner un sitio en dos idiomas parece un trabajo de traducción: se pasan los textos al inglés y listo. Cuando lo hicimos con este blog, los textos fueron lo de menos.

Las preguntas difíciles fueron otras. Cómo se llama la dirección de una página en cada idioma, qué idioma se le muestra a alguien que llega por primera vez y qué partes de un post no deberían traducirse nunca.

## Las direcciones también se traducen

La salida fácil es poner un prefijo: `/es/posts/mi-post` y `/en/posts/mi-post`. Funciona, pero deja direcciones a medias, con palabras en inglés dentro de un sitio en español.

Decidimos que cada idioma tuviera la dirección completa en su idioma:

| Página | Español | Inglés |
|---|---|---|
| Artículo | `/articulos/mi-post` | `/en/posts/my-post` |
| Categoría | `/categoria/producto` | `/en/category/product` |
| Perfil | `/perfil/wavival` | `/en/profile/wavival` |
| Productos | `/productos` | `/en/products` |

El español no lleva prefijo porque es el idioma de origen del blog. El inglés vive bajo `/en`.

## Una sola página por dentro

Que haya dos direcciones no significa que haya dos páginas. En el código, cada pantalla existe una sola vez, con un nombre interno en inglés.

Lo que hace el trabajo es una capa que se ejecuta antes de cada página. Recibe lo que escribió el navegador, lo convierte a la ruta interna y le pasa a la página el idioma que le corresponde. La persona ve `/articulos/mi-post`, y por dentro se atiende la misma pantalla que atiende `/en/posts/my-post`.

Esa separación trae una regla para quien programa: en el código las rutas se escriben siempre en su forma interna, y se traducen en el último momento, al pintar un enlace. Así nadie tiene que acordarse de cómo se llama una sección en cada idioma. Hay un solo mapa, en un solo archivo.

## Cada post tiene su slug en su idioma

El slug es la parte de la dirección que identifica un post. El post de bienvenida vive en `/articulos/bienvenida` y en `/en/posts/welcome`.

Para lograrlo, cada versión de un post es su propio registro, con su idioma y su slug, enlazada a la versión original. El slug es único dentro de su idioma, no en todo el blog, así que un post en español y otro en inglés pueden usar la misma palabra sin chocar.

Hay una consecuencia que no es obvia: el selector de idioma no puede limitarse a cambiar el prefijo de la dirección, porque el slug de la otra versión es distinto. Cada post declara cuál es su dirección en el otro idioma, y el selector usa ese dato.

## Lo que no se duplica

Si cada versión es un registro aparte, los likes también podrían partirse en dos. Un post tendría 40 en español y 12 en inglés, y dos hilos de comentarios que no se ven entre sí.

Decidimos que no. Los likes, los guardados y los comentarios pertenecen al post original, y las dos versiones los comparten. Cuando alguien da like desde la versión en inglés, el sistema resuelve cuál es el original y lo guarda ahí.

Para nosotros un post es una sola idea escrita dos veces, no dos posts.

## Adivinar el idioma sin estorbar

En la primera visita, si el navegador de la persona pide un idioma distinto al de la dirección que abrió, el blog la lleva a la versión equivalente. Esa preferencia se guarda, y desde ahí manda lo que la persona elija con el selector de idioma.

Esa redirección tiene excepciones importantes. No aplica a los buscadores ni a las vistas previas que generan las aplicaciones de mensajería cuando alguien comparte un enlace.

La razón es que una dirección compartida debe mostrar siempre lo mismo. Si alguien envía el enlace de un post en español, la vista previa tiene que ser la de ese post, sin importar en qué idioma esté configurado el servidor que la genera.

## Los textos se comprueban al compilar

Los textos de la interfaz viven en dos diccionarios, uno por idioma. El español es la fuente de verdad, y el diccionario en inglés está obligado a tener exactamente las mismas claves.

Esa obligación no depende de la memoria de nadie. Si se agrega un texto en español y se olvida en inglés, el proyecto no compila. Un botón sin traducir no llega a producción, porque no pasa de la máquina de quien lo escribió.

Lo mismo aplica a lo que no se ve en pantalla: los correos, las notificaciones y los mensajes de error salen en el idioma de cada cuenta.

## Decirles a los buscadores qué es qué

Dos versiones del mismo contenido pueden parecerle contenido duplicado a un buscador. Para evitarlo, cada página declara su dirección canónica en su propio idioma y anuncia dónde está su versión en el otro.

El mapa del sitio lista cada página una vez por idioma, y hay un feed por idioma. Así, quien busca en inglés encuentra la versión en inglés, y quien busca en español, la española.

## La idea clave

Internacionalizar no es traducir cadenas de texto. Es decidir qué cosas son la misma en los dos idiomas y cuáles son distintas.

En este blog, la página, las interacciones y la identidad del post son una sola. La dirección, el slug, los textos y el banner son dos. Trazar esa línea al comienzo nos ahorró rehacer media aplicación después.
