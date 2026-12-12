---
title: "Kairo: measuring habits without streak theater"
date: 2026-11-12
description: "Kairo is the habit app we are building at Lúmina W: a minimum and a target per habit, a read-only calendar and an archive for what is already learned."
category: "producto"
tags: [kairo, product, habits, pwa, offline-first]
cover: "/images/posts/kairo-habitos-sin-teatro-de-rachas/cover-en.webp"
translationOf: kairo-habitos-sin-teatro-de-rachas
---

You have been drinking water for 41 days in a row. On day 42 you have a flight, a meeting that runs long and a phone with no battery. The streak goes back to zero, and with it the urge to open the app the next day.

That moment is what made us start [Kairo](https://kairo.co). Not because streaks are bad, but because most habit apps measure the wrong thing and punish exactly the day life gets complicated.

Kairo is an installable web app to create, track and measure habits. It is under construction: it cannot be used yet. This post covers the product decisions we have already made and why.

## The problem with one checkbox a day

We saw two kinds of habit apps. The ones that measure nothing, because everything comes down to ticking a box, and the ones that measure a streak that dies on a single bad day.

There are three more problems around that. The plan lives in the calendar and the execution somewhere else, so nobody compares the two. Focus timers are separate apps that do not feed the habit record. And almost everything needs a connection, which is exactly what is missing at the gym, on the commute or with the phone in flight mode.

## Minimum and target: two different questions

In Kairo every habit has a unit, a minimum and a target. Liters of water, minutes of study, hours of deep work.

The minimum answers "did I keep the habit?". The target answers "did I do it fully?". They are different questions and they deserve different answers.

An example: water, with a minimum of 1.5 liters and a target of 2. If during the day you log 0.5, 0.7 and 0.4 liters, you add up to 1.6. You met the minimum and did not reach the target. The habit stays alive, and the record is honest about what happened.

Logs from the same day are added, never averaged. And you can log a zero: an explicit "nothing today", which does not count as met but is not hidden either.

## Habits you quit count too

Not every habit is built. Some are dropped: smoking, ordering takeout every night, checking the phone in bed.

For those, Kairo counts clean days since the last relapse. A day with no relapse logged counts as clean once it closes, without having to go in and confirm it. The idea is that quitting something should not turn into one more daily chore.

## The calendar is read, not written

A lot of people already plan their day in Google Calendar. We decided not to compete with that. Kairo reads the calendar blocks and lets you link a habit to them, but it never writes to the calendar.

With that link comes the comparison we cared about: planned versus real. If you set aside two hours to study, the focus session attaches to that block and the dashboard shows how much of the plan actually happened.

There is one rule we are careful with: only real focus time counts. A paused session adds nothing while it is paused.

## A learned habit leaves the list

Most apps assume a habit is tracked forever. We think the goal is for it to stop needing tracking.

After 30 consecutive periods met, the habit moves to the Archive on its own. It is considered learned, it leaves the daily list and it keeps its whole history. Anyone who wants to keep logging it can do so from there.

A daily list that only grows ends up not being opened. One that empties when things go well gives a reason to come back.

## Gamification without pressure

Kairo has coins, but no leaderboards and no comparison with other people. Every account is isolated and there is nothing social.

Coins are earned when a period closes as met, not when a box is ticked. They are used to buy a streak freeze, which is applied to a failed period within 48 hours of its close.

That freeze is our answer to the flight on day 42. It has limits so it does not become a cheat: you can hold at most three, a protected period earns no coins and it does not count toward the automatic archive either. It protects the streak, it does not pretend the day went well.

## What Kairo is not

Deciding what not to do mattered as much as the rest. In its first version, Kairo:

- Is not a calendar. It reads Google Calendar and nothing else.
- Is not a social or team product.
- Does not connect to watches or health devices.
- Is not a task or project manager.

All of that is written down for later, and only written down. Until the first version is complete, nothing else goes in.

## How we are building it

Kairo works offline by design. Logging a habit or running a session never depends on the network: changes are saved on the device and sync when the signal returns.

It ships in Spanish and English from day one, in the app, in the emails and on the site. And dates are computed in each person's timezone, because "today" is not the same in Medellín as in Madrid.

Before writing code we put the product rules in writing, edge cases included, along with the API contract. The code is tested against that contract.

## The next step

Kairo is in its build phase and we keep working on the app. When it is ready to use, we will say so here.

In the meantime, the idea behind it fits in one sentence: a habit is measured by what you did, not by how many days in a row you managed not to fail.
