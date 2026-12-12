---
title: "Offline-first en tres productos: la misma idea, tres decisiones distintas"
date: 2026-11-12
description: "TerraCore, OKroot y Kairo funcionan sin conexión, pero cada uno resuelve los conflictos a su manera. Lo que aprendimos al repetir la misma idea tres veces."
category: "desarrollo"
tags: [offline-first, local-first, pwa, sincronizacion, arquitectura]
cover: "/images/posts/offline-first-en-tres-productos/cover-es.webp"
---

Hay una conversación que crece en la industria con el nombre de local-first: aplicaciones donde los datos viven primero en el dispositivo y la red es un extra, no un requisito. Se suele presentar como una idea nueva.

Para nosotros nunca fue una tendencia. Fue una condición del terreno. Nuestros tres productos se usan justo donde la conexión falla: un potrero, un supermercado, un gimnasio.

Hemos construido la misma idea tres veces, y las tres salieron distintas. Este post compara las decisiones y explica por qué no hay una receta única.

## Tres lugares sin señal

**[TerraCore](https://terracoreapp.co)** es gestión agroindustrial. Quien registra una vacuna a las seis de la mañana en una finca no tiene señal y no puede esperar a tenerla.

**[OKroot](https://okroot.co)** es nutrición para condiciones específicas. El diario de comidas se llena en una cocina o en un pasillo de supermercado, lugares famosos por su mala cobertura.

**[Kairo](https://kairo.co)** es seguimiento de hábitos y todavía está en construcción. Un hábito se registra en el gimnasio, en el transporte o de noche con el teléfono en modo avión.

En los tres casos, una pantalla que dice "sin conexión" en el momento de registrar significa un dato perdido. Y un dato perdido es una persona que deja de confiar en la aplicación.

## Lo que se repite en los tres

Hay una base común, y es la parte fácil.

Los datos viven en una base local dentro del navegador. Cada pantalla lee de ahí, no del servidor, así que abre igual con red o sin ella.

Cada cambio se guarda en el dispositivo y entra a una cola de salida. Cuando vuelve la conexión, la cola se envía al servidor.

Y cada operación lleva un identificador que genera el propio dispositivo. Ese detalle es el que más problemas evita. Si un envío se corta a la mitad y se repite, el servidor reconoce el identificador y no crea el registro dos veces. Una operación que se puede repetir sin efectos secundarios se llama idempotente, y sin eso la sincronización es una fábrica de duplicados.

Guardar localmente y enviar después es lo sencillo. Lo difícil empieza cuando dos dispositivos cambian lo mismo sin haberse visto.

## Tres formas de resolver un conflicto

Aquí es donde los productos se separan, porque los datos de cada uno se comportan distinto.

| Producto | Quién edita lo mismo | Cómo se resuelve |
|---|---|---|
| TerraCore | Varias personas de una misma operación | Versión por registro; un cambio viejo no pisa uno nuevo |
| OKroot | Una persona, casi siempre agregando | Operaciones encoladas que se aplican una sola vez |
| Kairo | Una persona en dos dispositivos | Gana el cambio más reciente y se muestra el que perdió |

### TerraCore: varias personas, el mismo inventario

En una finca, el mayordomo y la administradora pueden editar el mismo registro el mismo día sin conexión. Aquí no sirve que gane el último en sincronizar, porque borraría el trabajo de otra persona.

Cada registro lleva un número de versión. Si un cambio llega construido sobre una versión vieja, el servidor no lo aplica y lo devuelve como conflicto.

El inventario tiene un trato especial. Los ajustes no viajan como el valor final, sino como una diferencia: restar 10, sumar 25. Así dos ajustes hechos por separado se combinan en vez de pisarse.

### OKroot: casi todo es agregar

En OKroot casi nadie edita lo que ya existe. La persona agrega: una comida, un escaneo, una receta favorita, un producto a la lista de compras.

Cuando todo es agregar, los conflictos casi desaparecen. El problema que queda es no duplicar. Por eso cada operación pendiente tiene su identificador, se envía por lotes y el servidor la aplica una sola vez.

Es la sincronización más simple de las tres, y lo es porque los datos lo permiten, no porque hayamos recortado.

### Kairo: una persona, dos pantallas

En Kairo los datos son de una sola persona, pero usa teléfono y computador. El conflicto típico es consigo misma.

Ahí sí gana el cambio más reciente. Es una regla simple y predecible, con un cuidado: la versión que pierde no se descarta en silencio, se le muestra a la persona.

Esa regla sería un error con datos compartidos entre varias personas. Con datos de un solo usuario es suficiente, y lo dejamos escrito para acordarnos de revisarla si algún día eso cambia.

## Lo que decidimos no usar

Para Kairo evaluamos dos caminos que hoy se recomiendan mucho.

El primero son las estructuras de datos pensadas para combinar cambios de forma automática, muy populares en editores colaborativos. Las descartamos por excesivas: resuelven la edición simultánea de varias personas sobre un mismo documento, que no es nuestro caso, y hacen más difícil inspeccionar qué pasó cuando algo sale mal.

El segundo es un servicio externo de sincronización. Lo descartamos por la dependencia de un proveedor y porque los datos saldrían de nuestra infraestructura, algo que complica cumplir con la ley de protección de datos personales en Colombia.

No son malas herramientas. Son respuestas a un problema que no teníamos.

## El costo que nadie menciona

Funcionar sin conexión tiene un precio, y conviene decirlo.

Las reglas del negocio se escriben dos veces. El servidor tiene la última palabra, pero el dispositivo necesita las mismas reglas para responder de inmediato sin red. Las dos versiones se prueban contra los mismos casos, y aun así es trabajo doble.

Los errores de sincronización son los más caros de todos. No aparecen en una prueba rápida: aparecen cuando alguien pasó tres días sin señal y volvió con cien cambios. Por eso el protocolo se documenta y los casos límite se prueban antes de la primera versión.

Y hay cosas que siempre van a necesitar red: iniciar sesión, pagar, conectar una cuenta externa. Decirlo con claridad en la pantalla es parte del diseño.

## La idea clave

Local-first no es una tecnología que se instala. Es una pregunta que hay que responder para cada tipo de dato: qué pasa cuando dos cambios chocan.

Tres productos nos dieron tres respuestas. Si el cuarto se parece a alguno, reutilizaremos la respuesta. Si no, tocará volver a hacer la pregunta.
