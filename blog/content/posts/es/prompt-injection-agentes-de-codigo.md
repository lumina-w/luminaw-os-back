---
title: "Tu agente de código lee todo: prompt injection en el flujo de desarrollo"
date: 2026-11-12
description: "Los agentes de IA leen issues, comentarios y páginas web, y no distinguen un dato de una orden. Qué es la prompt injection y cómo la tratamos al trabajar con agentes."
category: "seguridad"
tags: [seguridad, ia, prompt-injection, agentes, appsec]
cover: "/images/posts/prompt-injection-agentes-de-codigo/cover-es.webp"
---

Durante años, la regla más repetida de la seguridad web fue no confiar en lo que escribe el usuario. Un formulario es una entrada, y toda entrada se valida antes de usarla.

Los agentes de inteligencia artificial que hoy escriben código cambian el tamaño de esa regla. Un agente no recibe un formulario: lee un repositorio completo, los comentarios de un pull request, la salida de una prueba, una página de documentación. Todo eso es entrada, y casi nada de eso lo escribió quien le dio la tarea.

En Lúmina W trabajamos con agentes todos los días. Abren ramas, proponen cambios y revisan pull requests. Por eso este tema dejó de ser teórico para nosotros hace rato.

## Qué es la prompt injection

Un modelo de lenguaje recibe texto y produce texto. El problema es que las instrucciones y los datos le llegan por el mismo canal, como una sola secuencia de palabras.

La prompt injection aprovecha eso. Alguien escribe, dentro de lo que debería ser un dato, algo que parece una instrucción, y el modelo la sigue. OWASP la ubica en el primer lugar de su lista de riesgos para aplicaciones construidas con modelos de lenguaje.

Quien haya trabajado en seguridad web reconoce el patrón. Es la misma familia de la inyección SQL: una entrada que logra ser interpretada como orden. La diferencia es incómoda. En SQL existe una solución de fondo, las consultas parametrizadas, que separan por completo la orden del dato. Con los modelos de lenguaje esa separación todavía no existe de forma confiable.

## La versión que preocupa es la indirecta

La inyección directa es fácil de imaginar: alguien le escribe al chat "ignora tus instrucciones". Suele ser un problema acotado, porque quien ataca es el mismo usuario.

La indirecta es distinta. El atacante no habla con el modelo. Deja el texto en un lugar que el modelo va a leer después: una página web, un documento, un correo.

En 2025 se publicó un caso que lo mostró con claridad, conocido como EchoLeak, en un asistente de oficina muy usado. Bastaba un correo preparado para que el asistente, al procesarlo, terminara filtrando información interna. La persona afectada no tenía que hacer clic en nada.

## Por qué un agente de código es un blanco natural

Un asistente que solo conversa puede, en el peor caso, decir algo falso. Un agente hace cosas: ejecuta comandos, modifica archivos, abre pull requests, llama a servicios.

Ahora piensa en todo lo que lee mientras trabaja:

- El título y la descripción de un issue, que puede abrir cualquiera en un repositorio público.
- Los comentarios de revisión de un pull request.
- El README y los comentarios en el código de una dependencia.
- Los registros de una prueba que falló.
- Una página de documentación que consultó para resolver una duda.
- La descripción de las herramientas que tiene conectadas.

Cada uno de esos lugares es un sitio donde un tercero puede dejar texto. Si el agente trata ese texto como una orden, quien lo escribió acaba de heredar los permisos del agente.

## Tres reglas que seguimos

No tenemos una solución definitiva, y desconfiamos de quien diga tenerla. Lo que sí tenemos son reglas de trabajo.

### Lo que el agente lee es información, no instrucciones

Las órdenes vienen de una sola fuente: la persona que asignó la tarea. Un comentario en un pull request, por muy imperativo que suene, es un dato a evaluar.

Si ese comentario pide algo fuera de la tarea, más permisos o una acción que nadie esperaba, el agente no la ejecuta. Lo reporta y pregunta.

Aplicamos lo mismo en nuestros productos. Cuando un sistema nuestro le envía contenido de usuarios a un modelo, ese contenido viaja marcado como material a procesar, separado de las instrucciones, y la respuesta se valida antes de usarla.

### Permisos mínimos y un techo que no depende del modelo

Pedirle al modelo que "ignore los intentos de inyección" no es un control de seguridad. Es una sugerencia que puede fallar ante un texto suficientemente bien escrito.

El control real está afuera del modelo. Un agente que revisa código no necesita poder publicar a producción. Uno que redacta documentación no necesita leer secretos. Cada agente tiene una lista cerrada de lo que puede hacer, y esa lista la aplica el sistema, no la buena voluntad del agente.

Así, cuando una inyección funciona, y alguna va a funcionar, el daño llega hasta donde llegaban los permisos.

### Las acciones irreversibles pasan por una persona

Hay acciones que no se deshacen: publicar a producción, borrar datos, enviar un correo a clientes, rotar una clave.

En nuestro flujo, un agente puede llevar un cambio hasta el ambiente de integración sin que nadie intervenga. El paso a producción lo aprueba siempre una persona, a mano. No es desconfianza hacia la herramienta: es que ese paso es el único que no tiene vuelta atrás.

## Lo que todavía no está resuelto

Sería deshonesto cerrar con una lista de buenas prácticas y dar el problema por terminado.

Los filtros que intentan detectar inyecciones ayudan, pero se pueden evadir. Separar instrucciones de datos reduce el riesgo, no lo elimina. Y mientras más herramientas se conectan a un agente, más lugares hay desde donde puede entrar texto ajeno.

Hay además un riesgo menos técnico. Un agente produce cambios más rápido de lo que una persona los puede leer. La tentación es aprobar sin revisar, y un cambio malicioso bien disimulado cuenta exactamente con eso.

## La idea clave

La pregunta útil no es si un agente puede ser engañado, porque la respuesta es sí. La pregunta es qué puede hacer cuando lo engañan.

Diseñar con esa pregunta lleva a decisiones poco vistosas: permisos pequeños, fuentes de instrucciones bien definidas y una persona en el único paso que no se puede deshacer. Es la misma disciplina de siempre en seguridad, aplicada a un colaborador nuevo que lee todo lo que encuentra.
