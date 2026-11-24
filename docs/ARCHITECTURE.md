# Architecture

Rakit is a single Node application, not a dependency on the hosted Sites service.
The web layer uses Vinext (Next-style App Router on Vite) and React/TypeScript.
The catch-all `/api` route delegates to a framework-independent Request/Response
handler. SQLite uses Node's built-in driver, avoiding a separate database server.

```text
Browser UI
  └─ /api/* (same-origin session or CLI bearer token)
       ├─ auth + account ownership
       ├─ SQLite project/document/task/reference history
       ├─ encrypted per-account provider configuration
       ├─ prompt builder → provider adapter → external/local model
       └─ JSON/Markdown/PDF/ZIP export and validated backup import

Coding agent → CLI → authenticated API
Repository → local scanner → reviewed context → explicit sync → project reference
```

## Modules

| Location                   | Responsibility                                                                  |
| -------------------------- | ------------------------------------------------------------------------------- |
| `app/`                     | Document shell, global styles, page and API route exports.                      |
| `components/Studio.tsx`    | Account shell, dashboard, templates, starters and showcase.                     |
| `components/Workspace.tsx` | Brief, documents, design, chat, references and generation/manual actions.       |
| `components/tasks.tsx`     | Task board, acceptance criteria and verified state transitions.                 |
| `components/Settings.tsx`  | Provider configuration, stage mapping and revocable agent tokens.               |
| `server/db.ts`             | Database schema, transactions, key management and encryption.                   |
| `server/auth.ts`           | scrypt passwords, opaque hashed sessions/tokens and account creation.           |
| `server/store.ts`          | Ownership, project updates, version history and task graph invariants.          |
| `server/providers.ts`      | Protocol requests, bounded responses, truncation detection and endpoint policy. |
| `server/prompts.ts`        | Original stage prompts, bounded project context and output schemas.             |
| `server/references.ts`     | Text extraction from bounded PDF and DOCX uploads.                              |
| `server/export.ts`         | Portable backup, task/agent handoff, Markdown and text PDF output.              |
| `server/starters.ts`       | Original static/React starter archives.                                         |
| `cli/`                     | Agent operations and local repository context scanning.                         |

## Persistence and invariants

Projects/providers/sessions/tokens belong to an account. Each project owns its
documents, tasks, references, conversations, usage and task events. Foreign keys
cascade project deletion. The API checks ownership before all project operations.
Provider identifiers are also account-scoped before a key is decrypted.

Documents are append-only versions. HTML prototypes are stored alongside the
design-spec version. A manual edit creates a new prototype version. Task imports
are additive, validated and transactional: duplicate IDs, cycles, missing/later
dependencies, and edits to started work are rejected. Only one task per project
can be active. Completing a task requires an active state and a nonempty evidence
note. Reset cannot invalidate a dependent task that has already started.

PATCH validation explicitly filters for submitted keys. This is necessary because
schema defaults must not reset unrelated stored fields when saving clarification,
status or prototype changes. A regression test covers this behavior.

## Model execution

Optional local subscription connectors (`server/local-agents.ts`) run the
unmodified official Codex/Claude Code CLI with the OS user's existing subscription
login. They use bounded stdin/stdout, fresh temporary working directories and
tool/config restrictions. They require an operator opt-in, the first Rakit owner,
and same-origin loopback requests. No native credential file is parsed or copied.
This local integration is separate from the HTTP API adapters and is not enabled
for hosted/multiuser deployments. See SUBSCRIPTIONS.md for setup and limitations.

Prompts include brief/answers, latest document versions, task state, bounded text
references and relevant recent discussion. Images are separately opt-in, bounded
to four. No server tools or arbitrary code execution are offered to the model.

A per-project in-process lock prevents overlapping generations. Comparison calls
up to four providers concurrently under one lock, with attribution and individual
failure reporting. There is no automatic paid retry. HTTP failures are summarized
without echoing upstream bodies, keys or project data. Truncation and malformed
structured output are rejected. Malformed JSON is returned as recoverable text so
the user can edit/import it, rather than losing a paid response.

Requests are synchronous with cancellation signals and a three-minute upstream
timeout. This release targets one application process with SQLite; multi-process
generation queues or distributed deployment require a shared job/locking backend.
No claim of multi-region or unlimited concurrent generation is made.

## Deployment

`npm run build` creates `dist/client` and `dist/server`. `npm run start` runs the
Node server. The production image includes the dependency tree needed by the
Vinext Node CLI and runtime; it is not an edge-worker build. Persist data/ across
deployments. TLS is supplied by a reverse proxy. Environment variables and their
purpose are in `.env.example` and README.

## Backup and restore

Per-project JSON exports intentionally exclude keys, sessions, passwords and agent
tokens. Import validates the complete document/task graph before one transaction,
creates a new project, and preserves imported version numbers/task evidence.
Usage counters are operational history and not restored from a project export.
Server disaster recovery requires a consistent backup of data/ (database and
master key), or database plus the external RAKIT_MASTER_KEY. Stop the app for a
simple file-copy backup, or use a SQLite-aware backup method.
