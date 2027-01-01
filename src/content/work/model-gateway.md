---
order: 3
title: AI model gateway
role: Maintainer
stack: [Go, AWS, OpenAI, Observability]
summary: >-
  Our team’s gateway sits between every AI request in the company and the cloud or on-prem
  providers behind it. It controls cost, routes traffic, and gives us visibility into usage. It
  takes the tokens our OAuth service issues, so we know who is using what.
---

- Added support for new models from our existing AWS provider as they were released.
- Built a model discovery API for Codex, designed by reading the Codex codebase and studying how
  OpenRouter approaches the same problem.
- Onboarded OpenAI as a new cloud provider.
