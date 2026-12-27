# STAGE 6.2 — Bootstrap TTY test

## Result: runtime verified under a real pseudo-terminal, 4/4 pass

Driver: `backend/tests/support/tty-consume.py` (python3 `pty`). It passes the token **only through an environment variable**. The old `consume --token <secret>` form is not used and must not be reintroduced (argv exposure).

| Test | Result |
|---|---|
| Secret absent from argv, process listing (`ps`), environment, and terminal echo; admin created once | **pass** |
| Single use: a second consume with the same token is refused; no second admin | **pass** |
| Expiry: a token past its 15-minute window is refused at the prompt | **pass** |
| Wrong token refused and audited; audit never contains the typed value; the real token still works afterwards | **pass** |

## Secret exposure
- Argv: checked. Secret absent.
- Process listing: checked during the run. Secret absent.
- Audit records and bootstrap state: **automated-test verified**. The full audit table and `admin_bootstrap` rows are dumped and checked for the token, the wrong value, and the real token after rejection.
- App log files (stdout/stderr of the server): **not checked by any automated test**. Static inspection only; treated as not verified.

## Not verified
- Behaviour on a real production host with a real terminal: **owner action required** (the sandbox provides a pseudo-terminal, not the owner's machine).
