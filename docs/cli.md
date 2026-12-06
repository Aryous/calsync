# Command Line Reference

```
calsync [--config PATH] [--state-dir DIR] <command>

Setup & configuration
  config check                     validate the configuration
  config get [--reveal]            parsed configuration as JSON (masked unless --reveal)
  config set KEY VALUE             set one value (runtime.*, notify.*, web.allowed_hosts, google.*)
  config history [--limit N]       recorded configuration changes, newest first
  config undo                      undo the newest change not yet undone
  account add NAME --provider google|caldav [--server-url icloud|URL] [--username LOGIN]
  account remove NAME [--delete-credential]
  auth <account>                   google: browser sign-in; caldav: read app-specific password
       [--write]                   google: also request write access to create/edit/delete events
       [--refresh-token-stdin]     google: store an existing refresh token from stdin
  calendars <account> [--refresh]  account calendars: ID/URL, name, role (cached)
  rule add NAME --source ACCOUNT:CALENDAR --target ACCOUNT:CALENDAR [--create-target]
           [--window all|PAST:FUTURE] [--alarms copy|strip|-10m,0m] [--content full|busy]
           [--attendees none|notes] [--conference copy|none] [--preview]
  rule set NAME KEY VALUE          window, alarms, paused, retire, fields.*, delete_guard.*
  rule remove NAME [--delete-copies]
  pause RULE / resume RULE         pause or resume syncing a rule
  notify test                      send a test push to every configured channel

Syncing & daemon
  run [--rule NAME]…               run one sync cycle (all rules, or named ones)
      [--dry-run]                  print the plan without writing
      [--allow-deletes]            bypass the mass-delete guard for this cycle
  daemon [--no-sync]               sync on a schedule until stopped (SIGUSR1: sync now)
         [--listen HOST:PORT|off]  web UI listen address (default: [web] listen)
         [--no-web]                disable web UI (local API socket stays active)
  trigger [--rule NAME]            request a cycle from the daemon, or run in-process without one
          [--wait] [--timeout S]   wait for completion (default 120 s, max 600)
  blocked [--rule NAME]            list deletes held back by the mass-delete guard
  approve RULE [--fingerprint F] [--yes] [--wait]
                                   release exactly that blocked delete set
  service install|uninstall|status manage the launchd agent (macOS)
  web pair [--listen HOST:PORT]    print web UI pair link(s)
  web reset-key [--listen …]       rotate the pairing key (unpairs all browsers)

Inspecting state & writing to Google
  status                           sync health per rule and items needing attention
  events [--from DATE] [--to DATE] [--rule NAME] [--target ACCOUNT:CALENDAR] [--query TEXT]
                                   events by local day with delivery state per rule
  event show ID                    inspect one event: Google original and every target copy
  event new …                      create an event in a Google calendar (requires --write auth)
  event edit ID …                  edit an event in Google
  event delete ID …                delete an event in Google
  event apply …                    idempotent batch writes to a Google calendar from JSON
  writes [--limit N]               recorded Google writes made through calsync, newest first
  upcoming [--hours N] [--rule NAME]
                                   events starting soon and their delivery state
  runs [--rule NAME] [--limit N]   recorded sync runs, newest first
  changes [--rule NAME] [--since TIME] [--limit N]
                                   recorded changes to target copies, newest first
  --version
```

Every command except `config check`, `auth`, `run`, `daemon`, and `web` supports `--json`. Mutating config commands (plus `run`, `approve`, and `service install|uninstall`) support `--dry-run`.

For scripts and AI agents, see the [Agent CLI Guide](agent-cli.md) for JSON schemas, `needs_human` flows, and safe approval workflows.

## Inspecting state

Read-only inspection commands query the local SQLite state directly, so they work whether or not the daemon is running:

```sh
calsync status
calsync events --from 2026-11-03 --to 2026-11-05
calsync event show ID
calsync upcoming --hours 48
calsync blocked
calsync runs --limit 20
calsync changes --since 2026-10-24T08:00
calsync writes --limit 20
calsync calendars me-google
calsync config history
```

> **Privacy note:** `--json` output (and text output from `events`, `upcoming`, `blocked`, `changes`, and `writes`) includes event titles and locations. Handle it with the same care as your calendar data.

## `calsync run` output

`calsync run` prints one line per rule (`status`, `created`, `updated`, `deleted`, `failed`, plus `protected` / `degraded` when relevant) and the total HTTP request count. Two extra counters appear when non-zero:

- `out_of_window=N` — source events (a recurring series counts once) excluded by the rule's `window`.
- `reverted=N` — copies edited on the target that were restored to the Google version (also counted in `updated`). A copy deleted on the target and re-created counts as `created`.

## Exit codes

| Exit code | Meaning |
| --- | --- |
| `0` | every rule succeeded |
| `1` | a rule failed, partly failed, or was blocked by the mass-delete guard; network, database, filesystem, or HTTP 403 errors |
| `2` | configuration or account setup error; config change refused by validation or concurrent edit; invalid arguments |
| `3` | authentication error — run `calsync auth <account>` |
| `4` | another calsync process holds the run lock (use `calsync trigger` while the daemon is running), or another daemon serves the same state directory |

When multiple rules run, the most actionable exit code wins: `3`, then `2`, then `1`.
