---
title: "Kairo: medir hábitos sin el teatro de las rachas"
date: 2026-11-12
description: "Kairo es la app de hábitos que estamos construyendo en Lúmina W: mínimo y meta por hábito, calendario de solo lectura y un archivo para lo ya aprendido."
category: "producto"
tags: [kairo, producto, habitos, pwa, offline-first]
cover: "/images/posts/kairo-habitos-sin-teatro-de-rachas/cover-es.webp"
---

Llevas 41 días seguidos tomando agua. El día 42 tienes un vuelo, una reunión que se alarga y un teléfono sin batería. La racha vuelve a cero, y con ella las ganas de abrir la app al día siguiente.

Ese momento es el que nos hizo empezar [Kairo](https://kairo.co). No porque las rachas sean malas, sino porque la mayoría de apps de hábitos miden el dato equivocado y castigan justo el día en que la vida se complica.

Kairo es una aplicación web instalable para crear, seguir y medir hábitos. Está en construcción: todavía no se puede usar. Este post cuenta las decisiones de producto que ya tomamos y por qué.

## El problema con una casilla al día

Vimos dos tipos de apps de hábitos. Las que no miden nada, porque todo se reduce a marcar una casilla, y las que miden una racha que muere por un solo mal día.

Hay otros tres problemas alrededor. El plan vive en el calendario y la ejecución en otra parte, así que nadie compara los dos. Los temporizadores de concentración son apps aparte que no alimentan el registro del hábito. Y casi todo exige conexión, que es justo lo que falta en el gimnasio, en el transporte o con el teléfono en modo avión.

## Mínimo y meta: dos preguntas distintas

En Kairo cada hábito tiene una unidad, un mínimo y una meta. Litros de agua, minutos de estudio, horas de trabajo profundo.

El mínimo responde "¿mantuve el hábito?". La meta responde "¿lo hice completo?". Son preguntas distintas y merecen respuestas distintas.

Un ejemplo: agua, con mínimo de 1,5 litros y meta de 2. Si en el día registras 0,5, 0,7 y 0,4 litros, sumas 1,6. Cumpliste el mínimo y no llegaste a la meta. El hábito sigue vivo, y el registro es honesto sobre lo que pasó.

Los registros de un mismo día se suman, nunca se promedian. Y se puede anotar un cero: un "hoy nada" explícito, que no cuenta como cumplido pero tampoco se esconde.

## Los hábitos que se dejan también cuentan

No todos los hábitos se construyen. Algunos se abandonan: fumar, pedir comida a domicilio todas las noches, revisar el teléfono en la cama.

Para esos, Kairo cuenta días limpios desde la última recaída. Un día sin recaída registrada cuenta como limpio cuando se cierra, sin que haya que entrar a confirmarlo. La idea es que dejar algo no se convierta en otra tarea diaria.

## El calendario se lee, no se escribe

Mucha gente ya planea su día en Google Calendar. Decidimos no competir con eso. Kairo lee los bloques del calendario y permite enlazar un hábito con ellos, pero nunca escribe en él.

Con ese enlace aparece la comparación que nos interesaba: lo planeado frente a lo real. Si reservaste dos horas para estudiar, la sesión de concentración se asocia a ese bloque y el panel muestra cuánto de lo planeado ocurrió.

Hay una regla que cuidamos: solo cuenta el tiempo real de concentración. Una sesión pausada no suma mientras está en pausa.

## Un hábito aprendido sale de la lista

La mayoría de apps asumen que un hábito se sigue para siempre. Nosotros creemos que el objetivo es que deje de necesitar seguimiento.

Después de 30 periodos consecutivos cumplidos, el hábito pasa solo al Archivo. Se considera aprendido, sale de la lista diaria y conserva toda su historia. Quien quiera seguir registrándolo puede hacerlo desde ahí.

Una lista diaria que solo crece termina por no abrirse. Una que se vacía cuando las cosas salen bien da una razón para volver.

## Gamificación sin presión

Kairo tiene monedas, pero no tablas de posiciones ni comparación con otras personas. Cada cuenta está aislada y no hay nada social.

Las monedas se ganan cuando un periodo se cierra cumplido, no al marcar una casilla. Sirven para comprar una protección de racha, que se aplica a un periodo fallido dentro de las 48 horas siguientes a su cierre.

Esa protección es nuestra respuesta al vuelo del día 42. Tiene límites pensados para que no se vuelva una trampa: se pueden tener máximo tres guardadas, un periodo protegido no da monedas y tampoco cuenta para el archivo automático. Protege la racha, no finge que el día salió bien.

## Lo que Kairo no es

Decidir qué no hacer fue tan importante como lo demás. En su primera versión, Kairo:

- No es un calendario. Lee Google Calendar y nada más.
- No es un producto social ni para equipos.
- No se conecta a relojes ni a dispositivos de salud.
- No es un gestor de tareas ni de proyectos.

Todo eso está anotado para después, y solo anotado. Hasta que la primera versión esté completa, no entra nada más.

## Cómo lo estamos construyendo

Kairo funciona sin conexión desde el diseño. Registrar un hábito o correr una sesión nunca depende de la red: los cambios se guardan en el dispositivo y se sincronizan cuando vuelve la señal.

Sale en español e inglés desde el primer día, en la app, en los correos y en el sitio. Y las fechas se calculan en la zona horaria de cada persona, porque "hoy" no es lo mismo en Medellín que en Madrid.

Antes de escribir código dejamos por escrito las reglas del producto, con sus casos límite, y el contrato de la API. El código se prueba contra ese contrato.

## El siguiente paso

Kairo está en fase de construcción y seguimos trabajando en la aplicación. Cuando esté lista para usarse, lo contaremos aquí.

Mientras tanto, la idea que lo sostiene cabe en una frase: un hábito se mide por lo que hiciste, no por cuántos días seguidos lograste no fallar.
