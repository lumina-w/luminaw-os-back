---
title: "Automatizar registro de clientes con n8n: guía paso a paso"
date: 2026-11-12
description: "Guía para automatizar registro de clientes con n8n: formulario, Google Sheets y aviso por Telegram, paso a paso y sin programar."
category: "desarrollo"
tags: [n8n, automatizacion, google-sheets, telegram, sin-codigo]
cover: "/images/posts/automatizar-registro-clientes-n8n/cover-es.webp"
---

Si todavía anotas a mano los datos de cada persona que te escribe, esta guía es para ti. Vamos a automatizar registro de clientes con n8n, una herramienta que conecta tus aplicaciones entre sí para que el trabajo repetitivo se haga solo.

No hace falta saber programar. Solo vas a seguir los pasos en orden y copiar lo que te indicamos en cada campo.

## Qué vas a tener al final

Un flujo de tres piezas que trabaja sin que tú intervengas:

1. **Formulario:** tu cliente llena su nombre, su WhatsApp, el servicio que le interesa y un mensaje.
2. **Hoja de cálculo:** esos datos quedan guardados en una fila nueva de Google Sheets.
3. **Aviso:** te llega un mensaje por Telegram con los datos del cliente nuevo.

En n8n, cada pieza se llama **nodo** (un bloque que hace una sola tarea) y el conjunto de nodos conectados se llama **flujo** o workflow.

![Flujo de n8n con los nodos Formulario de clientes, Guardar en Google Sheets y Avisarme conectados](/images/posts/automatizar-registro-clientes-n8n/flujo.webp)

## Qué necesitas para automatizar registro de clientes con n8n

- **Una cuenta de n8n.** Puede ser n8n Cloud (la versión en la nube, que tiene prueba gratuita) o un n8n autoalojado, es decir, instalado en tu propio servidor o computador. La guía sirve para los dos y te avisamos donde algo cambia.
- **Una cuenta de Google**, para la hoja de cálculo.
- **Una cuenta de Telegram**, para recibir el aviso.

La interfaz de n8n está en inglés. Por eso los nombres de los botones y campos aparecen en inglés y en negrita, tal como los vas a ver en pantalla.

## Antes de abrir n8n: la hoja y el bot

Estas dos cosas se preparan una sola vez y toman pocos minutos.

### Prepara la hoja de Google Sheets

1. Crea una hoja nueva en Google Sheets y ponle un nombre que reconozcas, por ejemplo "Clientes".
2. En la fila 1 escribe estos encabezados, uno por columna: `Fecha`, `Nombre`, `WhatsApp`, `Servicio`, `Mensaje`.

Los encabezados son importantes: n8n los lee para saber en qué columna va cada dato. Si la fila 1 está vacía, no va a encontrar columnas para llenar.

![Hoja de Google Sheets con los encabezados Fecha, Nombre, WhatsApp y Servicio en la fila 1 y un primer registro](/images/posts/automatizar-registro-clientes-n8n/hoja-encabezados.webp)

### Crea tu bot de Telegram

Un bot es una cuenta automática de Telegram. Es la que te va a escribir cada vez que entre un cliente.

1. En Telegram, busca **BotFather** (la cuenta oficial para crear bots) y abre el chat.
2. Escribe `/newbot`.
3. Ponle un nombre y luego un nombre de usuario. El nombre de usuario debe terminar en `bot`, por ejemplo `clientes_mi_negocio_bot`, y no se puede cambiar después.
4. BotFather te entrega un **token**, que es la clave con la que n8n va a usar tu bot. Cópialo y no lo compartas con nadie.
5. Abre el chat de tu bot nuevo y envíale cualquier mensaje, por ejemplo "hola". Este paso es obligatorio: un bot de Telegram no puede escribirte si tú no le has escrito primero.

## Paso 1: el formulario (nodo n8n Form Trigger)

En n8n, crea un flujo nuevo. Lo primero que pide es un **trigger**, que es el nodo que da inicio a todo: en este caso, que alguien envíe el formulario.

1. Haz clic en el botón para agregar el primer paso, busca **n8n Form Trigger** y selecciónalo. En el lienzo aparece con el nombre "On form submission".
2. Cámbiale el nombre al nodo por `Formulario de clientes`. Hazlo ahora, porque más adelante vamos a usar ese nombre exacto.
3. En **Form Title** escribe el título que verá tu cliente, por ejemplo "Cuéntanos qué necesitas".
4. En **Form Description** puedes poner una línea de bienvenida. Es opcional.
5. En **Form Elements**, usa **Add Form Element** para crear estos cuatro campos:

| Nombre del campo | Element Type | Obligatorio |
|---|---|---|
| Nombre | Text Input | Sí |
| WhatsApp | Text Input | Sí |
| ¿Qué servicio te interesa? | Dropdown | Sí |
| Mensaje | Textarea | No |

