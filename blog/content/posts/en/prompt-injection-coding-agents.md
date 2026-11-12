---
title: "Your coding agent reads everything: prompt injection in the dev workflow"
date: 2026-11-12
description: "AI agents read issues, comments and web pages, and cannot tell data from an order. What prompt injection is and how we handle it when working with agents."
category: "seguridad"
tags: [security, ai, prompt-injection, agents, appsec]
cover: "/images/posts/prompt-injection-agentes-de-codigo/cover-en.webp"
translationOf: prompt-injection-agentes-de-codigo
---

For years, the most repeated rule in web security was not to trust what the user types. A form is an input, and every input gets validated before it is used.

The artificial intelligence agents that write code today change the size of that rule. An agent does not receive a form: it reads a whole repository, the comments on a pull request, the output of a test, a documentation page. All of that is input, and almost none of it was written by whoever gave it the task.

At Lúmina W we work with agents every day. They open branches, propose changes and review pull requests. That is why this topic stopped being theoretical for us a while ago.

## What prompt injection is

A language model takes text in and produces text out. The problem is that instructions and data reach it through the same channel, as a single sequence of words.

Prompt injection takes advantage of that. Someone writes, inside what should be data, something that looks like an instruction, and the model follows it. OWASP places it first on its list of risks for applications built with language models.

Anyone who has worked in web security recognizes the pattern. It is the same family as SQL injection: an input that manages to be interpreted as an order. The difference is uncomfortable. In SQL there is a root fix, parameterized queries, which fully separate the order from the data. With language models that separation does not reliably exist yet.

## The version that worries us is the indirect one

Direct injection is easy to picture: someone types "ignore your instructions" into the chat. It tends to be a bounded problem, because the attacker is the user themselves.

The indirect one is different. The attacker does not talk to the model. They leave the text somewhere the model will read later: a web page, a document, an email.

In 2025 a case was published that showed it clearly, known as EchoLeak, in a widely used office assistant. A single crafted email was enough for the assistant, while processing it, to end up leaking internal information. The affected person did not have to click on anything.

## Why a coding agent is a natural target

An assistant that only talks can, at worst, say something false. An agent does things: it runs commands, changes files, opens pull requests, calls services.

Now think of everything it reads while it works:

- The title and description of an issue, which anyone can open on a public repository.
- The review comments on a pull request.
- The README and the code comments of a dependency.
- The logs of a test that failed.
- A documentation page it looked up to settle a doubt.
- The description of the tools it has connected.

Each of those is a place where a third party can leave text. If the agent treats that text as an order, whoever wrote it has just inherited the agent's permissions.

## Three rules we follow

We do not have a definitive solution, and we distrust anyone who claims to. What we do have is working rules.

### What the agent reads is information, not instructions

Orders come from a single source: the person who assigned the task. A comment on a pull request, however imperative it sounds, is data to be evaluated.

If that comment asks for something outside the task, more permissions or an action nobody expected, the agent does not run it. It reports it and asks.

We apply the same in our products. When one of our systems sends user content to a model, that content travels marked as material to process, separate from the instructions, and the reply is validated before it is used.

### Minimum permissions and a ceiling that does not depend on the model

Asking the model to "ignore injection attempts" is not a security control. It is a suggestion that can fail against a well enough written text.

The real control sits outside the model. An agent that reviews code does not need to be able to deploy to production. One that drafts documentation does not need to read secrets. Each agent has a closed list of what it can do, and that list is enforced by the system, not by the agent's good will.

That way, when an injection works, and one of them will, the damage goes only as far as the permissions went.

### Irreversible actions go through a person

There are actions that cannot be undone: deploying to production, deleting data, sending an email to customers, rotating a key.

In our workflow, an agent can take a change as far as the integration environment with nobody stepping in. The step to production is always approved by a person, by hand. It is not distrust of the tool: that step is the only one with no way back.

## What is still unsolved

It would be dishonest to close with a list of good practices and call the problem finished.

Filters that try to detect injections help, but they can be evaded. Separating instructions from data lowers the risk, it does not remove it. And the more tools are connected to an agent, the more places there are for someone else's text to come in.

There is also a less technical risk. An agent produces changes faster than a person can read them. The temptation is to approve without reviewing, and a well disguised malicious change counts on exactly that.

## The key idea

The useful question is not whether an agent can be fooled, because the answer is yes. The question is what it can do when it is.

Designing with that question leads to unglamorous decisions: small permissions, well defined sources of instructions and a person at the only step that cannot be undone. It is the same old discipline of security, applied to a new collaborator that reads everything it finds.
