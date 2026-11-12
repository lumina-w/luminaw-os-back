---
title: "1 px borders and zero shadows: the Blog W design system"
date: 2026-11-12
description: "Why this blog uses no shadows, barely rounds its corners and keeps blue for action: the rules behind the Blog W design system."
category: "diseno"
tags: [design, design-system, typography, accessibility, blog-w]
cover: "/images/posts/sistema-de-diseno-blog-w/cover-en.webp"
translationOf: sistema-de-diseno-blog-w
---

There is a quick way to tell whether a product has a design system: look at what repeats. On this blog three things repeat, and none of them is an ornament. A 1 px line, an almost square corner and a blue that only shows up where you can click.

Designing a blog sounds like picking a template. We were interested in the opposite: a small set of rules we could explain and hold on to when the blog grew beyond the screens we drew at the start.

## Sober, almost square, editorial

Those three words are the direction of the system, and each one rules things out.

**Sober** rules out the decorative. **Almost square** rules out the very rounded corners that make everything look like a mobile app. **Editorial** puts text at the center: the blog exists to be read, and the interface should step back when someone is reading.

## Hierarchy is drawn with borders

The most visible decision is that there are no shadows. None.

Shadows are used to say "this sits on top of that". We say it with 1 px borders. A card, a form or a menu is separated from the background with a line, not with a blurry gradient.

There are two border weights. A light one, to mark limits without drawing attention, and a dark one, the same color as the text, for the dividers that structure a page the way a rule would in a newspaper.

Radii follow the same idea: 0, 2 or 4 pixels. The full circle exists for one thing only, avatars, because a face is in fact round.

## Blue is only action

The brand blue has one job: pointing at what can be done. Primary buttons, links, keyboard focus, the reading progress bar.

We do not use it to decorate a title or to fill a background for no reason. When a color shows up everywhere, it stops meaning anything. By holding it back, whoever lands on a new page finds the main action without looking for it.

The rest of the palette is deliberately short: an almost white background, white for cards, a soft gray for resting states and three levels of text, from the main one to the one used for metadata.

The brand dark frames the page. The navigation and the footer always sit on that background, and so do code blocks and the newsletter band. Everything else is light.

## Two typefaces and one voice in capitals

We use two families. One for headings, heavy and with the letters slightly tightened, which sets the editorial tone. Another for body text, made to be read in long paragraphs.

There is a third voice that is not a new family but the system's monospaced font: in capitals and with the letters spread apart, for metadata. Dates, categories, reading times. It is the way of saying "this is a piece of data, not a sentence".

Heading sizes are not fixed. They grow with the width of the screen between a minimum and a maximum, so we do not need a list of jumps for each device.

## The only ornament is geometric

The system allows itself one decorative element: the covers. They are compositions of flat, angular shapes, an echo of the logo.

A post without its own image is not left with a gray gap. It gets a cover generated from its category and its address: a security post may get a lock or a shield, a development one a diagram or some branches. The same input always produces the same cover, so a post does not change its face between visits.

The banners we do design for each post follow that grammar: dark background, flat shapes that mimic the product being discussed and a short headline.

## What the design did not draw

The original design covered the main screens: the home, the article, the categories. The blog needed many more: signing in, the editor, the account, notifications, the admin panel.

We did not design them one by one. We built them from the same pieces that already existed: the primary and secondary button, the text field, the tag, the notice, the panel.

That is the real test of a system. If building a new screen means inventing a component, the system is missing something. If combining what is there is enough, it is doing its job. The pieces the design did not include, like pagination or the confirmation dialog, came out of the existing primitives.

## Designing also means it works without a mouse

Part of the system does not show in a screenshot. Keyboard focus is always visible, with an outline in the same action blue. Menus are navigated with the arrow keys and closed with Esc. There is a link to jump straight to the content, which only appears when navigating by keyboard.

Animations are few and they turn off if the person asked their system to reduce motion. And changes that happen without reloading the page, like a notice or search results, are announced to screen readers.

## The key idea

A design system is not a library of pretty components. It is a short list of decisions that can each be said in one sentence: borders give order, blue acts, text leads.

When a new screen respects those three sentences, it feels like part of the blog even if nobody drew it before.
