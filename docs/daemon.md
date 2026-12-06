# Daemon, Service, Notifications & Web UI

## Running as a daemon

```sh
calsync daemon                 # sync on a schedule until SIGTERM or Ctrl-C
calsync trigger                # ask the daemon for a cycle now (all rules)
calsync trigger --rule life    # just this rule
calsync trigger --rule life --wait --json     # wait for that cycle's result
```

`calsync daemon` runs one cycle immediately, then repeats after each wait of `[runtime] interval` ± `jitter`. It holds `run.lock` for its entire lifetime, so `calsync run` exits with code 4 while the daemon is running — use `calsync trigger` instead (or send `SIGUSR1`).

- **Backoff.** A failing rule is skipped for 1, 2, 4, 8, and then 15 minutes after its latest failure while other rules continue on schedule. An explicit `trigger` runs regardless. A cycle blocked by the mass-delete guard neither adds to nor clears a rule's failure streak. The rule stays blocked until resolved: `calsync blocked --rule NAME` lists the copies it would delete and their fingerprint, and `calsync approve NAME` releases exactly that set on the next cycle (a different set blocks again). On a terminal `approve` displays titles and asks you to type the rule name; non-interactively it requires `--yes` (and `--fingerprint`, as agents use). Approvals (`approved`) and raised delete guards (`guard_loosened`) are recorded in change history and pushed when notifications are configured.
- **Authentication and setup.** After running `calsync auth <account>` or fixing a setup error, the daemon picks up the change on the rule's next attempt (`calsync trigger --rule NAME` triggers it immediately).
- **Hot reload.** Valid edits to `config.toml` apply without a restart (see [Hot reload](configuration.md#hot-reload)). Paused rules are skipped; retiring rules (`rule remove --delete-copies`) are removed once their copies are gone.
- **Calendar list refresh.** Every account's calendar list is fetched on startup and every 6 hours for `calsync calendars` and the web UI.
- **Stopping.** `SIGTERM` or Ctrl-C lets the active cycle finish before exiting. A second Ctrl-C does not force-quit (`kill -9` does). Under launchd (`KeepAlive`), use `calsync service uninstall` so launchd does not restart it.
- **Logs.** Written to stderr (under launchd, `~/Library/Logs/calsync/daemon.log`): one line per cycle with counts only (no event titles or URLs).
- **Local API socket.** The daemon serves a JSON API on `<state-dir>/calsync.sock` (`0600`), used by `calsync trigger` and config commands. With `--wait`, `trigger` waits (up to `--timeout` seconds, default `120`, max `600`) for the next cycle that runs the rule and prints its counts (`--json` returns `{"ran": true, "rules": {NAME: {"status", "created", "updated", "deleted", "failed", "error_kind"}}, "requests": N}` in `data`, or `{"ran": false, "reason": "timeout" | "cycle_failed"}` with exit code 1). Without a daemon, `trigger` runs the cycle in-process.
- **`--no-sync`.** Serves the API and web UI without syncing (no lock, no credentials, no cycles; `trigger` is refused). Cannot share a state directory with a live daemon — point `--state-dir` at a copy to inspect state safely.

## As a launchd service (macOS)

```sh
calsync service install [--listen HOST:PORT] [--force] [--dry-run]
calsync service status
calsync service uninstall [--dry-run]
```

`install` writes `~/Library/LaunchAgents/dev.calsync.daemon.plist` and loads it so `calsync daemon` starts at login and restarts on exit (`KeepAlive`, with a 120-second shutdown window to let an active cycle finish). The plist embeds the absolute path of the `calsync` executable (warning if it lives inside a repo virtualenv) along with any `--config`, `--state-dir`, `$CALSYNC_CONFIG`, or `$CALSYNC_STATE_DIR` values (launchd does not inherit shell environment variables). Run from a logged-in desktop session, not over SSH.

- Re-installing an identical plist is a no-op (loading it if unloaded). A differing plist exits with code 2 and prints a diff; `--force` replaces it cleanly after waiting for the old daemon to stop.
- Another launchd job running `calsync` stops the install with exit code 4 to prevent lock contention; unload it or pass `--force`.
- `uninstall` boots the agent out, waits for it to stop, and removes the plist while keeping logs and state intact.
- `--dry-run` prints the plist and `launchctl` commands without modifying anything.

> Note: the `keychain` credential backend requires a logged-in user session. On a headless machine sitting at the login screen, use the `file` backend instead.

## Notifications

calsync stays silent while everything is healthy and pushes a short alert when action is needed:

- an account's sign-in expired (`calsync auth ACCOUNT`);
- the mass-delete guard blocked a rule (count and up to five event titles);
- a rule failed `failure_threshold` times in a row (default `3`; auth and blocked runs have their own alerts);
- a manual edit to `config.toml` failed validation (the daemon keeps the previous config);
- blocked deletes were released (`approved`, with origin) or a blocked rule's delete guard was raised (`guard_loosened`);
- a previous problem resolved (`recovered`).

Each problem is pushed once until resolved. Changes to a blocked set or repeated invalid config edits are damped to at most once every 30 minutes (unless the blocked set at least doubles). Failed pushes are logged by error type only (never the URL), never retried, and never block a sync cycle.

```toml
[notify]
bark_url = "https://api.day.app/YOUR_DEVICE_KEY"   # Bark (iOS) device URL
webhook_url = "https://example.com/hooks/calsync"  # any endpoint accepting a JSON POST
public_url = "http://mac-mini.local:8766/"         # optional: tapping a push opens the web UI
failure_threshold = 3
language = "en"                                    # "zh" (default) or "en"
```

- **Bark:** install [Bark](https://github.com/Finb/bark) on iOS, copy its device URL into `bark_url`, and verify with `calsync notify test`. The URL embeds your device key (`calsync config get` and the web UI mask it). Auth and blocked-delete pushes use Bark's time-sensitive level.
- **Webhook:** sends `POST` with `{"event", "rule", "account", "title", "body", "url", "at"}`, where `event` is one of `auth`, `blocked`, `failing`, `recovered`, `reload_failed`, `approved`, `guard_loosened`, or `test`.
- **`calsync notify test`** sends a test push to every configured channel (exit 0 all succeeded, 1 a channel failed, 2 none configured). The daemon rate-limits successful test pushes to once every 10 seconds.
- **Privacy note:** blocked-delete pushes include event titles and traverse Bark / APNs or your webhook server.

## Web UI

The daemon serves a self-contained web interface that visualizes sync lines and lets you manage rules, events, and settings:

- **Sync map.** Source calendars on the left, target calendars on the right, and a wire for each sync line showing live health (healthy, paused, failing, or waiting for confirmation). Click any line, calendar, or account to inspect or edit it; **New line** previews what a new rule would copy before creating it.
- **Calendar.** Day, two-day, week, two-week, month, and list views (day, two-day, month, and list on phones), layered by target calendar, with per-event delivery state. Clicking an event compares the Google original field-by-field against each copy; with `--write` access you can create, edit, drag-to-reschedule, or delete originals directly.
- **Activity.** Paginated reverse-chronological timeline of delivered changes, sync cycles, Google writes, and configuration changes, filterable by category.
- **Settings.** Notification channels (with test push), sync interval, network access, allowed hosts, and config history with one-click undo.
- **Blocked deletes.** Lists every copy held back by the mass-delete guard and deletes exactly that reviewed set upon confirmation.

All mutations go through the same validated operations layer as the CLI and persist to `config.toml`. The web UI never asks for passwords or OAuth secrets — credential steps display the exact terminal command with a copy button. Chinese is the default; add `?lang=en` or use the footer toggle for English. Light and dark themes follow system preference.

### Binding and pairing

By default the web UI binds to `127.0.0.1:8766` (local machine only). Change `[web] listen` or pass `calsync daemon --listen HOST:PORT` to adjust; pass `--no-web` or set `listen = "off"` to disable the web UI while keeping the local API socket active. If the port is already in use, the daemon exits with code 2 before syncing.

Pair each browser once:

```sh
calsync web pair               # prints pair link(s), creating web.key if needed
calsync web reset-key          # rotates web.key, immediately unpairing all browsers
```

Opening a pair link stores a 400-day session cookie (you can also paste the key or full link on `/`). **Treat the pair link and session cookie like a password**: anyone holding them can view calendar titles and edit config (except credentials). Resetting the key takes effect immediately without restarting the daemon.

- **LAN / mobile access:** set `listen = "0.0.0.0:8766"` and open `http://<machine-ip>:8766/…`. To access via a hostname such as `mac-mini.local`, add it to `allowed_hosts` (unknown `Host` headers are rejected to prevent DNS rebinding).
- **Transport security:** the built-in server speaks plain HTTP. Use it on trusted networks, over a VPN such as Tailscale, or behind a TLS reverse proxy.
- **Reverse proxies:** forward the original `Host` header (e.g. nginx `proxy_set_header Host $http_host;`) and list that host in `allowed_hosts`; otherwise pairing and mutating actions return HTTP 403.
- **Rate limiting & privacy:** 10 wrong keys in 10 minutes from one address trigger HTTP 429 (the valid key always succeeds). The UI loads zero external assets and the server keeps no HTTP access log (since pair URLs carry the key).
