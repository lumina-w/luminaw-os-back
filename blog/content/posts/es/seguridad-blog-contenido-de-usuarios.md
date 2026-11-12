---
title: "Un blog donde cualquiera escribe: lo que protegemos antes de publicar"
date: 2026-11-12
description: "Markdown limpio, comentarios moderados, imágenes verificadas por sus bytes y límites que fallan cerrados: la seguridad de un blog abierto a su comunidad."
category: "seguridad"
tags: [seguridad, appsec, markdown, csp, blog-w]
cover: "/images/posts/seguridad-blog-contenido-de-usuarios/cover-es.webp"
---

Un blog de una sola autora tiene un modelo de seguridad sencillo: quien escribe es de confianza. El nuestro no funciona así. Cualquier persona puede crear una cuenta, escribir un post, comentar y subir imágenes.

En el momento en que se abre esa puerta, todo lo que entra deja de ser de confianza: el texto, los archivos, los enlaces y hasta la cantidad de veces que alguien intenta algo. Estas son las decisiones que tomamos para que el blog pueda ser abierto sin ser ingenuo.

## El texto de un post no es de confianza

Los posts se escriben en Markdown, y Markdown permite mezclar HTML. Ahí está el riesgo clásico: un post que incluye un script y lo ejecuta en el navegador de quien lo lee.

Por eso el contenido de cada post pasa por un filtro de limpieza antes de mostrarse. El filtro trabaja con una lista de lo permitido, no de lo prohibido: lo que no está en la lista se elimina. A la lista por defecto solo le agregamos lo necesario para incrustar video.

Esa lista no se amplía por comodidad. Cada etiqueta nueva es una superficie nueva, así que la regla interna es que no se toca sin un motivo concreto.

Los comentarios son más estrictos todavía: aceptan un Markdown ligero y nada de HTML.

## Un post no se publica solo

La segunda defensa no es técnica. Ningún post de la comunidad sale directo: queda en revisión y una persona del equipo editorial lo aprueba o lo devuelve con una nota.

Editar un post ya publicado lo devuelve a revisión. De otro modo bastaría con publicar algo inofensivo y cambiarlo después.

## Comentarios que esperan revisión

Los comentarios sí se publican al instante, porque una conversación con demoras no es una conversación. Pero pasan por una moderación automática que retiene los que traen términos bloqueados o demasiados enlaces, la firma habitual del spam.

Un comentario retenido solo lo ven su autora, con una etiqueta que dice que está en revisión, y el equipo. Nadie más puede verlo ni responderle hasta que se apruebe.

## Las imágenes se identifican por sus bytes

Subir una imagen parece inofensivo hasta que el archivo no es lo que dice ser. El nombre termina en `.png` y el navegador envía un tipo de contenido, pero ambos datos los controla quien sube el archivo.

El blog no confía en ninguno de los dos. Lee los primeros bytes del archivo y decide el tipo por lo que realmente contiene. Solo acepta JPG, PNG, WebP y GIF. Los SVG quedan fuera a propósito: son imágenes que pueden llevar scripts adentro.

Además, toda subida exige sesión y pasa por una sola ruta del servidor. La clave que permite escribir en el almacenamiento nunca llega al navegador.

## Límites que fallan cerrados

Toda acción que envía un correo, acepta una contraseña o escribe contenido tiene un límite de frecuencia: registrarse, iniciar sesión, pedir un cambio de contraseña, comentar, subir imágenes.

Lo interesante es qué pasa cuando el propio limitador falla. Hay dos respuestas posibles y elegimos las dos, según la acción:

- **Fallar cerrado:** si el limitador no responde, las acciones sobre credenciales y tokens se bloquean. Alguien que logre tumbarlo no debe ganar intentos infinitos contra una contraseña.
- **Fallar abierto:** las acciones cotidianas, como dar like o comentar, siguen funcionando. Un problema en el limitador no puede tumbar el sitio entero.

El inicio de sesión tiene además un bloqueo temporal de la cuenta después de varios intentos fallidos.

## Tokens que no sirven si se filtran

Los enlaces para verificar el correo, restablecer la contraseña o aceptar una invitación llevan un token. En la base de datos no guardamos ese token, sino su hash.

El token real solo viaja en el enlace que llega al correo. Si alguien leyera esa tabla, no podría usar lo que encuentra para activar una cuenta ni para cambiar una contraseña.

Las contraseñas siguen la misma lógica, con un algoritmo de hash diseñado para ser lento. Y cambiar la contraseña cierra todas las sesiones abiertas de esa cuenta.

## Los permisos se leen de la base

La sesión viaja en un token firmado, pero no decidimos con él quién es administradora ni quién es dueña de un post. Esos permisos se consultan en la base de datos en cada petición.

La razón es práctica: un token dice lo que era cierto cuando se emitió. Si una cuenta se suspende o cambia su contraseña, ese token viejo deja de valer aunque todavía no haya expirado.

## El navegador también ayuda

Varias defensas viven en las cabeceras que el servidor envía con cada página:

- **Política de contenido con nonce:** cada respuesta lleva un código de un solo uso, y solo los scripts que lo traen se ejecutan. Si un script ajeno llegara a colarse en la página, el navegador no lo corre.
- **Sin marcos:** el blog no se puede incrustar dentro de otro sitio, lo que corta los ataques que engañan con clics.
- **Verificación de origen:** las peticiones que modifican datos se rechazan si vienen de otro sitio.
- **Scripts de terceros con consentimiento:** la analítica no se carga hasta que la persona acepta las cookies.

## La idea clave

Ninguna de estas medidas es exótica. Lo que las hace funcionar es aplicarlas siempre, como reglas del proyecto y no como parches: todo texto de usuario se limpia, todo archivo se verifica, toda acción sensible tiene límite y todo permiso se consulta en la fuente.

Si encuentras una vulnerabilidad en el blog, escríbenos a contact@luminaw.co antes de publicarla. Preferimos corregirla contigo.
