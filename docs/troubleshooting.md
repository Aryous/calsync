# Troubleshooting & Upgrading

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `auth` for iCloud rejected by every region | Wrong Apple ID or app-specific password (watch for trailing spaces); generate a new app-specific password at [account.apple.com](https://account.apple.com). |
| Sync stops after ~7 days with exit code `3` | Your Google OAuth consent screen is still in **Testing** mode (Google expires refresh tokens after 7 days). Publish it to **In production**, then run `calsync auth <account>` again. |
| Google sign-in says "access blocked" | Your account is not listed as a test user on a **Testing** consent screen; publish it or add yourself. |
| `status=blocked` | The mass-delete guard tripped. Inspect with `calsync blocked --rule NAME`, then confirm with `calsync approve NAME` (or via the web UI) if the deletions are intended. Without a daemon, a human at a terminal can also run `calsync run --rule NAME --allow-deletes` (agents should never use this). |
| `approve` says the blocked set changed (`stale`) | The pending deletions changed after you inspected them; nothing was deleted. Re-run `calsync blocked` and approve the new set if intended. |
| Config command says "the file was changed outside calsync" | `config.toml` changed between read and write (manual edit or daemon retiring a rule); re-run the command. |
| Daemon logs an invalid config file and keeps old settings | A manual edit has a syntax or validation error. Run `calsync config check` to inspect errors and `calsync config history` to view recent edits. |
| `service install` exits `2` ("exists and differs") or `4` ("another calsync job") | `2`: an existing plist differs; pass `--force` to replace it. `4`: another launchd job runs calsync; unload it (`launchctl bootout gui/$(id -u)/LABEL`) or pass `--force`. |
| `service install` says to run from a desktop session | launchd's per-user GUI domain is unavailable over SSH; run it from a local Terminal session. |
| Daemon warns "the web UI's key file cannot be used" | `web.key` is unreadable or has overly broad permissions; run `calsync web reset-key` to regenerate it. |
| `notify test` reports `failed (…)` | Invalid or expired Bark device URL, or the webhook rejected the POST; verify `notify.bark_url` / `notify.webhook_url` and re-test. |
| Daemon exits `2`: `address already in use` on port `8766` | Another process or daemon is using the port. Change `[web] listen`, or set `listen = "off"` / `--no-web`. |
| Exit code `4` on `calsync run` | The daemon (or another `calsync run`) holds the lock. Use `calsync trigger` while the daemon is running. |
| `trigger` ran in-process instead of via daemon | No daemon is serving `calsync.sock` in this `--state-dir`; check `calsync service status`. |
| Event edited on iPhone snaps back (`reverted=1`) | Expected: sync is strictly one way and Google Calendar is the source of truth. Edit the original in Google or via calsync. |
| Log says an object "was reverted 3 times within 6:00:00" | Another app or server is rewriting that event after every sync, triggering the loop breaker (24-hour hold while still syncing Google changes). Check for competing sync tools on that calendar. |
| Log says "copy(ies) read back with no calsync marker" | Informational: the target server/client stripped `X-CALSYNC-HASH`. Visible-content comparison and reverts still work normally. |
| Events appear on iPhone, but no alert fires | Check in order: iOS Settings → Notifications → Calendar is enabled; the calendar's own Event Alerts toggle is on; the calendar lives in that person's own iCloud account rather than being shared (shared calendars drop custom alerts — see [Known limitations](architecture.md#known-limitations)). |
| No alert banner while Calendar app is open | Expected iOS behavior: alerts display inside the app rather than as banners. |
| Behind a proxy | Set `HTTPS_PROXY` / `HTTP_PROXY` / `NO_PROXY`; calsync honours standard proxy environment variables. |
| Log shows only an error type (`SomeError`) | Intentional: normal logs omit details that might contain event titles or URLs. Run once with `CALSYNC_DEBUG=1` (e.g. `CALSYNC_DEBUG=1 calsync daemon`) to inspect tracebacks. **Debug logs may contain event titles and URLs** — scrub before sharing and unset afterwards. |

## Upgrading

```sh
uv tool install --reinstall git+https://github.com/Aryous/calsync
calsync config check
calsync run --dry-run          # optional review (requires daemon stopped)
```

A running daemon stays on the old version until restarted. Under launchd, restart cleanly with:

```sh
calsync service uninstall && calsync service install
```

`uninstall` waits for any active sync cycle to finish before stopping the daemon.

<details>
<summary>Notes for upgrading from pre-release / older state schemas</summary>

- **Schema 3 or 4 → schema 5 (config commands, notifications, launchd service):** migrated in place; run/change history and idle cost are preserved. `calsync service install --force` replaces a hand-written plist. Notifications remain off until configured (`notify.language` defaults to `"zh"`).
- **Pre-daemon → daemon & web UI:** migrated in place; unload any old `StartInterval` launchd job running `calsync run`.
- **Pre-full-sync (< schema 3):** no in-place migration — the state database rebuilds automatically on first open (one full pull and target read, zero duplicates; run/change history is cleared; rules without `window` switch to full sync). Review `calsync blocked` after rebuilding.
- **Downgrading:** an older binary does not recognize a newer schema and rebuilds the state cache from scratch (no duplicates, history lost).

</details>
