#!/usr/bin/env python3
# Test driver for the hidden TTY prompt of scripts/bootstrap-admin.js.
# Runs `node <script> consume` (no token argument) under a real pseudo-terminal, waits for the hidden prompt,
# inspects the process while it waits (argv, process table, environment), types the token, and reports.
# The token is passed to THIS driver through an environment variable, never through argv.
import json
import os
import pty
import select
import subprocess
import sys
import time

node, script = sys.argv[1], sys.argv[2]
token = os.environ.get('BOOTSTRAP_TEST_TOKEN', '')
if not token:
    print(json.dumps({'error': 'BOOTSTRAP_TEST_TOKEN is not set'}))
    sys.exit(2)

pid, fd = pty.fork()
if pid == 0:
    # Child: exec node with NO token in argv. Environment is inherited (it does not contain the token).
    env = {k: v for k, v in os.environ.items() if k != 'BOOTSTRAP_TEST_TOKEN'}
    os.execve(node, [node, script, 'consume'], env)

out = b''
prompt_seen = False
checks = {}
typed = False
deadline = time.time() + 40
status = None
while time.time() < deadline:
    chunk = None
    r, _, _ = select.select([fd], [], [], 0.2)
    if r:
        try:
            chunk = os.read(fd, 4096)
        except OSError:
            chunk = b''
        if chunk:
            out += chunk
    if not prompt_seen and b'input hidden' in out:
        prompt_seen = True
        needle = token.encode()
        try:
            cmdline = open(f'/proc/{pid}/cmdline', 'rb').read()
        except OSError:
            cmdline = b''
        try:
            environ = open(f'/proc/{pid}/environ', 'rb').read()
        except OSError:
            environ = b''
        ps = subprocess.run(['ps', '-eo', 'args'], capture_output=True, text=True).stdout
        checks['argv_contains_token'] = needle in cmdline
        checks['environ_contains_token'] = needle in environ
        checks['process_listing_contains_token'] = token in ps
        checks['prompt_was_visible'] = True
        os.write(fd, (token + '\n').encode())
        typed = True
    done, st = os.waitpid(pid, os.WNOHANG)
    if done:
        status = st
        break
    if chunk == b'' and typed:
        # EOF on the terminal after the child exited
        time.sleep(0.2)
        done, st = os.waitpid(pid, 0)
        status = st
        break

if status is None:
    try:
        os.kill(pid, 9)
    except OSError:
        pass
    _, status = os.waitpid(pid, 0)
    checks['timed_out'] = True

# Drain any remaining terminal output.
try:
    while True:
        r, _, _ = select.select([fd], [], [], 0.1)
        if not r:
            break
        chunk = os.read(fd, 4096)
        if not chunk:
            break
        out += chunk
except OSError:
    pass

checks['echo_contains_token'] = token.encode() in out
text = out.decode('utf-8', 'replace')
print(json.dumps({
    'exit_code': os.waitstatus_to_exitcode(status),
    'checks': checks,
    'prompt_seen': prompt_seen,
    'output': text,
}, ensure_ascii=False))
