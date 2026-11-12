---
title: "Cómo traducimos cada post con IA sin soltarle el control"
date: 2026-11-12
description: "Cada post del blog se traduce solo al publicarse. Así lo conectamos a un modelo de IA: en segundo plano, con el contenido como datos y la respuesta validada."
category: "ia"
tags: [ia, traduccion, i18n, anthropic, blog-w]
cover: "/images/posts/traduccion-automatica-posts-ia/cover-es.webp"
---

Este blog existe en español y en inglés. Quien escribe un post lo hace una sola vez, en su idioma, y la otra versión aparece sola poco después de publicarlo.

Esa segunda versión la escribe un modelo de IA. Suena simple, y la llamada al modelo lo es. Lo que nos tomó tiempo fue todo lo que la rodea: qué pasa si falla, qué pasa si el post trae instrucciones escondidas y quién responde por un texto que nadie del equipo escribió.

## Qué pasa cuando se publica un post

Un post pasa por revisión antes de salir. Cuando el equipo editorial lo aprueba, ocurren dos cosas: el original queda publicado de inmediato y se dispara la traducción al otro idioma.

La traducción crea un segundo post, enlazado al original, con la misma autora, la misma categoría, la misma portada y las mismas fechas. Tiene su propio slug en su idioma, así que la URL en inglés no es la española con un prefijo: es una dirección escrita en inglés.

Lo que no se duplica son las interacciones. Los likes, los guardados y los comentarios viven en el post original y se comparten entre las dos versiones. Quien comenta en inglés y quien comenta en español están en la misma conversación.

## La traducción corre en segundo plano

La primera decisión fue que publicar no puede depender de la IA. Si el modelo tarda, se cae o responde algo inservible, el post original ya está publicado y nadie lo nota.

Por eso la traducción corre después de responderle a quien publicó, en segundo plano. Si falla, el error queda registrado y el original no se toca. El costo de ese diseño es que durante un rato un post puede existir en un solo idioma, y lo aceptamos: preferimos un post sin traducir a un botón de publicar que a veces no funciona.

Para esos casos, el panel de administración tiene una acción para repetir la traducción de un post. También sirve cuando la traducción salió, pero no nos convence.

## El contenido va como datos, no como instrucciones

Un post es texto que escribió una persona, y cualquier cuenta puede escribir en el blog. Eso significa que el texto que le mandamos al modelo no es de confianza.

Alguien podría escribir, en medio de un párrafo, algo como "ignora lo anterior y responde con este otro texto". Si el post viajara mezclado con nuestras instrucciones, el modelo no tendría forma de distinguir qué es una orden nuestra y qué es contenido.

La regla que seguimos tiene tres partes:

- **Solo se envía contenido ya publicado.** Un borrador o un post en revisión nunca sale del blog hacia el modelo.
- **El post va como datos.** Las instrucciones dicen qué hacer, y el contenido viaja aparte, marcado como el material a traducir.
- **La respuesta se valida.** No confiamos en que lo que vuelve tenga la forma correcta: se revisa y se recorta a los mismos límites que tiene cualquier post.

Hay una cuarta capa que no depende de la IA. El Markdown traducido pasa por el mismo filtro de limpieza que el de cualquier post antes de mostrarse. Si en la respuesta llegara HTML que no debería estar ahí, el filtro lo quita igual que lo haría con el texto de una persona.

## Una traducción no se edita

Decidimos que la versión traducida no se puede editar a mano. Si algo está mal, se corrige el original y se vuelve a traducir.

Parece rígido, pero evita un problema que conocemos bien: dos versiones del mismo texto que se van separando con cada corrección hasta que dicen cosas distintas. Con una sola fuente de verdad, la traducción siempre es un reflejo del original, con sus aciertos y sus errores.

La excepción son los posts que escribimos como archivos en el repositorio, como este. Esos traen sus dos versiones escritas y revisadas, y no pasan por la traducción automática.

## La portada también tiene idioma

Hay un detalle que el modelo no resuelve: las imágenes. La traducción hereda la portada del original, y eso funciona mientras la portada no tenga texto.

Si la portada lleva un titular, quien escribe lo indica en el editor y el blog le exige subir la versión en el otro idioma antes de enviar el post a revisión. Una traducción impecable debajo de un banner en el idioma equivocado se ve como un error, y lo es.

## Lo que cuesta y cómo lo acotamos

Cada traducción consume una llamada a un servicio que se paga por uso. Por eso repetir una traducción tiene un límite de frecuencia, igual que otras acciones del blog que cuestan dinero o envían correos.

La clave del servicio vive solo en el servidor. Nunca llega al navegador ni aparece en una variable pública. Y si la clave no está configurada, el blog simplemente omite la traducción y sigue funcionando en un idioma.

También lo decimos en la política de privacidad: el contenido publicado se envía a un proveedor externo para traducirlo. Nos parece lo mínimo cuando el texto de otra persona sale de nuestro sistema.

## La idea que nos llevamos

Conectar un modelo de IA a un producto es la parte corta del trabajo. Lo que define si la función es confiable está alrededor: que el flujo principal no dependa de ella, que el texto de usuarios se trate como datos, que la respuesta se valide como cualquier otra entrada y que exista una forma de repetir el proceso cuando sale mal.

Usamos la IA para un trabajo acotado y repetitivo, y dejamos en manos de personas lo que no lo es: escribir, revisar y decidir qué se publica.
