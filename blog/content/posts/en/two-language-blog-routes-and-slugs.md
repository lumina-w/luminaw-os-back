---
title: "A blog in two languages: routes, slugs and what is not translated"
date: 2026-11-12
description: "Addresses written in each language, one slug per version and shared likes: the technical decisions behind serving Blog W in Spanish and English."
category: "desarrollo"
tags: [i18n, nextjs, seo, hreflang, blog-w]
cover: "/images/posts/blog-en-dos-idiomas-rutas-y-slugs/cover-en.webp"
translationOf: blog-en-dos-idiomas-rutas-y-slugs
---

Putting a site in two languages looks like a translation job: you move the texts into English and you are done. When we did it with this blog, the texts were the least of it.

The hard questions were different ones. What the address of a page is called in each language, which language to show someone arriving for the first time, and which parts of a post should never be translated.

## Addresses get translated too

The easy way out is a prefix: `/es/posts/mi-post` and `/en/posts/mi-post`. It works, but it leaves half-done addresses, with English words inside a Spanish site.

We decided each language would have the full address in its own language:

| Page | Spanish | English |
|---|---|---|
| Article | `/articulos/mi-post` | `/en/posts/my-post` |
| Category | `/categoria/producto` | `/en/category/product` |
| Profile | `/perfil/wavival` | `/en/profile/wavival` |
| Products | `/productos` | `/en/products` |

Spanish has no prefix because it is the blog's original language. English lives under `/en`.

## A single page on the inside

Having two addresses does not mean having two pages. In the code, each screen exists only once, with an internal name in English.

What does the work is a layer that runs before every page. It takes what the browser typed, converts it to the internal route and tells the page which language applies. The person sees `/articulos/mi-post`, and on the inside it is served by the same screen that serves `/en/posts/my-post`.

That separation brings a rule for whoever writes code: in the code, routes are always written in their internal form and translated at the last moment, when a link is rendered. That way nobody has to remember what a section is called in each language. There is a single map, in a single file.

## Every post has its slug in its language

The slug is the part of the address that identifies a post. The welcome post lives at `/articulos/bienvenida` and at `/en/posts/welcome`.

To get there, each version of a post is its own record, with its language and its slug, linked to the original version. The slug is unique within its language, not across the whole blog, so a post in Spanish and another in English can use the same word without clashing.

There is a consequence that is not obvious: the language switch cannot just change the prefix of the address, because the other version's slug is different. Each post declares what its address is in the other language, and the switch uses that.

## What is not duplicated

If each version is a separate record, likes could be split in two as well. A post would have 40 in Spanish and 12 in English, and two comment threads that cannot see each other.

We decided against it. Likes, saves and comments belong to the original post, and both versions share them. When someone likes the English version, the system works out which one is the original and stores it there.

To us a post is one idea written twice, not two posts.

## Guessing the language without getting in the way

On the first visit, if the person's browser asks for a different language from the address they opened, the blog takes them to the equivalent version. That preference is saved, and from then on what the person picks with the language switch wins.

That redirect has important exceptions. It does not apply to search engines or to the previews that messaging apps generate when someone shares a link.

The reason is that a shared address must always show the same thing. If someone sends the link to a post in Spanish, the preview has to be the one for that post, no matter which language the server generating it is set to.

## Texts are checked at build time

The interface texts live in two dictionaries, one per language. Spanish is the source of truth, and the English dictionary is required to have exactly the same keys.

That requirement does not depend on anyone's memory. If a text is added in Spanish and forgotten in English, the project does not compile. An untranslated button does not reach production, because it does not get past the machine of whoever wrote it.

The same goes for what is not on screen: emails, notifications and error messages go out in the language of each account.

## Telling search engines what is what

Two versions of the same content can look like duplicate content to a search engine. To avoid that, each page declares its canonical address in its own language and announces where its version in the other one is.

The sitemap lists every page once per language, and there is a feed per language. So whoever searches in English finds the English version, and whoever searches in Spanish, the Spanish one.

## The key idea

Internationalizing is not translating strings. It is deciding which things are the same in both languages and which are different.

On this blog, the page, the interactions and the identity of the post are one. The address, the slug, the texts and the banner are two. Drawing that line at the start saved us from rebuilding half the application later.
