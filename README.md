<div align="center">

<img src="docs/images/logo.svg" width="76" height="76" alt="">

# calsync

**Self-hosted, one-way sync from Google Calendar to iCloud and CalDAV — with alerts intact.**

[![CI](https://github.com/Aryous/calsync/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryous/calsync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776ab.svg)](pyproject.toml)

**English** · [简体中文](README.zh-CN.md)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en/map-dark.png">
  <img src="docs/images/en/map.png" width="900" alt="calsync sync map: Google calendars on the left, iCloud calendars on the right, connected by live sync lines">
</picture>

</div>

<br>

## Why calsync

Google Calendar and Apple iCloud live in separate ecosystems: Google calendars can only be shared with Google accounts, and iCloud calendars only with Apple IDs. If you maintain a schedule in Google Calendar — manually or through an AI assistant — and need it to appear reliably on an iPhone or Mac, existing workarounds fall short:

| | ICS subscription | Hosted sync SaaS | **calsync** |
| --- | --- | --- | --- |
| **Update latency** | Hours to a day | Minutes | ~1 min (incremental) |
| **Native alerts** | Dropped | Varies | **Preserved per event & override** |
| **Data residency** | Public / secret URL | Third-party servers | **Self-hosted on your machine** |
| **Field control & busy-only** | None | Paid tiers | **Built-in per rule** |
| **Cost** | Free | Subscription | **MIT, free** |

```
Google Calendar ──► calsync (your machine) ──► iCloud / CalDAV ──► iPhone, Mac, …
  source of truth      incremental & safe        native alerts
```

## Capabilities

- **Alerts arrive intact.** Pop-up reminders sync alongside titles, locations, time zones, recurrence rules, and per-instance overrides — or can be replaced with per-rule alert policies.
- **Strictly one-way, safe by default.** calsync only touches `calsync-*` resources it created, reverts accidental edits on target copies, holds back suspicious mass deletes for confirmation, and preserves the last good copy when source data is malformed.
- **Lightweight incremental polling.** Uses Google `syncToken` and CalDAV change detection (`sync-collection` / `getctag`). An idle cycle costs one request per Google account, source calendar, and target calendar.
- **Visual control & Google write-back.** Overview shows sync lines and the day’s events with delivery status for each destination. Use Calendar to compare originals with copies and Activity to trace changes. With opt-in `--write` authorization, create, edit, drag-to-reschedule, or delete Google originals directly.
- **Flexible routing & privacy policies.** Many-to-many rules across multiple Google and CalDAV accounts (including iCloud Global, iCloud China mainland, and Radicale). Supports busy-only mirroring, attendee-to-notes formatting, and optional time windows.
- **Built for scripts and AI agents.** Every operational command supports `--json` and `--dry-run`, with validated, backed-up, undoable config edits and idempotent batch writes ([Agent CLI Guide](docs/agent-cli.md)).

## Interface

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/en/calendar.png" alt="Calendar week view with delivery states">
      <p><b>Calendar</b> — choose a day, two days, a week, two weeks, a month or a list. Filter by target calendar with the layers button. Your selection stays in place when you switch tabs.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/en/event.png" alt="Event detail inspector comparing original and copy">
      <p><b>Event inspection</b> — trace where an event originates, where it was delivered, and compare the Google original field-by-field against each copy.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/en/activity.png" alt="Paginated activity timeline">
      <p><b>Activity timeline</b> — reverse-chronological, paginated log of synced changes, cycles, Google writes, and config edits.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/en/attention.png" alt="Sync map showing expired auth and blocked deletes">
      <p><b>Alerts & approvals</b> — expired credentials or tripped delete guards surface directly as actionable cards with clear next steps.</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/en/phone.png" width="300" alt="Mobile view of the sync map"><br>
  <sub>Responsive mobile layout with light / dark themes and English / Chinese UI.</sub>
</p>

## Quick start

Requires Python 3.12+ and [uv](https://docs.astral.sh/uv/). Setup takes about 15 minutes (mostly creating your Google Cloud OAuth client).

### 1. Install

```sh
uv tool install git+https://github.com/Aryous/calsync
calsync --version
```

### 2. Create credentials

- **Google OAuth client (once):** In the [Google Cloud console](https://console.cloud.google.com/), create a project, enable **Google Calendar API**, configure the **OAuth consent screen** (External) and **publish it to "In production"** (otherwise Google expires refresh tokens every 7 days), then create a **Desktop app** OAuth client ID and save the JSON:

  ```sh
  mkdir -p ~/.config/calsync
  cp ~/Downloads/client_secret_*.json ~/.config/calsync/google-client.json
  chmod 600 ~/.config/calsync/google-client.json
  ```

- **iCloud app-specific password:** Generate one at [account.apple.com](https://account.apple.com) → *Sign-In and Security* → *App-Specific Passwords*.

### 3. Configure and sign in

Create `~/.config/calsync/config.toml` (or use `calsync account add` / `calsync rule add`):

```toml
[google]
client_secret_file = "~/.config/calsync/google-client.json"

[accounts.me-google]
provider = "google"
credential = { backend = "keychain", ref = "calsync/me-google" }

[accounts.me-icloud]
provider = "caldav"
server_url = "icloud"              # auto-detects Global or China mainland
username = "you@icloud.com"        # your Apple ID
credential = { backend = "keychain", ref = "calsync/me-icloud" }

[[rules]]
name = "life"
source = { account = "me-google", calendar = "Life" }
target = { account = "me-icloud", calendar = "Life", create_if_missing = true }
```

Validate and authenticate:

```sh
calsync config check
calsync auth me-google             # read-only by default; add --write to edit events from calsync
calsync auth me-icloud             # prompts for the app-specific password
```

### 4. Preview, sync, and run in the background

```sh
calsync run --dry-run              # preview planned changes without writing
calsync run                        # run one sync cycle
calsync daemon                     # keep syncing on schedule (Ctrl-C to stop)
```

On macOS, install as a login service with `calsync service install` (check with `calsync service status`).

### 5. Open the Web UI

The daemon serves the web UI on `http://127.0.0.1:8766` by default. Pair a browser once:

```sh
calsync web pair
```

Open the printed link in your browser (treat it like a password; rotate anytime with `calsync web reset-key`).

## Safety & privacy

- **Scoped ownership:** Only resources named `calsync-<rule>-<id>.ics` are ever read, updated, or deleted. All other events in your target calendar are untouched.
- **Mass-delete guard:** Suspicious bulk deletions pause the rule without modifying anything until you approve the exact fingerprinted set.
- **Read-only by default:** Google OAuth requests `calendar.readonly` unless you explicitly opt into `--write`. Credentials live in the macOS Keychain, environment variables, or `0600` files — never printed or logged.
- **Self-contained & rebuildable:** Normal logs never contain event titles or URLs, the web UI loads zero external resources, and deleting the local cache directory rebuilds cleanly without duplicates.

## Documentation

| Guide | Contents |
| --- | --- |
| [Configuration](docs/configuration.md) | `config.toml` reference, field & alert policies, hot reload, files created |
| [Daemon, Service & Web UI](docs/daemon.md) | Scheduling, macOS launchd, Bark / webhook alerts, LAN access & reverse proxy |
| [Command Line](docs/cli.md) | Full CLI commands, state inspection, Google write commands, exit codes |
| [How It Works & Safety](docs/architecture.md) | Sync cycle, iCalendar format, revert loop breaker, security model, limitations |
| [Troubleshooting & Upgrading](docs/troubleshooting.md) | Common issues, `CALSYNC_DEBUG=1`, upgrading |
| [AI Agent Guide](docs/agent-cli.md) | JSON output contracts and safe automation workflows |
| [Roadmap](docs/ROADMAP.md) | Completed milestones and planned work |

## Development

```sh
git clone https://github.com/Aryous/calsync && cd calsync
uv sync
uv run pytest -W error -q
uv run ruff check src tests && uv run ruff format --check src tests && uv run pyright
```

Contributor and agent conventions live in [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). All test fixtures use synthetic data — never commit real calendar data or credentials.

## License

MIT © 2026 Aryous. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
