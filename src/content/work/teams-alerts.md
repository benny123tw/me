---
order: 7
title: Teams alerts from CI
role: Side project that stuck
stack: [TypeScript, Bun, Gitea Actions, Power Automate, Adaptive Cards]
summary: >-
  We wanted alerts in Microsoft Teams like the ones people build for Slack, but a Teams app or bot
  wasn’t an option for us. Then I found that Power Automate could do it, and built an action that
  lets any CI run post to Teams.
lesson: >-
  A small tool can show people what is possible. Once they saw what Power Automate could do, they
  built things I never planned, such as infrastructure alerts sent through Outlook.
---

- Wrote it by hand in TypeScript on Bun, before AI agents took off. CI calls a Power Automate
  workflow, which posts an Adaptive Card to Teams.
- Posts when a pull request opens and when CI finishes. When a run fails, it mentions the person who
  started it, so the right person sees it first.
- Tried it on our end-to-end tests first, then brought it to frontend and backend projects.
- Built it in my spare time, like many of my CI actions, because I wanted our work to go better.
