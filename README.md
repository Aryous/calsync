<div align="center">

<img src="docs/images/logo.svg" width="76" height="76" alt="">

# calsync

**Self-hosted, one-way sync from Google Calendar to iCloud or CalDAV, with pop-up reminders intact.**

[![CI](https://github.com/Aryous/calsync/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryous/calsync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776ab.svg)](pyproject.toml)

**English** · [简体中文](README.zh-CN.md) · [Website](https://aryous.github.io/calsync/?lang=en) · [Try the demo](https://aryous.github.io/calsync/?lang=en#flow) · [Quick start](#quick-start)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en/map-dark.png">
  <img src="docs/images/en/map.png" width="900" alt="Overview with four sync lines from Google to iCloud and a daily agenda showing reminders and delivery status for each destination">
</picture>

<p><sub>Select a calendar in Overview to highlight its connections. Pick a day to check reminders and sync status for each destination.</sub></p>

</div>

<br>

## Why calsync

If you plan the family schedule in Google Calendar and your family uses Apple Calendar, you can keep editing in one place. When a weekly class moves just for this week, change that occurrence in Google. calsync copies the new time and reminders to iCloud.

**For the original reminders to reach someone else, sync directly to their own iCloud calendar.** People who share an iCloud calendar through another Apple ID may only receive their own default alerts.

| | ICS subscription | Hosted sync service | **calsync** |
| --- | --- | --- | --- |
| **Updates** | On the calendar app's refresh schedule | Varies by service | Checks about once a minute by default |
| **Alerts** | Depends on the app | Varies by service | Copies pop-up reminders, including changes to individual occurrences |
| **Data flow** | Public or private feed URL | Through a third party | From Google through your machine to your chosen calendar |
| **Field control** | Depends on the feed | Varies by plan | Per-rule settings, including busy-only |
| **Cost** | Free | Often a subscription | Free, MIT license |

## Capabilities

- **Alerts arrive intact.** Pop-up reminders sync alongside titles, locations, time zones, recurrence rules, and per-instance overrides — or can be replaced with per-rule alert policies.
- **Strictly one-way, safe by default.** calsync only touches `calsync-*` resources it created, reverts accidental edits on target copies, holds back suspicious mass deletes for confirmation, and preserves the last good copy when source data is malformed.
- **Lightweight incremental polling.** Uses Google `syncToken` and CalDAV change detection (`sync-collection` / `getctag`). An idle cycle costs one request per Google account, source calendar, and target calendar.
- **Optional Google editing.** Google access is read-only by default. Authorize with `--write` to create, edit, or delete Google events from the web UI or CLI, or drag an event to reschedule it in Calendar. Changes to iCloud or CalDAV copies never sync back to Google.
- **Flexible routing & privacy policies.** Many-to-many rules across multiple Google and CalDAV accounts (including iCloud Global, iCloud China mainland, and Radicale). Supports busy-only mirroring, attendee-to-notes formatting, and optional time windows.
- **Built for scripts and AI agents.** Every operational command supports `--json` and `--dry-run`, with validated, backed-up, undoable config edits and idempotent batch writes ([Agent CLI Guide](docs/agent-cli.md)).

## Interface

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/en/calendar.png" alt="Calendar week view with delivery states">
      <p><b>Calendar</b> · Open the day selected in Overview or switch between six views, from a single day to a month or a list. Filter by destination with the layers button.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/en/event.png" alt="Event detail inspector comparing original and copy">
      <p><b>Event details</b> · Select an event to see when each copy arrived and compare its time, location, and reminders with the Google original.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/en/activity.png" alt="Activity timeline showing events added in one sync and their destination calendars">
      <p><b>Activity</b> · Filter by Changes, Syncs, or Problems to see which copies each sync updated.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/en/attention.png" alt="Overview cards showing deletions awaiting approval and the command to reconnect an account">
      <p><b>Alerts and approvals</b> · Review pending deletions or copy the command to reconnect an account. Other lines keep syncing.</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/en/phone.png" width="300" alt="Mobile sync map with a date picker and daily agenda"><br>
  <sub>Check connections and the day's events on your phone. The interface supports English and Chinese in light and dark modes.</sub>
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

calsync runs on your own device. The website demo uses sample events and requires no sign-in. See the [privacy policy](https://aryous.github.io/calsync/privacy/?lang=en).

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
