---
title: A team of bots, one lane each
type: flow
summary: "How Folio gets built: engineer bots that own a lane, a staff bot that merges, and me testing on my&nbsp;phone."
order: 2
---

Folio isn’t built by one agent in one chat. Each engineer bot owns a lane, like the web app or a piece of the backend, and works on its own branch. A staff bot reviews their work and merges it. I sit at the end of the line, testing builds on my&nbsp;phone.

Lanes matter more than prompts. When two agents can touch the same file, they spend their time undoing each other. When each one owns a lane, the conflicts show up in one place: the&nbsp;merge.

The staff bot is the only one that sees the whole codebase at once. Its job is to say no, keep the main branch working, and tell me what changed in words I can check against the&nbsp;app.

## Still to write

How the lanes are split, what the staff bot checks before it merges, and where this still breaks.
