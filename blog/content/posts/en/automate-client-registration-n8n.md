---
title: "Automate client registration with n8n: a step-by-step guide"
date: 2026-11-12
description: "A guide to automate client registration with n8n: a form, Google Sheets and a Telegram alert, step by step and with no code."
category: "desarrollo"
tags: [n8n, automation, google-sheets, telegram, no-code]
cover: "/images/posts/automatizar-registro-clientes-n8n/cover-en.webp"
translationOf: automatizar-registro-clientes-n8n
---

If you still write down by hand the details of every person who contacts you, this guide is for you. We are going to automate client registration with n8n, a tool that connects your apps to each other so the repetitive work gets done on its own.

You do not need to know how to code. You only have to follow the steps in order and copy what we show you into each field.

## What you will have at the end

A three-piece workflow that runs without you:

1. **Form:** your client fills in their name, their WhatsApp number, the service they want and a message.
2. **Spreadsheet:** that data is saved in a new row in Google Sheets.
3. **Alert:** you get a Telegram message with the new client's details.

In n8n, each piece is called a **node** (a block that does one single task) and the set of connected nodes is called a **workflow**.

![n8n workflow with the Formulario de clientes, Guardar en Google Sheets and Avisarme nodes connected](/images/posts/automatizar-registro-clientes-n8n/flujo.webp)

## What you need to automate client registration with n8n

- **An n8n account.** It can be n8n Cloud (the hosted version, which has a free trial) or a self-hosted n8n, meaning one installed on your own server or computer. The guide works for both and we point out where something changes.
- **A Google account**, for the spreadsheet.
- **A Telegram account**, to receive the alert.

Button and field names appear in bold, exactly as you will see them on screen.

## Before opening n8n: the sheet and the bot

You set up these two things only once and it takes a few minutes.

### Prepare the Google Sheets spreadsheet

1. Create a new spreadsheet in Google Sheets and give it a name you will recognize, for example "Clients".
2. In row 1, type these headers, one per column: `Fecha`, `Nombre`, `WhatsApp`, `Servicio`, `Mensaje`.

We keep the headers and field names in Spanish so they match the screenshots. You can use your own, as long as you use the same names in every step.

The headers matter: n8n reads them to know which column each piece of data goes in. If row 1 is empty, it will not find any columns to fill.

![Google Sheets spreadsheet with the headers Fecha, Nombre, WhatsApp and Servicio in row 1 and a first record](/images/posts/automatizar-registro-clientes-n8n/hoja-encabezados.webp)

### Create your Telegram bot

A bot is an automated Telegram account. It is the one that will message you every time a client comes in.

1. In Telegram, search for **BotFather** (the official account for creating bots) and open the chat.
2. Type `/newbot`.
3. Give it a name and then a username. The username must end in `bot`, for example `my_business_clients_bot`, and it cannot be changed later.
4. BotFather gives you a **token**, which is the key n8n will use to control your bot. Copy it and do not share it with anyone.
5. Open the chat with your new bot and send it any message, for example "hello". This step is mandatory: a Telegram bot cannot message you unless you have messaged it first.

## Step 1: the form (n8n Form Trigger node)

In n8n, create a new workflow. The first thing it asks for is a **trigger**, the node that starts everything: in this case, someone submitting the form.

1. Click the button to add the first step, search for **n8n Form Trigger** and select it. On the canvas it shows up as "On form submission".
2. Rename the node to `Formulario de clientes`. Do it now, because later we will use that exact name.
3. In **Form Title**, type the title your client will see, for example "Tell us what you need".
4. In **Form Description** you can add a welcome line. It is optional.
5. In **Form Elements**, use **Add Form Element** to create these four fields:

| Field name | Element Type | Required |
|---|---|---|
| Nombre | Text Input | Yes |
| WhatsApp | Text Input | Yes |
| ¿Qué servicio te interesa? | Dropdown | Yes |
| Mensaje | Textarea | No |

