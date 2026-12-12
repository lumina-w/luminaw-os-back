---
title: "TerraCore se adapta a cada operación, no al revés"
date: 2026-10-03
description: "Tipo de operación, roles, importación de datos y recordatorios de vacunas: cómo TerraCore ajusta lo que ve y hace cada persona de una finca."
category: "producto"
tags: [terracore, producto, agroindustria, roles]
cover: "/images/posts/terracore-se-adapta-a-cada-operacion/cover-es.webp"
---

Dos fincas del mismo municipio pueden operar de forma muy distinta. Una vive de la ganadería, otra de los cultivos, y una tercera mezcla las dos. Cada una tiene su mayordomo, su administradora y gente que registra datos todos los días.

Un sistema que trata a todas igual termina estorbando a todas. Por eso, en [TerraCore](https://terracoreapp.co), buena parte del trabajo de producto no está en agregar pantallas, sino en decidir qué ve cada persona y qué puede hacer.

## Qué ve una operación según lo que hace

Cada cuenta tiene un tipo de operación: ganadera, agrícola o mixta. Ese dato define qué módulos aparecen en el menú.

- **Ganadera:** ve Animales y Salud animal, y no ve Cultivos.
- **Agrícola:** ve Cultivos, y no ve Animales ni Salud animal.
- **Mixta:** ve todo. Es el valor por defecto.

Solo un administrador puede cambiar el tipo, desde la sección de suscripción. Es una decisión de presentación: ajusta los menús y las rutas para que una finca agrícola no recorra módulos de ganado que nunca va a abrir.

## Roles: quién registra y quién administra

En una operación con más de una persona con cuenta, no todas necesitan el mismo poder. TerraCore separa dos roles.

| Rol | Qué hace |
|---|---|
| Administrador | Controla la cuenta: usuarios, sedes, suscripción, importación de datos y borrados |
| Operario | Consulta, crea y edita los datos del día a día, pero no borra |

El operario no ve en el menú las secciones de usuarios, sedes, finanzas ni suscripción. Tampoco importa archivos CSV.

El menú se pinta según el rol, pero quien decide si una acción se permite es el servidor, que revisa el rol guardado en la base de datos en cada petición.

Hay además una regla pequeña que evita errores honestos: un operario puede revertir o eliminar un movimiento de inventario solo si es suyo y dentro de los 10 minutos siguientes. Un administrador puede hacerlo siempre.

## Importar lo que la finca ya tenía

Casi ninguna finca arranca de cero: tiene hojas de cálculo con animales, insumos o lotes. TerraCore permite importarlos desde un archivo CSV, con una plantilla por módulo.

La importación está disponible para Animales, Cultivos, Insumos, Producción y el historial de vacunación de Salud animal. La puede hacer un administrador, y funciona así:

- El archivo se lee y se valida en el navegador, con una vista previa de las primeras 25 filas.
- Solo se envían al servidor las filas válidas.
- El formato es CSV separado por comas, no `.xlsx`.
- En Animales, Cultivos y Salud animal la importación es de todo o nada. En Insumos y Producción puede ser parcial.

La importación de Producción nunca descuenta inventario ni trae precios o costos.

## Salud animal con fechas que se pueden ver

Cada registro de vacunación pertenece a un animal y lleva la dosis, el resultado, el veterinario y, si se quiere, el insumo usado y la cantidad que se descuenta del inventario.

La próxima dosis la escribe quien registra, y a partir de ahí aparece en el calendario semanal y mensual de la sección. Es un recordatorio que sale de un dato que alguien decidió anotar, no de una suposición del sistema.

## Insumos con un mínimo que se vigila

Cada insumo tiene una cantidad mínima. En la pantalla de Insumos aparece como crítico cuando queda por debajo de ella, para verlo antes de que se acabe el concentrado.

## Avisos dentro de la app

TerraCore genera notificaciones y actividad para los administradores y operarios activos de la cuenta. Son avisos dentro de la aplicación: no hay canal de correo ni de mensajes al celular para ellos.

## Cada empresa ve solo lo suyo

Cada registro pertenece a una empresa, la cuenta cliente, y esa pertenencia sale de la sesión de quien consulta, nunca de lo que viaja en la petición ni en la dirección. Dos fincas pueden usar la misma plataforma sin mezclar sus datos.

## Lo que sigue siendo el centro

Nada de esto busca que TerraCore tenga más opciones. Busca que tenga menos ruido: que cada persona vea lo que le corresponde y que cargar datos no sea un trabajo aparte.

Cuando la plataforma se adapta a la operación, el equipo la usa. Y un sistema que se usa todos los días es el único que de verdad deja datos confiables.
