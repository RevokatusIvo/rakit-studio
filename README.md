# Rakit Studio

**Your brief. Your models. Your workflow.** An open-source, self-hosted workspace for turning freelance website briefs into requirements, design prototypes, implementation tasks, and coding-agent handoffs.

Rakit supports **Claude, OpenAI, Gemini, OpenAI-compatible endpoints, and Ollama** through provider adapters. Bring your own API key or local model. A manual prompt/export/import workflow also works without an API connection.

![Rakit workspace](docs/assets/dashboard.jpg)

## What you can do

- Manage separate projects, client briefs, scope, stack preferences and clarification answers.
- Generate, edit, revise and restore PRD, architecture, QA and handover documents with version history.
- Design a responsive HTML/CSS prototype, inspect desktop/mobile previews, edit code and keep prototype versions.
- Generate a task dependency graph, manage a board, record blockers and require verification notes before completion.
- Discuss project context with one model or compare 2–4 models. Apply document revisions explicitly.
- Upload screenshots, text/code references, text PDFs and DOCX files. Image transmission to models is opt-in.
- Choose different models for clarification, PRD, design, tasks and chat. Configure custom model IDs and advanced parameters.
- Export Markdown, text PDF, JSON backup or a ZIP handoff. Import backups without losing document versions or task evidence.
- Use six brief templates, original downloadable static/React code starters, and a private design showcase.
- Connect a coding agent with a revocable API token. Index a repository locally and opt in to syncing context.

The application is free software. **Provider inference, domain names and hosting may cost money.** A chat subscription does not automatically include API access. Rakit creates plans/prototypes and coordinates your coding agent; it does not execute generated code or automatically deploy client websites.

For a maintainer-oriented overview, contribution workflow and release boundaries, see [the open-source maintainer guide](docs/OPEN_SOURCE.md).

## Quick start

Requires **Node.js 22.13+**; **Node 24 LTS** is recommended. Windows, macOS and Linux are supported by the source. The current verification environment is Windows with Node 24; see [verification](docs/VERIFICATION.md) for the exact checks performed.

```bash
git clone https://github.com/RevokatusIvo/rakit-studio.git
cd rakit-studio
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Create the first account to initialize your personal workspace. No email service or external identity provider is required. There are no default production credentials.

Optional configuration:

```bash
# macOS / Linux
cp .env.example .env

# PowerShell
Copy-Item .env.example .env
```

Configuration is optional for a local install. SQLite and the generated encryption key live in `data/`, which is ignored by Git. Keep that directory private and back it up together. The application never writes keys to browser localStorage.

For production:

```bash
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

Put a trusted HTTPS reverse proxy in front of the app when exposing it beyond your machine. Set `RAKIT_ORIGIN` to its exact public origin so cookie security and mutation-origin checks match. Set up the first owner locally before making the instance reachable. New account registration is disabled after the first account unless `RAKIT_ALLOW_SIGNUP=true` is explicitly configured.

## Use a model

Open **Model & API**, choose **Tambah model**, then provide:

1. A display name and provider/protocol.
2. The actual model ID available to your account or local server.
3. The base API URL and, when needed, your own API key.
4. Output token limit and optional parameters supported by that model.

Save the configuration, then optionally press **Tes**. This sends a small real request to that provider and can consume tokens. Map models to stages, or override the selection each time you generate an artifact.

| Adapter            | Base URL convention                                | Notes                                                                                          |
| ------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Anthropic / Claude | `https://api.anthropic.com/v1`                     | Native Messages API, configurable API version and optional workspace ID.                       |
| OpenAI             | `https://api.openai.com/v1`                        | Responses API or Chat Completions. Reasoning parameters can be added as JSON.                  |
| Gemini             | `https://generativelanguage.googleapis.com/v1beta` | Native generateContent API. Enter the model ID without an endpoint suffix.                     |
| OpenAI-compatible  | Your provider's base API URL                       | Chat Completions or Responses. Choose `max_tokens` or `max_completion_tokens` as appropriate.  |
| Ollama             | `http://localhost:11434`                           | Native `/api/chat`; use an installed model ID. No API key required for a typical local server. |

Adapters support text and opt-in reference images. The chosen model must actually support the modality and request parameters. Unsupported models return a visible error; there is no silent switch to another paid model. Provider/model live availability is not guaranteed by this repository. [Adapter details and official references](docs/PROVIDERS.md).

### No API key? Manual mode

Select **Mode manual** in any AI action. Copy the generated prompt into the chat or coding agent you already use, then paste the full output back into Rakit. PRD and documents use Markdown; clarification, design and task generation use the JSON schema embedded in the prompt. Invalid JSON produces an editable error without replacing existing work. This is also useful for comparing model output before storing it.

