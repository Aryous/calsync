# Configuration

Location: `~/.config/calsync/config.toml`, or the path in `$CALSYNC_CONFIG` or `--config`. Relative paths inside the file are resolved against the file's directory. `calsync config check` reports every validation problem at once.

## `[google]`

| Key | Required | Meaning |
| --- | --- | --- |
| `client_secret_file` | when any Google account exists | OAuth client JSON downloaded from Google Cloud |

## `[accounts.<name>]`

| Key | Default | Meaning |
| --- | --- | --- |
| `provider` | — | `"google"` (source) or `"caldav"` (target) |
| `credential` | — | `{ backend = "keychain" \| "env" \| "file", ref = "…" }` — keychain entry name, environment variable name, or path to a `0600` file |
| `server_url` | — | CalDAV only: `"icloud"` (auto-detects global or China mainland) or any `http(s)://` CalDAV URL |
| `username` | — | CalDAV only: login name, e.g. your Apple ID |
| `max_concurrency` | `2` | CalDAV only: parallel writes; drops to `1` for the rest of a cycle when the server throttles |

## `[[rules]]`

| Key | Default | Meaning |
| --- | --- | --- |
| `name` | — | unique; embedded in every resource name the rule writes (see [Known limitations](architecture.md#known-limitations)) |
| `source` | — | `{ account = "…", calendar = "<name or ID>" }`; names match the display name in Google Calendar |
| `target` | — | `{ account = "…", calendar = "<name or URL>", create_if_missing = false }` |
| `window` | omitted (full sync) | optional `{ past = "…", future = "…" }`: only events overlapping this range around now are kept in the target; an omitted key defaults to `past = "7d"` / `future = "180d"`, so `window = {}` keeps the last 7 days and the next 180 days |
| `alarms` | `"copy"` | `"copy"`, `"strip"`, or a list of offsets such as `["-5m", "0m"]` |
| `fields` | `{ attendees = "notes", conference = "copy", content = "full" }` | what of each event reaches the target; see [Field policy](#field-policy) |
| `on_target_edit` | `"revert"` | the only value: an edit made on the target is written back to the source version on the next cycle, and a deleted copy is re-created |
| `delete_guard` | `{ max_ratio = 0.5, max_count = 10 }` | block a cycle that would delete more than `max_count` events, or (from 3 deletions on) more than `max_ratio` of the rule's events |
| `paused` | `false` | `true`: no cycle syncs the rule (`calsync pause` / `resume`) |
| `retire` | `false` | `true`: deletes the rule's copies (through the delete guard), then removes the rule from the config file (`calsync rule remove --delete-copies`) |

### Field policy

Every key under `fields` is optional:

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `attendees` | `"none"`, `"notes"` | `"notes"` | `"notes"`: append `Attendees: Name <email>, …` to the notes (a person with only a name or only an address is listed by that). Attendees are never written as invitees, so no invitations are sent. `"none"`: leave them out |
| `conference` | `"copy"`, `"none"` | `"copy"` | `"copy"`: video meeting link becomes the event's `URL` and a `Conference: <url>` line in the notes. `"none"`: leave it out |
| `content` | `"full"`, `"busy"` | `"full"` | `"busy"`: title `Busy`, no notes, location or link; times, recurrence, free/busy and alerts are kept — e.g. to mirror a work calendar into a personal one without exposing titles |

```toml
[[rules]]
name = "work-busy"
source = { account = "me-google", calendar = "Work" }
target = { account = "me-icloud", calendar = "Work (busy)", create_if_missing = true }
window = { past = "7d", future = "90d" }
fields = { content = "busy" }
```

Changing `alarms` or `fields` rewrites affected events once on the next cycle.

Durations use `30s`, `5m`, `2h`, `7d`, `1w`, with an optional sign.

## `[runtime]`, `[notify]`, and `[web]`

- `[runtime]` sets the daemon's schedule: `interval` (default `60s`) and `jitter` (default `0.1`, so each wait is 54–66 s).
- `[notify]` sets push channels (`bark_url`, `webhook_url`, `public_url`, `failure_threshold`, `language`; see [Notifications](daemon.md#notifications)).
- `[web]` sets where the daemon serves the [Web UI](daemon.md#web-ui):

```toml
[web]
listen = "127.0.0.1:8766"              # HOST:PORT (default); IPv6 in brackets: "[::]:8766"; "off": disable web UI
allowed_hosts = ["mac-mini.local"]     # extra Host names allowed for this machine
```

## Changing the configuration

You can edit `config.toml` by hand, or use CLI commands that preserve comments and formatting:

```sh
calsync config get                              # parsed config as JSON (URLs and logins masked; --reveal)
calsync config set runtime.interval 2m          # one setting; an empty value removes it
calsync config set notify.bark_url https://api.day.app/YOUR_KEY
calsync rule add work --source me-google:Work --target me-icloud:Work --create-target --preview
calsync rule add work --source me-google:Work --target me-icloud:Work --create-target --content busy
calsync rule set work window 30d:365d           # also alarms, fields.*, delete_guard.*, paused
calsync rule remove work [--delete-copies]
calsync pause life                              # no cycle syncs it until: calsync resume life
calsync account add shared-icloud --provider caldav --server-url icloud --username shared@icloud.com
calsync account remove shared-icloud
calsync config history                          # who changed what, newest first
calsync config undo                             # undo the newest change not yet undone
```

- Every mutating config command accepts `--dry-run` (validate and show diff without writing) and `--json`. The new text is validated as a whole before writing; the previous file is saved as `config.toml.bak`, and the new file replaces it atomically.
- A write is refused if the file changed since calsync read it ("the file was changed outside calsync; reload and try again"): run the command again.
- When the daemon is running, the command executes via the daemon between cycles and takes effect immediately. Otherwise it runs in-process.
- `rule add --preview` reads the source and target immediately and reports how many events the rule would copy without modifying `config.toml` (it may refresh the cached calendar list). Offsets for `--alarms` starting with `-` require `=`: `--alarms=-10m,0m`.
- `rule remove` leaves the rule's copies in the target calendar untouched unless `--delete-copies` is passed. Because copies carry their rule's name, re-adding a rule with the same name later adopts them (`rule add` warns when it finds existing copies). `--delete-copies` deletes them first (including those outside `window`, subject to the mass-delete guard), then removes the rule. Re-pointing a retiring rule's target retires it against the new calendar, leaving copies in the old one untouched.
- `account add` stores no secret: run `calsync auth NAME` afterwards.
- `config history` records changes from CLI (`cli`), web UI (`ui`), the daemon (removing a retired rule), and manual edits picked up by hot reload (`external`); the newest 200 entries are kept.

### Hot reload

The daemon checks `config.toml` every 2 seconds between cycles (and right before each cycle) and applies valid edits without a restart; only accounts whose definition changed are reconnected. An invalid edit is ignored: the daemon keeps running the previous configuration, logs the error count, and sends a notification (`calsync config check` shows the details). Changing `[web] listen` requires a restart; `allowed_hosts` takes effect immediately.

## Files calsync creates

| Path | Contents |
| --- | --- |
| `~/.config/calsync/` | configuration file, Google OAuth client JSON, and `config.toml.bak` |
| macOS Keychain, service `calsync/<ref>` | refresh tokens and app-specific passwords (`keychain` backend) |
| `~/.local/state/calsync/state.db` (or `$CALSYNC_STATE_DIR`, `--state-dir`) | rebuildable cache plus run, change, and config history (`0600`) |
| `~/.local/state/calsync/run.lock` | prevents concurrent syncing processes (`calsync run`, `calsync daemon`) |
| `~/.local/state/calsync/calsync.sock` | daemon's local API socket (`0600`), removed on exit |
| `~/.local/state/calsync/web.key` | web UI pairing key (`0600`, created by `calsync web pair`) |
| `~/Library/LaunchAgents/dev.calsync.daemon.plist` | launchd agent (`calsync service install`) |
| `~/Library/Logs/calsync/daemon.log` | daemon log under launchd (counts and config names only) |
