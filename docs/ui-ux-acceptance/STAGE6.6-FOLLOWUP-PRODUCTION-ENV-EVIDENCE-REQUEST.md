# Stage 6.6 Follow-up — F4 Production NODE_ENV Evidence Request

**Status: BLOCKED — LIVE NODE_ENV NOT VERIFIED.** This is a request to the owner. No production system, Render service, or host was contacted. F4 stays open until real owner-provided evidence is received and reviewed.

## Why repository evidence is not enough

- **Repository defaults** (`docker-compose.yml`, `Dockerfile.backend`, the frozen bundle, `backend/.env.example`) describe what a file *intends*. They do not show the value a running process receives, and they can be overridden at deploy time.
- **`.env` files** are not authoritative for a hosted service. The repository has no `.env` file. A platform injects variables into the process, and a file on disk may be unused or overridden.
- **Historical deployment scripts and documents** describe past deployments. They do not show the current service's configuration.
- **The startup gate** (`backend/src/runtime-env.js`) refuses to start when `NODE_ENV` is unset or invalid. A successful start does not log the mode, so a running service's start-up is not itself proof of the value.
- **Disposable-copy results** (Stage 6.5, Stage 6.6) prove behaviour of a local copy only.

## Evidence requested (minimal)

Please provide **one** of the following, sanitized, for the running production backend service:

1. **Service configuration excerpt** showing only the `NODE_ENV` entry, for example a `systemd` unit's `Environment=` line filtered to `NODE_ENV`, or the platform's environment-variable entry for `NODE_ENV` with its value.
2. **Effective-process check** from the running service's host or platform, filtered to the single variable, for example `systemctl show <unit> -p Environment` filtered to `NODE_ENV`, or the platform's runtime-environment view filtered to `NODE_ENV`.
3. **Container runtime configuration** excerpt for the running backend container, filtered to `NODE_ENV`.

Include, with the excerpt:
- the service name or identifier (not a secret);
- the date and time of capture (UTC);
- a statement of who captured it.

## Must not be included

- Passwords, tokens, API keys, private keys, certificates, or session secrets.
- Database credentials or connection strings (including any `DATABASE_URL`, `REDIS_URL`, or similar).
- Full environment dumps (`env`, `printenv`, `/proc/<pid>/environ`, or unfiltered dashboard screenshots).
- Personal data, customer or student data, phone numbers, or payment identifiers.
- Any value other than `NODE_ENV` and the metadata listed above.

If an excerpt contains any of the excluded items, redact them before sending. Do not send unredacted output.

## Not requested

- No credentials, tokens, or secrets are requested or accepted in chat.
- No Render access, no dashboard login, and no production database access is requested.

## Acceptance of the evidence

On receipt, the evidence will be checked for:
- the variable name `NODE_ENV` and its value (`production` expected for the production service);
- that it is from the running service, not from a file or template;
- that no excluded content is present.

F4 is marked VERIFIED only after that check passes. Until then, F4 remains BLOCKED.
