# Open-source maintainer guide

Rakit Studio is a self-hosted planning workspace for freelance web projects. It turns a brief into reviewable requirements, architecture, a visual prototype, implementation tasks, QA notes and a handover package. The repository is the application source; it is not a generated client website.

## What is included

- React/Vinext web app with a local SQLite database.
- BYO-model adapters for Claude, OpenAI, Gemini, OpenAI-compatible APIs and Ollama.
- Manual prompt/export/import mode when no provider API is configured.
- Versioned PRD, architecture, QA and handover documents.
- Task dependencies, evidence notes, exports and a local coding-agent CLI.
- Unit/API tests, production smoke tests, CI configuration and Docker Compose.

## Fast local setup

Requirements: Node.js 22.13 or newer (Node 24 LTS is recommended).

```bash
git clone https://github.com/RevokatusIvo/rakit-studio.git
cd rakit-studio
npm ci
npm run dev
```

Open `http://127.0.0.1:3000`. The first account created on a fresh local database becomes the owner. There are no default credentials. Runtime data, encryption keys and uploaded references stay under `data/`, which is intentionally ignored by Git.

For a production-style local check:

```bash
npm run typecheck
npm test
npm run build
npm run test:production
```

## Provider setup

Open **Model & API → Tambah model** and enter the provider, model ID, base URL and your own API key when required. Keys are encrypted server-side and are never intended for commits, exports or client-side storage. Read [PROVIDERS.md](PROVIDERS.md) for protocol details and [SECURITY.md](../SECURITY.md) before exposing an instance beyond loopback.

Local subscription connectors run the unmodified official Codex and Claude Code CLIs using each CLI's own sign-in. Start with `npm run dev:subscriptions`, then connect in Model & API. Rakit does not collect subscription tokens or implement a Claude.ai OAuth proxy. See [SUBSCRIPTIONS.md](SUBSCRIPTIONS.md) for the setup and local-owner restrictions. API adapters, manual mode and Ollama remain available independently.

Manual mode is a first-class path: copy the generated prompt to the model or coding agent you already use, then import the complete response. This keeps the app useful without making provider calls from the repository.

## Contribution workflow

1. Open an issue describing the user problem and the smallest acceptable behavior.
2. Read [ARCHITECTURE.md](ARCHITECTURE.md) and the contributor rules in [CONTRIBUTING.md](../CONTRIBUTING.md).
3. Keep provider calls behind adapters and add local fixture tests; do not put live keys in tests.
4. Run the checks above, explain any skipped browser or Docker checks, and open a focused pull request.
5. Do not commit `data/`, `.env`, `.rakit/`, build output, screenshots containing private data or generated client workspaces.

Security reports should follow [SECURITY.md](../SECURITY.md), not a public issue.

## Scope and non-goals

Rakit plans and coordinates work; it does not execute generated shell commands, deploy client applications, resell model access or guarantee that a completed task is correct. Provider availability, model pricing, hosting and domain costs belong to the operator. A deployment exposed to a network needs a trusted HTTPS proxy, a carefully configured `RAKIT_ORIGIN`, backups and an operational access policy.

## License and attribution

The application is MIT-licensed. See [LICENSE](../LICENSE). Third-party packages retain their own licenses. The project intentionally does not include private prompts, paid content or proprietary source from any researched product.
