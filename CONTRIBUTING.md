# Contributing

Fork the repository and use Node 24 LTS. Install with `npm ci`, make a focused
change, and run typecheck, unit/API tests and the production build. For UI changes,
verify the affected journey at desktop and narrow widths. Browser tests use an
isolated temporary database and no live provider keys.

Describe the concrete user problem, resulting behavior, and verification in a PR.
Add regression coverage for behavior or invariants rather than wording snapshots.
For a provider adapter, include native request shape, response extraction, images
when supported, token accounting, truncation, HTTP errors and credential redaction.
Use a configurable model ID instead of assuming one model will remain available.

Do not include API keys, local databases, encryption keys, customer briefs or
screenshots containing private data. Synthetic examples must be labeled.
Do not copy another product's branding, private prompts or paid assets.

Contributions are made under the MIT license. Keep third-party notices intact.
