# AGENTS.md: luminaw-os-back

Instructions for any AI coding agent working in this repository.

## Lúmina W agent standard (mandatory)

Every agent (Claude Code, Codex, Cursor, Copilot or any other), on anyone's
machine or in CI, follows [`.agents/agent-standard.md`](.agents/agent-standard.md):
the Lúmina W agent standard (branches, commits, verification, collision
checks, PRs, merge limits, docs, developing inside the container). It is a
byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards` (`v0.16.1`): never edit it here; change it
there and recopy it. This file and `CLAUDE.md` add only what is specific to
this repo and win where they overlap.

## This repository

What the repository is, its commands and its constraints are in
[`README.md`](README.md) and [`CLAUDE.md`](CLAUDE.md).
