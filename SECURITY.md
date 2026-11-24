# Security

Rakit is designed for a trusted self-hosted workspace. Use loopback for a personal
install; initialize the first owner before exposing a new instance. For remote
access use HTTPS, configure RAKIT_ORIGIN, and restrict account registration.

Passwords use salted scrypt. Sessions and agent tokens are stored as SHA-256
hashes; session cookies are HttpOnly and SameSite=Strict. Account ownership is
checked for projects, providers and agent tokens. API responses disable caching.
Provider keys use AES-256-GCM. The master key lives in data/master.key unless
RAKIT_MASTER_KEY is configured. Back up the database and key together. Encryption
protects a database copy, not an attacker with full access to both the server and key.

HTML prototypes are untrusted. The app uses a sandboxed iframe and a restrictive
Content Security Policy; scripts, forms and network calls are blocked. Exported
HTML is source supplied by a model/user: review it before hosting or opening with
different privileges. Markdown does not render arbitrary HTML or fetch remote images.

Provider endpoints require HTTPS except explicitly trusted local hosts. Private
networks must be deliberately added by the server owner. Only configure endpoints
you trust: they receive the selected key and project context. Restrict outbound
networking at deployment level for a shared or higher-trust-boundary installation.
The scanner excludes common secrets and respects ignore files, but remains a
heuristic. Review context before --confirm and never put production credentials
into project documents, reference images or source snippets.

Tests use fake keys/local fixtures and do not certify every live model/provider.
The opt-in local subscription connector starts the operator's official Codex or
Claude Code executable in a new temporary directory. It is restricted to the first
Rakit account and same-origin loopback browser requests, disables model tool/config
integrations, and never returns native auth output. Do not expose this connector
through a reverse proxy. CLI credentials stay managed by their native applications;
Rakit's account boundary is not an OS sandbox. See docs/SUBSCRIPTIONS.md.
No generated shell commands are executed by the application. Keep dependencies
patched, back up data regularly and revoke agent tokens when no longer needed.

If you find a vulnerability, use the repository owner's private security-reporting
channel when available. Do not publish credentials, customer information or
exploit details against running third-party instances in a public issue.
