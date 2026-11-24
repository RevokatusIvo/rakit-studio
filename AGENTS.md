# Rakit contributors and coding agents

This is the source of the Rakit planning workspace, not a client's generated site.
Read README.md and docs/ARCHITECTURE.md before changes. Node 22.13+ is required;
Node 24 LTS is the recommended runtime. Keep this repo portable and self-hostable.

- Keep provider keys server-side, encrypted, out of logs, responses and exports.
- Every project/token/provider operation must enforce account ownership.
- Preserve document/prototype versions and task evidence. A PATCH may only change
  submitted fields; schema defaults must not reset unrelated stored values.
- Task transitions and imports must preserve dependency, single-active-task and
  completed-history invariants. Use database transactions for related writes.
- Generated content and uploaded references are untrusted data. Preview HTML in
  the sandbox with network/script/form restrictions; do not render raw Markdown HTML.
- Default tests must use local fixtures and fake credentials. Do not make paid
  provider calls as a side effect of tests or dependency installation.
- For implementation changes run `npm run typecheck`, `npm test` and
  `npm run build`. Use browser regression tests or inspect relevant actual journeys.
  State verification limits; never claim a source scaffold is a deployed client app.
- Keep data/, .env and credentials ignored. Publishing source does not authorize
  pushing to the user's remote, buying services or deploying public instances.

Provider changes belong in server/providers.ts with request/response tests.
Repository-scanner changes belong in cli/context.ts with privacy/ignore tests.
