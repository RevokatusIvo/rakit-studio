# Verification record

## Local subscription connector update — 24 November 2026

- Node 24.22.3 / Windows: typecheck and production build passed; 36 unit/API tests passed (including 5 subscription tests).
- Production smoke: all 8 planning stages, provider fixtures, history, exports, restore and authenticated CLI passed. No live provider call in the default automated suite.
- Playwright: full existing planning journey plus both subscription connection cards, real provider saves, stage mapping persistence and mobile overflow passed. Login status was intercepted with fixtures; browser tests did not consume subscriptions. Windows reserved port 4173 could not bind; `RAKIT_TEST_PORT=12168` was used.
- Separate opt-in live smoke: Codex 0.162.1, existing ChatGPT subscription, synthetic connectivity prompt returned `RAKIT_SUBSCRIPTION_OK`. No API key supplied.
- Claude Code 2.1.296: existing subscription login was detected, but live generation failed with native OAuth refresh/expired-token errors (401). Fresh Claude subscription inference remains **unverified until the operator reauthenticates** with `claude auth login`. The fixture adapter/UI path passed. No credential file was edited or deleted.
- This update uses the unmodified native CLIs, not embedded ChatGPT/Claude OAuth. Local owner/loopback only; text only; Docker and remote multiuser usage are outside this connector's support.

Verified on **24 November 2026**, Windows x64, Node **24.22.3**. This records
observed behavior and its limits rather than treating generated documents as a
finished client website.

## Automated checks

| Check | Observed result |
| --- | --- |
| TypeScript `tsc --noEmit` | Passed. |
| `npm test` / Node test runner | **31 tests passed**, zero failed or skipped. |
| Production build | Passed; client and Node server artifacts emitted. |
| Isolated production smoke test | Passed against the built Node server. |
| Provider protocols over actual loopback HTTP | Anthropic Messages, Gemini generateContent, OpenAI Responses, Chat Completions and Ollama chat passed with synthetic local responses. |
| Full generation workflow | All eight stages exercised; 9 document versions and 12 usage records observed in the synthetic production fixture. |
| Project/task persistence | Dependency order, active/completed/failed transitions, required evidence, immutable started specs and history preservation passed. |
| Data isolation and key handling | Account ownership, redacted/encrypted provider keys, origin checks and token revocation passed. |
| Document uploads | Actual text extraction from synthetic PDF and DOCX passed; a PDF upload also passed through the built API server. |
| Export/restore | Markdown, text PDF, ZIP, JSON and backup round-trip with document versions/task evidence passed. |
| Authenticated CLI | doctor, plan, next, repository index/sync and ZIP export passed against the production fixture server. |
| Agent skill | Skill structure validator passed. |
| Dependency audit | Last observed npm audit: **0 vulnerabilities** after updating dependencies and the transitive fflate override. |
| Clean-source installation | A separate copy of the tracked source passed `npm ci`, typecheck, all 31 tests, and a production build without reusing the application's node_modules directory. |
| Downloaded React starter | The exported starter passed TypeScript checking and a Vite production build. |

The regression suite also covers a bug found during browser testing: schema
defaults in a partial project update must not erase an existing brief, client,
description, stack, budget or project color. Prototype versions preserve prior
HTML as well as their design specification.

## Actual browser verification

The shared journey in `tests/ui-journey.mjs` completed against the production
build through the browser-control runtime. All seven groups completed:

1. Project creation from a synthetic client brief.
2. Manual document creation, revision, and access to the historical version.
3. Task creation, start, disabled completion without evidence, and recorded completion.
4. Manual prompt preparation and output import.
5. Sandboxed design prototype and mobile-preview activation.
6. Reference-note persistence.
7. QA document creation and persistence.

Additional observed checks: first-account setup; download and reimport of a JSON
backup with two PRD versions and 1/3 tasks retained; native Claude configuration
fields and all five provider choices; two downloadable code starters; private
design showcase; and an empty browser error console at final inspection.

Desktop viewport: **1280 CSS px**, document client/scroll widths both 1265 px.
Mobile viewport: **390 × 844 CSS px**, client/scroll widths both 375 px; mobile
navigation opened. No horizontal page overflow was observed. The separate tab
strip can scroll horizontally by design. Screenshots in `docs/assets/` show
synthetic examples, not actual customer data or live model credentials.

## Verification limits

- **No live paid provider inference** was performed. Protocol tests and real
  loopback HTTP fixtures establish adapter behavior; they do not certify every
  model/vendor feature or account entitlement. The explicit connection-test button
  is available for the owner's configured credentials.
- The **shared browser journey ran successfully** through the supported browser
  runtime. The separate Playwright command/Ubuntu GitHub Actions job is supplied
  for contributors; that runner was not executed on this Windows host. Its shared
  journey is the same tested code, but CI platform behavior remains a separate check.
- Dockerfile and Compose configuration are included. **Container build/runtime
  was not run**: Docker reported its Linux engine pipe unavailable during the check.
- QA/handover generation produces honest plans/drafts. It does not run a client's
  application tests, provision hosting, execute generated commands, or certify a
  generated prototype as a production website.
- PDF export is a text layout. Markdown, JSON and ZIP preserve the original
  structured/Unicode content; the text PDF normalizes unsupported font characters.

## Reproduce

Use Node 24 LTS:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:production
npm audit

# Optional independent browser runner, after building:
npx playwright install chromium
npm run test:e2e
```

The production test harness creates its own temporary data directory, starts and
stops a Node server, uses only synthetic local model replies, and does not require
provider credentials. No tests push to GitHub or deploy an external service.

## Mini Invoice end-to-end follow-up — 2026-11-24

A real local demo project was planned through Rakit manual prompt/apply/export,
then implemented by the coding agent from the exported PRD, architecture and task
graph. Six tasks completed with verification notes; the independent Mini Invoice
application passed four API/PDF tests, desktop/mobile browser journeys and a clean
source-ZIP install. Provider configuration remained empty; no paid model request,
email, payment or public deployment was involved.

The final browser check found a returning-user login regression: the UI sent an
empty name field, which failed the optional-but-nonempty registration-name schema.
Auth now submits name only for registration. Typecheck, all 31 unit/integration
tests and production build passed after this fix. Browser login, logout and login
again with the synthetic local account passed; the saved project displayed six
completed tasks and its PRD. The contributor browser test now includes this
logout/login round trip. Its standalone Playwright runner was not executed here;
the actual UI regression was checked with the available browser-control tool.