## A typical project

1. Create a project from a client brief or brief template.
2. Save the brief, generate clarification questions, and record answers/assumptions.
3. Create a PRD, then technical architecture and an original visual prototype.
4. Generate tasks; review scope, acceptance criteria and dependencies.
5. Export the ZIP or agent prompt. Open the client repository in your coding agent.
6. Have the agent implement one task, verify its actual behavior and record the result.
7. Use QA/handover documents to prepare delivery; document anything still unverified.

`done` is a recorded claim with evidence, not an automatic certification of correctness. Rakit prevents empty completion notes, dependency bypasses and silent edits to started tasks. The human/agent still has to perform meaningful checks.

## Coding-agent CLI

Create a token in **Model & API → Hubungkan coding agent**. Tokens are shown once and can be revoked. Set credentials in environment variables, not command-line flags:

```powershell
# PowerShell
$env:RAKIT_URL = 'http://127.0.0.1:3000'
$env:RAKIT_TOKEN = 'PASTE_YOUR_TOKEN_HERE'
npm run cli -- doctor
npm run cli -- projects
npm run cli -- plan PROJECT_ID
npm run cli -- next PROJECT_ID
npm run cli -- task PROJECT_ID TASK_ID start
npm run cli -- task PROJECT_ID TASK_ID complete --note "Actual checks, results and relevant files"
```

```bash
# macOS / Linux
export RAKIT_URL=http://127.0.0.1:3000
export RAKIT_TOKEN='PASTE_YOUR_TOKEN_HERE'
npm run cli -- next PROJECT_ID
```

The project ID is in the workspace URL (`?project=...`) and CLI project list. `fail --note` records a blocker. `reset --note` reopens a task for retry; reopening completed work also requires `--reopen`, and cannot invalidate a dependent task that has started.

### Repository context

```bash
npm run cli -- index --root /path/to/client-repo
# Review /path/to/client-repo/.rakit/context.json first.
npm run cli -- sync PROJECT_ID --root /path/to/client-repo --confirm

# Optional selected source snippets, after inspecting the generated context:
npm run cli -- index --root /path/to/client-repo --snippets
npm run cli -- sync PROJECT_ID --root /path/to/client-repo --snippets --confirm
```

Indexing never uploads anything. Default context contains paths, sizes and framework names, without raw source. Snippets are opt-in, bounded, and filtered. The scanner respects nested `.gitignore`/`.rakitignore`, skips symlinks, credential files, environment files, build output and common secrets. It is a heuristic, not proof that source is free of secrets. Sync refuses detected secrets and requires `--confirm`; data goes only to your configured Rakit instance. The reference may subsequently be sent to a model when you explicitly generate an artifact. Add `.rakit/` to the client repository's ignore file.

Install the optional [agent skill](skills/rakit-agent/SKILL.md) into the coding agent's supported skill directory, or use the exported `AGENTS.md`. No dependency on Codex is required for the web app.

## Docker

```bash
docker compose up --build
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The named volume persists both database and encryption key. For host Ollama, configure `http://host.docker.internal:11434` rather than container-local `localhost`. Use your existing TLS proxy for external access. Docker build/runtime validation status is recorded in [verification](docs/VERIFICATION.md).

## Development

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:production
npm run test:e2e
```

Browser regression tests use the existing production build, Playwright and an isolated data directory. Install the test browser with `npx playwright install chromium` (Linux CI uses `--with-deps`). Production smoke tests start/stop their own isolated server and exercise all provider protocols through loopback fixtures. Unit/API tests never require live provider credentials. See [architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [contributing](CONTRIBUTING.md) and [security](SECURITY.md).

## What's intentionally outside the app

- No resold premium-model access, subscription billing, coaching service or community platform.
- No autonomous shell execution, GitHub push, production deployment or client communication.
- No OCR for scanned PDFs, image generation service or arbitrary vendor-specific agent API adapter.
- PDF export is a text document; Markdown/JSON/ZIP retain the original Unicode and structured content.

These boundaries describe the product, rather than pretending that a planning workspace has implemented a client's application. Add adapters or integrations through reviewed contributions.

## License and provenance

[MIT](LICENSE). Original application, prompts, templates and branding. Public product behavior informed the workflow research; no private prompts, paid content, original branding or proprietary source from NgodingPakeAI is included. Third-party dependencies retain their own licenses. [Research sources](docs/PROVIDERS.md#research-provenance).

You can fork, modify, self-host and use Rakit for commercial freelance work subject to the license. Configure your own GitHub remote when publishing; this repository does not push automatically.
