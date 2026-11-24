# API reference

All paths are under `/api`. JSON mutations use `Content-Type: application/json`.
Browser sessions use an HttpOnly cookie; CLI requests use `Authorization: Bearer
<RAKIT_TOKEN>`. Never put a token in a URL. Responses are not cached. Mutations
check Origin when supplied. Errors return `{ "error": "readable message" }`.

| Method           | Path                                             | Purpose                                                             |
| ---------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| GET              | `/health`                                        | Application readiness, no credentials required.                     |
| GET              | `/auth/status`                                   | Setup/sign-up availability and current profile.                     |
| POST             | `/auth/register`                                 | First owner or enabled registration: name, email, password.         |
| POST             | `/auth/login`                                    | Email/password, returns profile and session cookie.                 |
| POST             | `/auth/logout`                                   | Revoke current session.                                             |
| GET/PATCH        | `/settings`                                      | Provider list and stageProviders mapping.                           |
| GET/POST         | `/providers`                                     | List redacted configs or save one. Empty key retains the prior key. |
| POST             | `/providers/:id/test`                            | One small real model request. May consume provider tokens.          |
| DELETE           | `/providers/:id`                                 | Delete own model configuration/key and clear routing.               |
| GET/POST         | `/tokens`                                        | List token metadata or create a token shown once.                   |
| DELETE           | `/tokens/:hash`                                  | Revoke own token.                                                   |
| GET              | `/templates`                                     | Built-in brief templates.                                           |
| GET              | `/starters`                                      | Original code starter catalog.                                      |
| GET              | `/starters/static` or `/starters/react`          | Download original starter ZIP.                                      |
| GET/POST         | `/projects`                                      | List own project summaries or create a project.                     |
| POST             | `/projects/import`                               | Validate and restore a Rakit JSON project backup.                   |
| GET/PATCH/DELETE | `/projects/:id`                                  | Own workspace, partial update, or deletion.                         |
| POST             | `/projects/:id/docs`                             | Append document version: kind, content.                             |
| POST             | `/projects/:id/tasks`                            | Add/update unstarted specs: `{tasks:[...]}`.                        |
| PATCH            | `/projects/:id/tasks/:taskId`                    | action start/complete/fail/reset, note, optional reopen.            |
| GET              | `/projects/:id/next`                             | Dependency-ready/active task and queue state.                       |
| GET              | `/projects/:id/history`                          | Last 1,000 task events.                                             |
| GET              | `/projects/:id/agent`                            | Agent prompt and next task.                                         |
| POST             | `/projects/:id/references`                       | name, type, text or a supported base64 data URI.                    |
| DELETE           | `/projects/:id/references/:refId`                | Remove a reference from own project.                                |
| POST             | `/projects/:id/prompt`                           | Build manual prompt: stage, instruction, includeImages.             |
| POST             | `/projects/:id/apply`                            | Apply manual model output: stage, text, instruction.                |
| POST             | `/projects/:id/generate`                         | Run one model: stage, providerId, instruction, includeImages.       |
| POST             | `/projects/:id/compare`                          | Compare chat: providerIds (2–4), instruction, includeImages.        |
| GET              | `/projects/:id/export?format=zip\|json\|md\|pdf` | Own project export.                                                 |

Stages: clarify, prd, architecture, design, tasks, chat, qa, handover. Document
kinds: prd, architecture, design, qa, handover. Output contracts are maintained in
server/prompts.ts. Task schema is in server/store.ts; it requires testable
acceptance criteria and a consistent dependency graph.

`generate` returns the updated workspace. A malformed structured model result
returns HTTP 422 with `rawOutput` and `recoverable: true`; existing artifacts are
retained. HTTP 409 means an overlapping project generation is already running.
Upstream errors use 502 with a redacted description. Usage reports tokens provided
by the upstream service, not a fabricated price estimate.

Request bodies are bounded at 16 MB; a reference file is limited to 2.5 MB and
extracted text to 100,000 characters. Image formats: PNG, JPEG, WebP. Text PDF and
DOCX are extracted locally before becoming prompt references. No OCR is performed.
