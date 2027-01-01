---
order: 2
title: OAuth service and SDKs
role: Five SDKs, now API performance
stack: [Go, Node.js, Python, Java, PHP, Rust, OAuth 2.0, Gitea]
summary: >-
  Our team’s OAuth service is the single sign-in for the company’s CLIs, web apps, and AI tools. I
  built the SDKs that let any team get a working token from code, and I’m now working on the
  performance of the API behind them. My manager wrote the Go SDK; I carried its design to Node.js,
  Python, Java, PHP, and Rust.
lesson: >-
  Most SDKs on the market give users every option. Ours deliberately doesn’t, because our users are
  colleagues who just need a working token, and every option is one more thing to support. It taught
  me that design is always a trade-off, and the right one depends on who it’s for.
---

- Studied what is idiomatic in each language so every SDK feels native to its developers, with AI
  agents writing the code to that design.
- Set up each language’s release flow, publishing from our Gitea repositories to the company’s
  Gitea registry, and wrote the user documentation.
- Agreed the public API contract with the team and chose a simple, fixed SDK over a fully
  configurable one, with no custom caching or token-rotation rules. Most users just need a working
  token, and fewer options keep support simple.
- Now working with the team on an API review flow and SemVer versioning for every SDK release.
