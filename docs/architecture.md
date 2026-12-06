# How It Works, Safety & Privacy

## Sync cycle

```
                 ┌──────────────────────── one sync cycle ────────────────────────┐
 Google API ───► │ 1 pull     incremental delta per source calendar → local mirror │
                 │ 2 detect   CalDAV change check per target calendar              │
                 │            (sync-collection, then getctag, then a listing);     │
                 │            changed copies of our own events are read back       │
                 │ 3 plan     desired (the mirror, or the part inside the rule's   │
                 │            window) vs. actual (managed events in the target)    │
                 │            → create / update / delete; edited copies → revert   │
                 │ 4 guard    block suspicious mass deletes                        │
 CalDAV ◄─────── │ 5 push     conditional writes (If-None-Match / If-Match)        │
                 │ 6 record   run history in a local SQLite file                   │
                 └─────────────────────────────────────────────────────────────────┘
```

- **Idle request budget.** An unchanged cycle costs one calendar-list check per Google account, one incremental sync request per source calendar, and one change-detection request per target calendar — enforced by the end-to-end test suite.
- **Deterministic ownership.** Every resource written by calsync is named `calsync-<rule>-<id>.ics`. Ownership is visible from a CalDAV listing alone, so calsync never reads or modifies any event it did not create.
- **Visible-content revert detection.** When a managed copy changes on the target, calsync reads it back and compares what calendar apps actually display — times, title, notes, location, URL, recurrence, free/busy, and alerts — against the desired rendering. Bookkeeping added by servers or clients (timestamps, `SEQUENCE`, private `X-` properties, snoozed or dismissed alerts) is ignored. If visible content differs, the Google version is written back.
- **Revert loop breaker.** If a server or third-party app repeatedly rewrites a copy after calsync writes it, calsync pauses reverting that copy after 3 reverts within 6 hours, holds for 24 hours (logging a single warning while still syncing Google edits), and then attempts one clean write-back.
- **Rebuildable cache.** The local mirror, sync tokens, and target cache are rebuildable. Deleting the state directory triggers a clean reconciliation from both ends with zero duplicates (note that run/change/config history and `web.key` live in the same directory and cannot be rebuilt).
- **Recurring series.** A recurring series with individually edited or cancelled instances is stored as a single iCalendar resource with `RECURRENCE-ID` overrides, each carrying its own alerts.

Full design specifications live under [`docs/superpowers/specs/`](superpowers/specs/).

## What calsync writes into target calendars

Each Google event (a recurring series with all its overrides counts as one) becomes one iCalendar resource:

- **Resource name:** `calsync-<rule>-<id>.ics`, where `<rule>` is an 8-hex-digit tag derived from the rule name and `<id>` is a 24-hex-digit hash of the rule name, source calendar, and Google event ID.
- **`UID`:** `<id>@calsync`.
- **Hidden `X-` properties** (not displayed by calendar apps):
  - `X-CALSYNC-RULE` — name of the owning rule for raw-data inspection (ownership itself is decided by resource name).
  - `X-CALSYNC-HASH` — fingerprint of the source version written, allowing state rebuilds to skip redundant writes. Target-edit detection compares visible content instead, so edits are caught even if a client strips `X-` properties.
- **Event fields:** title, notes (HTML converted to plain text), location, start/end with `VTIMEZONE`s, recurrence (`RRULE`, `EXDATE`, `RDATE`, `RECURRENCE-ID`), free/busy, and one display alert (`VALARM`) per pop-up reminder. Under default [`fields`](configuration.md#field-policy), notes include `Attendees: Name <email>, …` and `Conference: <url>` (also written to `URL`). Under `content = "busy"`, title becomes `Busy` with no notes, location, or URL, while times, recurrence, free/busy, and alerts are preserved.
- **Never written:** `ATTENDEE` or `ORGANIZER` (preventing target servers from ever emailing invitations), room resources, or Google e-mail reminders.

## Safety guarantees

calsync is built for calendars where a missing reminder or accidental deletion is far worse than a briefly stale copy.

- **Strict ownership.** Resources not matching `calsync-…` are invisible to the engine — never read, updated, or deleted.
- **Evidence-based deletes.** A copy is deleted only when its source series is confirmed gone (or outside `window`) and its target resource was successfully read. An unreadable changed resource holds the cursor instead of being dropped.
- **Mass-delete guard.** A cycle proposing to delete more than `max_count` events (default `10`) or more than `max_ratio` (default `50%`, from 3 deletions upward) blocks the entire rule — performing zero creates, updates, or deletes — until you explicitly approve the exact fingerprinted set via the web UI or `calsync approve`.
- **Protected & degraded series.** A series that Google returns but calsync cannot parse in full never has its existing copy modified or deleted (`protected` / `degraded`).
- **Careful reverts.** If visible content cannot be determined reliably, calsync does not treat the copy as edited. Target edits detected during an interrupted or dry-run cycle are remembered and reverted on the next live run.
- **Fault isolation.** A failing calendar, account, or rule never blocks other rules.
- **Conditional writes.** Every CalDAV write uses `If-None-Match` / `If-Match`; conflicts trigger a re-read before retrying.

## Privacy and security

- **Read-only Google scope by default.** `calsync auth <account>` requests `calendar.readonly`. Write scope (`calendar.events`) is opt-in per account via `calsync auth <account> --write`. calsync never revokes grants automatically (revoking a token on a shared OAuth client invalidates sibling tokens).
- **Secret hygiene.** Credentials are read from stdin (hidden on TTY), verified before storage, kept in the macOS Keychain, environment variables, or `0600` files, and never printed or logged.
- **Title-free logs.** Normal logs and stored error strings never include event titles, descriptions, locations, attendees, or URLs.
- **Local boundaries.** The SQLite state database (`0600`) and local API socket (`0600`) stay on your machine. The web UI binds to `127.0.0.1` by default, loads zero third-party assets, and protects access with a pairing cookie. Note that a paired browser can view event titles and edit non-credential settings (including notification URLs), and `--json` CLI output or Bark/webhook alerts do contain event titles.
- **Safe redirects.** HTTP redirects are followed manually (required for iCloud cross-host routing), and HTTPS → HTTP downgrades are refused.

## Known limitations

- **Pop-up reminders only.** Google e-mail reminders are not synced.
- **Attendees are plain text.** Attendees are never added as real invitees; RSVP status is not synced.
- **Non-visible target edits.** Reverting compares standard visible fields; edits limited to metadata such as `STATUS`, `CLASS`, or `CATEGORIES` remain until the next source update. Target-side absolute alerts, snoozes (`RELATED-TO`), and app default alerts are left untouched.
- **Protected series wait.** Target edits to a currently unparseable (`protected`) series are reverted only once the series parses cleanly again.
- **iCloud revert field verification.** Target-edit reverts are tested against Radicale and a strict fake CalDAV server; verification on a physical iPhone against iCloud is still tracked on the [Roadmap](ROADMAP.md).
- **Renaming or removing rules.** Renaming a rule orphans its previous copies (delete them manually, or retire cleanly with `calsync rule remove NAME --delete-copies`). Do not point two separate calsync installs with the same rule name at the same target calendar.
- **Alerts on shared iCloud calendars.** Apple stores calendar alerts per Apple ID, so synced alerts on a calendar you share with someone else do not fire on their device (only their global Default Alert Time applies). To deliver custom or multiple alerts to another person's iPhone, add their iCloud account and sync directly into a calendar in their account.
- **Editing scope in Google.** Splitting a recurring series ("this and following") and editing attendees/invitations are not yet implemented.
- **Providers.** Sources are Google Calendar only and targets are CalDAV only for now.
