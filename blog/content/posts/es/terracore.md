---
title: "TerraCore: cómo se vuelve visible lo que antes nadie medía"
date: 2026-04-29
description: "TerraCore: plataforma de gestión agroindustrial que centraliza la operación y los registros del campo en un solo sistema."
category: "producto"
cover: "/images/posts/terracore/cover-es.webp"
replaces: terracore
---

No todas las operaciones fallan por falta de trabajo. Muchas fallan porque nadie puede ver realmente lo que está pasando.

En el sector agropecuario la información existe, pero está dispersa: registros en cuadernos, decisiones basadas en memoria, procesos que no se hablan entre sí. Cuando llega el momento de escalar, optimizar o mostrar resultados, aparece el mismo problema de siempre: no hay claridad.

[TerraCore](https://terracoreapp.co) es la respuesta a eso. Es una plataforma de gestión agroindustrial que reemplaza Excel, cuadernos y WhatsApp por un sistema centralizado, donde animales, cultivos, insumos, producción y salud animal viven conectados. Está pensada para empresas y fincas medianas del sector agropecuario colombiano, con foco en Urabá.

<video controls autoplay muted loop playsinline src="/videos/terracore/terracore.mp4"></video>

## Un sistema, no una colección de módulos sueltos

TerraCore no busca digitalizar por digitalizar. Busca algo más concreto: dar control sobre lo que está pasando hoy y claridad sobre lo que debería pasar mañana.

La plataforma distingue el tipo de operación de cada cuenta (ganadera, agrícola o mixta) y ajusta qué módulos tiene sentido mostrar. Una operación ganadera ve Animales y Salud animal; una agrícola ve Cultivos; una mixta ve todo. Esa decisión no es cosmética: evita que el sistema se sienta genérico en un sector donde ganadería y agricultura funcionan distinto.

### Animales

Un animal deja de ser un registro suelto. Cada uno tiene su tipo y raza, su peso, su estado de salud, su ubicación y lo que costó, sin depender de la memoria del mayordomo ni de cuadernos que se pierden. Sus vacunas se registran sobre el mismo animal.

![Módulo de animales de TerraCore](/images/terracore/animales.png)

### Insumos

Un insumo deja de ser solo un gasto y se convierte en impacto directo sobre el resultado: qué se usó, cuánto vale y en qué lote se consumió. Cada insumo tiene una cantidad mínima, y TerraCore lo marca como crítico cuando queda por debajo de ella, antes de que se acabe el concentrado y toque salir a una compra de emergencia.

![Módulo de insumos de TerraCore](/images/terracore/insumos.png)

### Producción

La producción deja de ser una estimación y se convierte en un flujo medible. Cada lote queda registrado con lo que produjo y los insumos que consumió, y TerraCore muestra cuánto se produce cada mes frente al anterior.

![Módulo de producción de TerraCore](/images/terracore/produccion.png)

### Salud animal

La salud deja de ser reactiva y se convierte en seguimiento constante: qué vacuna recibió cada animal, cuándo, con qué dosis, quién la aplicó y cuándo toca la siguiente. La fecha de la próxima dosis queda en un calendario de vacunaciones, con vista semanal y mensual, para ver con tiempo lo que viene.

![Módulo de salud animal de TerraCore, vista 1](/images/terracore/salud-animal-1.png)
![Módulo de salud animal de TerraCore, vista 2](/images/terracore/salud-animal-2.png)
![Módulo de salud animal de TerraCore, vista 3](/images/terracore/salud-animal-3.png)

### Cultivos y finanzas

Para las operaciones agrícolas, el módulo de Cultivos lleva el registro de cada cultivo con su tipo, variedad, hectáreas, fecha de siembra y estado, con búsqueda y filtros.

Finanzas vive en el mismo sistema que la operación, como una pantalla de consulta: el resumen del mes y el histórico. Todas las cifras salen de lo que ya se registró en el campo, así que son estimadas, y si a un registro le falta un precio o un costo, esa parte suma cero.

## Una sola pantalla para decidir

Cuando toda la información está conectada, dejas de operar por intuición y empiezas a identificar problemas antes de que escalen. El Panel Central reúne en una sola pantalla los animales activos, la producción del mes frente al mes anterior, los insumos disponibles y cuántos están en nivel crítico, junto con las próximas vacunas y la actividad reciente del equipo.

![Dashboard de TerraCore, vista 1](/images/terracore/dashboard-1.png)
![Dashboard de TerraCore, vista 2](/images/terracore/dashboard-2.png)

El Panel no intenta mostrar más datos. Intenta mostrar lo que requiere atención hoy. Esa es la diferencia entre guardar datos y poder usarlos.

## Offline-first, porque el campo no siempre tiene señal

Una decisión de arquitectura central en TerraCore es que la operación diaria funciona sin conexión: los datos se guardan en el dispositivo y los cambios se sincronizan solos cuando vuelve la señal, algo indispensable en operaciones rurales donde no siempre hay internet estable. Animales, cultivos, insumos, producción y salud animal se pueden ver, buscar, crear y editar sin internet, y el Panel y las cifras de Finanzas se calculan en el propio dispositivo.

Lo que siempre necesita internet es lo que involucra la seguridad o el dinero: registrarse, iniciar sesión, recuperar o cambiar la contraseña y todo lo que tenga que ver con pagar.

Eso trae un problema clásico de sistemas offline: qué pasa cuando dos dispositivos editan el mismo dato sin haberse visto. TerraCore lo resuelve versionando cada registro: cada cambio sube la versión, y si un dispositivo intenta enviar una copia vieja, el sistema lo detecta como conflicto en vez de sobrescribir lo que otra persona ya guardó.

Los ajustes de inventario sin conexión se envían como una diferencia, no como un valor absoluto. Importa porque si dos personas ajustan el mismo stock mientras están sin señal, sumar o restar una cantidad no borra el ajuste de la otra, mientras que fijar un valor absoluto sí lo haría.

## Roles y permisos

TerraCore separa dos roles con permisos distintos: quien administra la cuenta, con control de usuarios, sedes y suscripción, y quien opera y registra datos en el día a día, sin poder borrar. Esa separación existe porque en una operación mediana no todas las personas necesitan el mismo nivel de acceso, y dárselo a todas por comodidad es un riesgo innecesario.

## Lo que aprendimos integrando los módulos

Construir TerraCore como un sistema conectado, y no como módulos independientes, obligó a tomar decisiones explícitas sobre cómo se relacionan entre sí: un registro de salud animal puede descontar stock de insumos, y un lote de producción descuenta los insumos que usó.

Esa coherencia entre módulos es la parte menos visible del producto, y también la que más tiempo de diseño se llevó: es más fácil construir cinco pantallas sueltas que un sistema donde cada pantalla sabe lo que pasa en las otras.

La idea central se mantiene simple: no se trata de tener más datos, sino de entender mejor lo que ya está pasando, y de tomar decisiones con esa ventaja.
