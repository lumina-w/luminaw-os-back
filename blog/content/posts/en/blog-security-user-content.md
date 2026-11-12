---
title: "A blog where anyone can write: what we protect before publishing"
date: 2026-11-12
description: "Clean Markdown, moderated comments, images checked by their bytes and limits that fail closed: the security of a blog open to its community."
category: "seguridad"
tags: [security, appsec, markdown, csp, blog-w]
cover: "/images/posts/seguridad-blog-contenido-de-usuarios/cover-en.webp"
translationOf: seguridad-blog-contenido-de-usuarios
---

A single-author blog has a simple security model: whoever writes is trusted. Ours does not work that way. Anyone can create an account, write a post, comment and upload images.

The moment that door opens, everything that comes in stops being trusted: the text, the files, the links and even the number of times someone tries something. These are the decisions we made so the blog can be open without being naive.

## The text of a post is not trusted

Posts are written in Markdown, and Markdown lets you mix in HTML. That is the classic risk: a post that includes a script and runs it in the reader's browser.

That is why the content of every post goes through a cleaning filter before it is shown. The filter works from a list of what is allowed, not of what is forbidden: anything not on the list is removed. To the default list we only added what is needed to embed video.

That list does not grow for convenience. Every new tag is a new surface, so the internal rule is that it is not touched without a concrete reason.

Comments are stricter still: they accept a light Markdown and no HTML at all.

## A post does not publish itself

The second defense is not technical. No community post goes straight out: it waits in review and a person from the editorial team approves it or sends it back with a note.

Editing an already published post sends it back to review. Otherwise it would be enough to publish something harmless and change it afterwards.

## Comments that wait for review

Comments do get published instantly, because a conversation with delays is not a conversation. But they go through automatic moderation that holds the ones carrying blocked terms or too many links, the usual signature of spam.

A held comment is only seen by its author, with a label saying it is under review, and by the team. Nobody else can see it or reply to it until it is approved.

## Images are identified by their bytes

Uploading an image looks harmless until the file is not what it claims to be. The name ends in `.png` and the browser sends a content type, but both of those are controlled by whoever uploads the file.

The blog trusts neither. It reads the first bytes of the file and decides the type from what it really contains. It only accepts JPG, PNG, WebP and GIF. SVG files are left out on purpose: they are images that can carry scripts inside.

On top of that, every upload requires a session and goes through a single server route. The key that allows writing to storage never reaches the browser.

## Limits that fail closed

Every action that sends an email, accepts a password or writes content has a rate limit: signing up, signing in, asking for a password change, commenting, uploading images.

The interesting part is what happens when the limiter itself fails. There are two possible answers and we chose both, depending on the action:

- **Fail closed:** if the limiter does not respond, actions on credentials and tokens are blocked. Someone who manages to take it down must not win unlimited attempts against a password.
- **Fail open:** everyday actions, like liking or commenting, keep working. A problem in the limiter cannot take the whole site down.

Sign-in also has a temporary lock on the account after several failed attempts.

## Tokens that are useless if they leak

The links to verify an email, reset a password or accept an invitation carry a token. In the database we do not store that token, but its hash.

The real token only travels in the link that reaches the inbox. If someone read that table, they could not use what they find to activate an account or change a password.

Passwords follow the same logic, with a hashing algorithm designed to be slow. And changing the password closes every open session for that account.

## Permissions are read from the database

The session travels in a signed token, but we do not use it to decide who is an admin or who owns a post. Those permissions are looked up in the database on every request.

The reason is practical: a token says what was true when it was issued. If an account is suspended or changes its password, that old token stops being valid even if it has not expired yet.

## The browser helps too

Several defenses live in the headers the server sends with every page:

- **Content policy with a nonce:** every response carries a single-use code, and only scripts that carry it run. If a foreign script managed to slip into the page, the browser does not run it.
- **No frames:** the blog cannot be embedded inside another site, which cuts off attacks that trick people with clicks.
- **Origin check:** requests that change data are rejected if they come from another site.
- **Third-party scripts with consent:** analytics is not loaded until the person accepts cookies.

## The key idea

None of these measures is exotic. What makes them work is applying them every time, as project rules and not as patches: all user text is cleaned, every file is verified, every sensitive action has a limit and every permission is looked up at the source.

If you find a vulnerability in the blog, write to us at contact@luminaw.co before publishing it. We would rather fix it with you.
