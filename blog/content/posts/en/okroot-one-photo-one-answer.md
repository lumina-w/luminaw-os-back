---
title: "OKroot: one photo, one clear answer"
date: 2026-11-12
description: "OKroot reads food labels and gives a verdict based on your profile: celiac disease, diabetes or lactose intolerance. This is how we thought about the product."
category: "producto"
tags: [okroot, product, nutrition, ai, offline-first]
cover: "/images/posts/okroot-una-foto-una-respuesta/cover-en.webp"
translationOf: okroot-una-foto-una-respuesta
---

A person with celiac disease in a supermarket does something the rest of us do not: they turn over every package. They read an ingredient list in tiny print looking for wheat, barley, rye and every name gluten hides behind.

If they also have diabetes, they read the same label again with a different question in mind. And if they cannot tolerate lactose, a third time.

[OKroot](https://okroot.co) comes from that scene. It is a nutrition app for celiac disease, diabetes and lactose intolerance, and today it is in early access. This post covers the three principles we built it on.

## One photo, one clear answer

The first principle is the shortest. The person takes a photo of the label and gets a verdict: yes, careful or no.

We chose three words on purpose. A compatibility percentage or a score out of ten forces you to interpret, and someone standing in front of a shelf does not want to interpret, they want to decide.

Under the verdict is the detail for whoever needs it: the brand, the macronutrients, the risk of cross-contamination and the hidden ingredients, those technical names behind which there is gluten, sugar or dairy.

## Saying "I do not know" is an answer too

There are two more results that are neither yes nor no, and we think they are the most important ones in the product.

The first shows up when a food can be eaten but is better paired with something. The app says so and suggests what to pair it with.

The second is admitting there is no data. If the photo came out blurry or low resolution, OKroot does not guess: it explains why it could not read it and asks for another. And if the information is not enough to decide, the result is "no data".

In a product that uses artificial intelligence to read images, this is the decision we guard the most. A model can always produce an answer that sounds confident. For someone with celiac disease, a made-up "yes" is worse than no answer at all.

## Restrictions combine

The second principle comes from a simple fact: conditions do not arrive one at a time. There are people with celiac disease and diabetes, or with diabetes and lactose intolerance.

That is why the verdict is not a single light. It crosses the conditions in the profile and shows one row for each. A yogurt can be fine for celiac disease, bad for lactose and a caution for diabetes, and the person sees all three at once.

The profile goes beyond the three conditions. Each person can record their own triggers, those foods that disagree with them even if no chart says so, and the app takes them into account.

## A tool, not a medical app

The third principle is a limit. OKroot helps you decide, but it does not diagnose and it does not replace anyone.

We say it inside the product, not on a legal page nobody opens. Every result carries the same sentence: it is an aid to decide, it does not replace your doctor's judgment.

That limit also defines what we do not build. There are no treatment recommendations and no medication adjustments. There is clear information about a package you are holding.

## What happens after the label

Scanning solves the moment of buying. The rest of the day is covered by other parts of the app:

- **Diary:** meals by time of day, along with a short record of how you felt: skin, glucose and energy. The idea is to be able to connect what you ate with how you were.
- **Recipes:** a library filtered by your conditions and your confirmed triggers. Only what you can actually eat shows up, and a shopping list comes out of it.
- **Weekly summary:** a look at the week, with water intake and, for people with diabetes, a specific glycemic load view.

The diary works offline. Meals, favorites and shopping items are saved on the phone and sync when the signal returns, because supermarkets and kitchens do not always have good coverage.

## Design decisions that come from the principle

If the promise is a clear answer, the screen has to keep it. The verdict is the largest text in the whole app and it comes in with a short animation, which turns off if the person asked their phone to reduce motion.

The three states each have their own color, but they never rely on color alone: they always come with the word. Someone who cannot tell green from red well reads "yes" or "no".

Voice is part of the design too. The app speaks plainly, in short sentences and without a clinical tone. Reading labels is tense enough without adding the language of a doctor's office.

## The key idea

OKroot does not try to know more than a nutritionist. It tries to take away from a person the job of reading small print three times in every aisle.

What we learned designing it applies to any product that uses artificial intelligence: the useful answer is the one you can follow without interpreting it, and the honest answer includes being able to say it does not know.