For the **Dropdown** field, add the services you offer in **Field Options**, one per option. In our example they are "Página web" and "Automatización".

To make a field mandatory, turn on **Required Field**.

In recent n8n versions, the name of each question goes in **Label** and **Required Field** shows up when you click **Add Attributes**. In earlier versions, that same field is called **Field Name**.

In earlier versions, the **Text Input** type shows as **Text**.

6. In **Respond When**, leave **Form Is Submitted**. That way the client sees the confirmation as soon as they submit.
7. To change the confirmation message, add **Form Response** in the node options, choose **Form Submitted Text** and type the text in **Text to Show**. In our example: "Got it! We will write to you very soon."

![Confirmation message the client sees after submitting the form](/images/posts/automatizar-registro-clientes-n8n/confirmacion.webp)

### How to test it

Click **Execute step**. n8n opens the form in a new tab. Fill it in with test data and submit it.

Back in n8n, the node shows the data it received. Leave it there: you will need it in the next step.

![Client form open in the browser with test data](/images/posts/automatizar-registro-clientes-n8n/formulario.webp)

## Step 2: save to Google Sheets

Now we tell n8n to save every response in your spreadsheet.

1. Click the **+** coming out of the form node, search for **Google Sheets** and choose the **Append Row** action (add a row at the end).
2. Rename the node to `Guardar en Google Sheets`.
3. In **Credential to connect with**, create a new credential. A credential is the permission you give n8n to access your Google account.

**If you use n8n Cloud:** click **Sign in with Google**, choose your account and accept the permissions.

If instead of that button n8n asks for a **Client ID** and a **Client Secret**, follow the self-hosted steps.

**If you use self-hosted n8n:** Google asks for a previous step in Google Cloud Console. In short: create a project, enable the APIs, configure the consent screen, create an **OAuth client ID** of type **Web application** and paste into it the **OAuth Redirect URL** that n8n shows you. Then copy the **Client ID** and **Client Secret** into n8n and click **Sign in with Google**. The [n8n documentation](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service) explains it step by step.

In the step to enable the APIs, enable two: **Google Sheets API** and **Google Drive API**.

4. Fill in the node fields:

- **Resource:** Sheet Within Document.
- **Operation:** Append Row.
- **Document:** pick your "Clients" spreadsheet from the list.
- **Sheet:** pick the tab where you typed the headers.
- **Mapping Column Mode:** Map Each Column Manually. It means you decide which data goes in each column.

5. In **Values to Send** you will see your five columns. On the left side of the screen is the test data from the form. Drag each piece of data to its column:

- **Nombre:** drag "Nombre".
- **WhatsApp:** drag "WhatsApp".
- **Servicio:** drag "¿Qué servicio te interesa?".
- **Mensaje:** drag "Mensaje".
- **Fecha:** copy and paste this, which writes the date and time of the registration:

```text
{{ $now.toFormat('dd/MM/yyyy HH:mm') }}
```

What sits between double curly braces is called an **expression**: instead of a fixed text, n8n puts each client's real data there.

### How to test it

Click **Execute step** and open your spreadsheet. A new row with the test data should be there.

![Google Sheets spreadsheet with the new row for the test client](/images/posts/automatizar-registro-clientes-n8n/hoja-fila.webp)

## Step 3: the Telegram alert

All that is left is for n8n to notify you. For that it needs two things: your bot's token and your **Chat ID**, the number that identifies your chat with the bot.

### Connect your bot

1. Click the **+** coming out of the Google Sheets node, search for **Telegram** and choose the **Send Message** action (send a text message).
2. Rename the node to `Avisarme`.
3. In the credential, create a new one and paste the BotFather token into **Access Token**.

### Get your Chat ID

The way the n8n documentation recommends is with the **Telegram Trigger** node:

1. Create a new, separate workflow and add the **Telegram Trigger** node with the same credential. In **Trigger On**, choose **Message**.
2. Execute the node and send your bot a message from Telegram.
3. In the result, look for the number under `message.chat.id`. That is your Chat ID.
4. Copy it and delete that test workflow. Do not leave it published.

**If you use self-hosted n8n:** the Telegram Trigger only works if your n8n has a public HTTPS address. If it does not, message your bot, open `https://api.telegram.org/bot<TOKEN>/getUpdates` in the browser (replace `<TOKEN>` with your token) and look for the number under `chat` and then `id`.

### Write the message

Back in the `Avisarme` node:

- **Resource:** Message.
- **Operation:** Send Message.
- **Chat ID:** paste your Chat ID.
- **Text:** copy and paste this message.

```text
New client
Name: {{ $('Formulario de clientes').item.json['Nombre'] }}
WhatsApp: {{ $('Formulario de clientes').item.json['WhatsApp'] }}
Service: {{ $('Formulario de clientes').item.json['¿Qué servicio te interesa?'] }}
Message: {{ $('Formulario de clientes').item.json['Mensaje'] }}
```

Each expression asks the `Formulario de clientes` node for one piece of data. That is why the node name and every field name must be written exactly as in step 1, accents and question marks included.

If a line arrives empty, delete it and drag the field from the left panel: n8n writes the expression for you.

By default, n8n adds the phrase "This message was sent automatically with n8n" at the end of the message. To remove it, add **Append n8n Attribution** under **Additional Fields** and turn it off.

### How to test it

Click **Execute step**. Within a few seconds the message should reach you on Telegram.

![Telegram message with the new client's details](/images/posts/automatizar-registro-clientes-n8n/telegram.webp)

## Publish the workflow and test it end to end

So far everything was a test. The form has two addresses:

- **Test URL:** only works while you are testing inside n8n.
- **Production URL:** the one you share with your clients. It only works when the workflow is published.

To publish it:

1. Click **Publish**, at the top of the canvas, and confirm. n8n saves changes on its own, so there is no save button.
2. Open the `Formulario de clientes` node and copy the **Production URL**.
3. Open that address in an incognito window or on your phone, the way a client would, and fill in the form.
4. Check the three things: the confirmation message, the new row in the spreadsheet and the Telegram alert.

If your n8n does not show the **Publish** button but a switch that says **Active** or **Inactive**, turn it on: it does the same job.

Once the workflow is published, registrations no longer show on the canvas. They stay in the **Executions** tab, which keeps the history of every run.

**If you use self-hosted n8n:** your clients can only open the form if your n8n has a public address on the internet. If it is installed on your computer, the address only works for you.

That **Production URL** is the one you can put in your Instagram profile, on a button on your website or in a WhatsApp message.

## Common errors and how to fix them

**The form does not open or says it does not exist.** Most likely you are using the Test URL outside a test, or the workflow is not published. Publish it and use the Production URL.

**No columns show up to fill in Google Sheets.** Row 1 of your spreadsheet is empty. Type the headers and select the spreadsheet again in the node.

**You changed a header and it stopped working.** Choose the option in **Mapping Column Mode** again so n8n reads the columns once more.

**A column stays empty.** Check that the data is dragged to that column in **Values to Send** and that the form field name has not changed afterwards.

**The Telegram message does not arrive.** Check three things: that you messaged your bot first, that the Chat ID is copied correctly and that the token belongs to the right bot.

**The message arrives with empty data.** The node name or a field name does not match the one in the expressions. Compare them letter by letter with step 1.

**You published and the new changes do not show.** Every change stays as a draft until you click **Publish** again.

## Next step

With this workflow, every new client is registered and you find out right away, without copying anything by hand. From here you can add more fields to the form or more columns to the spreadsheet following the same logic.

If you get stuck on any step, reply to the DM where you received this guide and we will look at it. And if you want more automations like this one, follow @wavival on Instagram.