Para el campo de tipo **Dropdown** (una lista desplegable), agrega en **Field Options** los servicios que ofreces, uno por opción. En nuestro ejemplo son "Página web" y "Automatización".

Para marcar un campo como obligatorio, activa **Required Field**.

En las versiones recientes de n8n, el nombre de cada pregunta se escribe en **Label** y **Required Field** aparece al hacer clic en **Add Attributes**. En versiones anteriores, ese mismo campo se llama **Field Name**.

En versiones anteriores, el tipo **Text Input** aparece como **Text**.

6. En **Respond When** deja **Form Is Submitted**. Así el cliente ve la confirmación apenas envía.
7. Para cambiar el mensaje de confirmación, en las opciones del nodo agrega **Form Response**, elige **Form Submitted Text** y escribe el texto en **Text to Show**. En nuestro ejemplo: "¡Recibido! Te escribimos muy pronto."

![Mensaje de confirmación que ve el cliente después de enviar el formulario](/images/posts/automatizar-registro-clientes-n8n/confirmacion.webp)

### Cómo probarlo

Haz clic en **Execute step**. n8n abre el formulario en una pestaña nueva. Llénalo con datos de prueba y envíalo.

Al volver a n8n, el nodo muestra los datos que recibió. Déjalos ahí: los vas a necesitar en el siguiente paso.

![Formulario de clientes abierto en el navegador con datos de prueba](/images/posts/automatizar-registro-clientes-n8n/formulario.webp)

## Paso 2: guardar en Google Sheets

Ahora vamos a decirle a n8n que guarde cada respuesta en tu hoja.

1. Haz clic en el **+** que sale del nodo del formulario, busca **Google Sheets** y elige la acción **Append Row** (agregar una fila al final).
2. Cámbiale el nombre al nodo por `Guardar en Google Sheets`.
3. En **Credential to connect with**, crea una credencial nueva. Una credencial es el permiso que le das a n8n para entrar a tu cuenta de Google.

**Si usas n8n Cloud:** haz clic en **Sign in with Google**, elige tu cuenta y acepta los permisos.

Si en vez de ese botón n8n te pide un **Client ID** y un **Client Secret**, sigue los pasos de n8n autoalojado.

**Si usas n8n autoalojado:** Google te pide un paso previo en Google Cloud Console. En resumen: crear un proyecto, activar las API, configurar la pantalla de consentimiento, crear un **OAuth client ID** de tipo **Web application** y pegar en él la **OAuth Redirect URL** que te muestra n8n. Después copias el **Client ID** y el **Client Secret** en n8n y haces clic en **Sign in with Google**. La [documentación de n8n](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service) lo explica paso a paso.

En el paso de activar las API, activa dos: **Google Sheets API** y **Google Drive API**.

4. Completa los campos del nodo:

- **Resource:** Sheet Within Document.
- **Operation:** Append Row.
- **Document:** elige tu hoja "Clientes" de la lista.
- **Sheet:** elige la pestaña donde escribiste los encabezados.
- **Mapping Column Mode:** Map Each Column Manually. Significa que tú decides qué dato va en cada columna.

5. En **Values to Send** aparecen tus cinco columnas. A la izquierda de la pantalla están los datos de prueba del formulario. Arrastra cada dato hasta su columna:

- **Nombre:** arrastra "Nombre".
- **WhatsApp:** arrastra "WhatsApp".
- **Servicio:** arrastra "¿Qué servicio te interesa?".
- **Mensaje:** arrastra "Mensaje".
- **Fecha:** copia y pega esto, que escribe la fecha y la hora del registro:

```text
{{ $now.toFormat('dd/MM/yyyy HH:mm') }}
```

Lo que queda entre llaves dobles se llama **expresión**: en vez de un texto fijo, n8n pone ahí el dato real de cada cliente.

### Cómo probarlo

Haz clic en **Execute step** y abre tu hoja. Debe aparecer una fila nueva con los datos de prueba.

![Hoja de Google Sheets con la fila nueva del cliente de prueba](/images/posts/automatizar-registro-clientes-n8n/hoja-fila.webp)

## Paso 3: el aviso por Telegram

Falta que n8n te avise. Para eso necesita dos datos: el token de tu bot y tu **Chat ID**, que es el número que identifica tu chat con el bot.

### Conecta tu bot

1. Haz clic en el **+** que sale del nodo de Google Sheets, busca **Telegram** y elige la acción **Send Message** (enviar un mensaje de texto).
2. Cámbiale el nombre al nodo por `Avisarme`.
3. En la credencial, crea una nueva y pega el token de BotFather en **Access Token**.

### Consigue tu Chat ID

La forma que recomienda la documentación de n8n es con el nodo **Telegram Trigger**:

1. Crea un flujo nuevo, aparte, y agrega el nodo **Telegram Trigger** con la misma credencial. En **Trigger On** elige **Message**.
2. Ejecuta el nodo y envíale un mensaje a tu bot desde Telegram.
3. En el resultado, busca el número que aparece en `message.chat.id`. Ese es tu Chat ID.
4. Cópialo y borra ese flujo de prueba. No lo dejes publicado.

