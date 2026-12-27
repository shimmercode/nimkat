# Stage 6.6 — F4 Owner Evidence Request: Live NODE_ENV

**Status: BLOCKED — LIVE NODE_ENV NOT VERIFIED.** F4 stays open until owner-provided evidence is received and checked. No production system, Render service, host, or database was accessed.

## What is needed

A **sanitized** excerpt, captured from the running production backend service, that shows the effective value of `NODE_ENV`. Any one of:

1. **Service configuration** — the `NODE_ENV` line only, from the service definition (for example a `systemd` unit `Environment=` entry, a process-manager config entry, or a platform environment-variable entry for the backend).
2. **Effective process environment** — the `NODE_ENV` value only, read from the running process or its service manager (for example `systemctl show <unit> -p Environment` piped through a filter that keeps only `NODE_ENV`).
3. **Container runtime configuration** — the `NODE_ENV` entry only, from the running backend container's configuration.

Please include with the excerpt:
- the service name or identifier (not a secret);
- the capture time (UTC) and who captured it;
- confirmation that the excerpt was filtered to `NODE_ENV` only.

## Why these are not sufficient alone

- **Repository defaults** (`docker-compose.yml`, `Dockerfile.backend`, `backend/.env.example`, the frozen bundle) show intent. They do not show the value a running process receives.
- **An unused `.env` file.** The repository has no `.env`. A platform injects variables into the process; a file on disk may be unused or overridden.
- **Historical deployment scripts and documents** describe past deployments, not the current service.
- **A local disposable runtime** (Stage 6.5 and 6.6 runs) proves behaviour of a local copy only.
- **A successful build or test** does not establish the production environment.
- **The startup gate** refuses to start when `NODE_ENV` is unset or invalid, but a successful start does not log the mode, so a running service's start-up is not itself proof.

## Must not be included

- Passwords, tokens, API keys, private keys, certificates, session secrets.
- Database credentials or connection strings (for example `DATABASE_URL`).
- Full environment dumps (`env`, `printenv`, `/proc/<pid>/environ`, unfiltered dashboard screenshots).
- Personal data, customer or student data, phone numbers, payment identifiers.
- Any value other than `NODE_ENV` and the metadata above.

If an excerpt contains any excluded item, redact it before sending. Unredacted output must not be sent.

## What is not requested

- No credentials, tokens, or secrets are requested or accepted in chat.
- No Render or dashboard login, no production database access, no SSH access.

## Acceptance check (on receipt)

- The variable name is `NODE_ENV` and the value is `production` for the production service.
- The excerpt is from the running service or its configuration, not from a repository file or template.
- No excluded content is present.

F4 becomes VERIFIED only after this check passes. Until then it remains **BLOCKED — LIVE NODE_ENV NOT VERIFIED**.
