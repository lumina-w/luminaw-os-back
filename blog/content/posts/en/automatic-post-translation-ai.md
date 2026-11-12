---
title: "How we translate every post with AI without handing over control"
date: 2026-11-12
description: "Every post on the blog is translated on publish. This is how we wired it to an AI model: in the background, with content as data and the reply validated."
category: "ia"
tags: [ai, translation, i18n, anthropic, blog-w]
cover: "/images/posts/traduccion-automatica-posts-ia/cover-en.webp"
translationOf: traduccion-automatica-posts-ia
---

This blog exists in Spanish and in English. Whoever writes a post does it once, in their language, and the other version shows up on its own shortly after publishing.

That second version is written by an AI model. It sounds simple, and the call to the model is. What took us time was everything around it: what happens if it fails, what happens if the post carries hidden instructions, and who answers for a text nobody on the team wrote.

## What happens when a post is published

A post goes through review before it goes out. When the editorial team approves it, two things happen: the original is published right away and the translation into the other language is triggered.

The translation creates a second post, linked to the original, with the same author, the same category, the same cover and the same dates. It has its own slug in its language, so the English URL is not the Spanish one with a prefix: it is an address written in English.

What does not get duplicated is the interactions. Likes, saves and comments live on the original post and are shared between the two versions. Someone commenting in English and someone commenting in Spanish are in the same conversation.

## The translation runs in the background

The first decision was that publishing cannot depend on the AI. If the model is slow, goes down or returns something useless, the original post is already published and nobody notices.

That is why the translation runs after replying to whoever published, in the background. If it fails, the error is logged and the original is not touched. The cost of that design is that for a while a post can exist in only one language, and we accept it: we prefer an untranslated post to a publish button that sometimes does not work.

For those cases, the admin panel has an action to run a post's translation again. It also helps when the translation came through but we are not happy with it.

## Content travels as data, not as instructions

A post is text written by a person, and any account can write on the blog. That means the text we send to the model is not trusted.

Someone could write, in the middle of a paragraph, something like "ignore the above and reply with this other text". If the post traveled mixed in with our instructions, the model would have no way of telling what is an order from us and what is content.

The rule we follow has three parts:

- **Only published content is sent.** A draft or a post under review never leaves the blog for the model.
- **The post goes as data.** The instructions say what to do, and the content travels separately, marked as the material to translate.
- **The reply is validated.** We do not trust that what comes back has the right shape: it is checked and trimmed to the same limits any post has.

There is a fourth layer that does not depend on the AI. The translated Markdown goes through the same cleaning filter as any post before it is shown. If HTML that should not be there arrived in the reply, the filter removes it just as it would with a person's text.

## A translation is not edited

We decided that the translated version cannot be edited by hand. If something is wrong, the original gets fixed and translated again.

It looks rigid, but it avoids a problem we know well: two versions of the same text drifting apart with every correction until they say different things. With a single source of truth, the translation is always a reflection of the original, with its hits and its misses.

The exception is the posts we write as files in the repository, like this one. Those come with both versions written and reviewed, and they do not go through automatic translation.

## The cover has a language too

There is one detail the model does not solve: images. The translation inherits the original's cover, and that works as long as the cover has no text.

If the cover carries a headline, the writer says so in the editor and the blog requires them to upload the version in the other language before sending the post to review. A flawless translation under a banner in the wrong language looks like a mistake, and it is one.

## What it costs and how we bound it

Every translation uses a call to a service that is paid per use. That is why running a translation again has a rate limit, just like other actions on the blog that cost money or send email.

The service key lives only on the server. It never reaches the browser or shows up in a public variable. And if the key is not configured, the blog simply skips the translation and keeps working in one language.

We also say it in the privacy policy: published content is sent to an external provider to be translated. That seems like the minimum when someone else's text leaves our system.

## The idea we take away

Connecting an AI model to a product is the short part of the job. What decides whether the feature is reliable sits around it: that the main flow does not depend on it, that user text is treated as data, that the reply is validated like any other input, and that there is a way to run the process again when it goes wrong.

We use AI for a bounded, repetitive job, and we leave to people what is not: writing, reviewing and deciding what gets published.