**Si usas n8n autoalojado:** el Telegram Trigger solo funciona si tu n8n tiene una dirección pública con HTTPS. Si no la tiene, escríbele a tu bot, abre en el navegador `https://api.telegram.org/bot<TOKEN>/getUpdates` (cambia `<TOKEN>` por tu token) y busca el número que aparece en `chat` y luego `id`.

### Escribe el mensaje

De vuelta en el nodo `Avisarme`:

- **Resource:** Message.
- **Operation:** Send Message.
- **Chat ID:** pega tu Chat ID.
- **Text:** copia y pega este mensaje.

```text
Nuevo cliente
Nombre: {{ $('Formulario de clientes').item.json['Nombre'] }}
WhatsApp: {{ $('Formulario de clientes').item.json['WhatsApp'] }}
Servicio: {{ $('Formulario de clientes').item.json['¿Qué servicio te interesa?'] }}
Mensaje: {{ $('Formulario de clientes').item.json['Mensaje'] }}
```

Cada expresión le pide un dato al nodo `Formulario de clientes`. Por eso el nombre del nodo y el de cada campo deben estar escritos exactamente igual que en el paso 1, con tildes y signos de interrogación incluidos.

Si alguna línea llega vacía, bórrala y arrastra el campo desde el panel izquierdo: n8n escribe la expresión por ti.

Por defecto, n8n agrega al final del mensaje la frase "This message was sent automatically with n8n". Para quitarla, en **Additional Fields** agrega **Append n8n Attribution** y desactívalo.

### Cómo probarlo

Haz clic en **Execute step**. En unos segundos te debe llegar el mensaje a Telegram.

![Mensaje de Telegram con los datos del cliente nuevo](/images/posts/automatizar-registro-clientes-n8n/telegram.webp)

## Publica el flujo y pruébalo de punta a punta

Hasta ahora todo fue una prueba. El formulario tiene dos direcciones:

- **Test URL:** solo funciona mientras estás probando dentro de n8n.
- **Production URL:** es la que le compartes a tus clientes. Solo funciona cuando el flujo está publicado.

Para publicarlo:

1. Haz clic en **Publish**, arriba en el lienzo, y confirma. n8n guarda los cambios solo, así que no hay botón de guardar.
2. Abre el nodo `Formulario de clientes` y copia la **Production URL**.
3. Abre esa dirección en una ventana de incógnito o en tu celular, como lo haría un cliente, y llena el formulario.
4. Revisa las tres cosas: el mensaje de confirmación, la fila nueva en la hoja y el aviso en Telegram.

Si tu n8n no muestra el botón **Publish** sino un interruptor que dice **Active** o **Inactive**, actívalo: cumple la misma función.

Cuando el flujo está publicado, los registros ya no se ven en el lienzo. Quedan en la pestaña **Executions**, que guarda el historial de cada vez que se ejecutó.

**Si usas n8n autoalojado:** tus clientes solo pueden abrir el formulario si tu n8n tiene una dirección pública en internet. Si lo tienes instalado en tu computador, la dirección solo funciona para ti.

Esa **Production URL** es la que puedes poner en tu perfil de Instagram, en un botón de tu página o en un mensaje de WhatsApp.

## Errores comunes y cómo resolverlos

**El formulario no abre o dice que no existe.** Lo más probable es que estés usando la Test URL fuera de una prueba, o que el flujo no esté publicado. Publícalo y usa la Production URL.

**En Google Sheets no aparecen columnas para llenar.** La fila 1 de tu hoja está vacía. Escribe los encabezados y vuelve a seleccionar la hoja en el nodo.

**Cambiaste un encabezado y dejó de funcionar.** Vuelve a elegir la opción en **Mapping Column Mode** para que n8n lea las columnas de nuevo.

**Una columna queda vacía.** Revisa que el dato esté arrastrado a esa columna en **Values to Send** y que el nombre del campo del formulario no haya cambiado después.

**El mensaje de Telegram no llega.** Revisa tres cosas: que le hayas escrito primero a tu bot, que el Chat ID esté bien copiado y que el token sea el del bot correcto.

**El mensaje llega con datos vacíos.** El nombre del nodo o de un campo no coincide con el de las expresiones. Compáralos letra por letra con el paso 1.

**Publicaste y los cambios nuevos no se ven.** Cada cambio queda como borrador hasta que vuelves a hacer clic en **Publish**.

## Siguiente paso

Con este flujo, cada cliente nuevo queda registrado y tú te enteras al instante, sin copiar nada a mano. Desde aquí puedes agregar más campos al formulario o más columnas a la hoja siguiendo la misma lógica.

Si te trabas en algún paso, responde al DM desde el que te llegó esta guía y lo revisamos. Y si quieres más automatizaciones como esta, sigue a @wavival en Instagram.
