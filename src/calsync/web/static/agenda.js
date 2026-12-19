// Overview: one row per occurrence, not per copy. Each destination has its own
// sync state and reminder policy, even when two lines read the same calendar.
import { html, useEffect, useMemo, useState } from "/static/vendor/htm-preact-standalone.mjs";
import { get, useStatus } from "/static/api.js";
import { addDays, byTime, on, prepare, shortDay, stampOf, startOfDay, startOfWeek, weekdayName } from "/static/calendar.js";
import { accountLabel, calendarLabel, calendarTitle, clockTime, dayLabel, serviceOf, ymd } from "/static/format.js";
import { alarmText } from "/static/forms/event.js";
import { t, getLang } from "/static/i18n.js";
import { Icon, Service } from "/static/icons.js";
import { calendarIcon, mapModel } from "/static/map.js";

function stateOf(state) {
  switch (state) {
    case "delivered": return [t("Synced"), "checked", "ok"];
    case "pending": return [t("Waiting to sync"), "clock", "wait"];
    case "paused": return [t("Paused"), "clock", "muted"];
    case "blocked": return [t("Pending review"), "warning", "wait"];
    case "failing": return [t("Sync failed"), "warning", "bad"];
    case "retiring": return [t("Removing"), "clock", "wait"];
    case "out_of_window": return [t("Outside the sync range"), "clock", "muted"];
    case "none": return [t("No line"), "warning", "muted"];
    default: return [t("Unknown"), "warning", "muted"];
  }
}

function DeliveryState({ state }) {
  const [label, icon, tone] = stateOf(state);
  return html`<span class=${`agenda-state ${tone}`}><${Icon} name=${icon}/>${label}</span>`;
}

// Keep identity unambiguous in a multi-account map. On a single route the
// account is in the map headings and the full accessible name for the row.
function Endpoint({ calendar, model, source }) {
  const { account, calendar_name: name } = calendar;
  const groups = source ? model.sources : model.targets;
  const service = groups.find((g) => g.name === account)?.service || serviceOf(calendar);
  const label = calendarLabel({ service, account, name: name || calendar.calendar }, { plain: true });
  return html`<span class="agenda-end" title=${label} aria-label=${label}>
    <span>${calendarTitle(account, name || calendar.calendar)}</span>
    ${groups.length > 1 ? html`<small><${Service} service=${service} small=${true}/>${accountLabel(account)}</small>` : null}
  </span>`;
}

function Copy({ source, delivery, model, icon }) {
  return html`<span class="agenda-copy" data-state=${delivery.state}>
    <span class="agenda-via">
      <${Icon} name=${icon}/>
      <${Endpoint} calendar=${source} model=${model} source=${true}/>
      <${Icon} name="arrow"/><span class="vh">${t("to")}</span>
      <${Endpoint} calendar=${delivery.target} model=${model}/>
    </span>
    <span class="agenda-alarm"><${Icon} name="bell"/>${alarmText(delivery.alarms_minutes_before)}</span>
    <${DeliveryState} state=${delivery.state}/>
  </span>`;
}

function Times({ event, day }) {
  if (event.all_day) return html`<b>${t("All day")}</b>`;
  const label = (d) => ymd(d) === ymd(day) ? clockTime(d) : `${shortDay(d)} ${clockTime(d)}`;
  return html`<b><time>${label(event.s)}</time></b><small><time>${label(event.e)}</time></small>`;
}

function EventRow({ event, day, model, sources }) {
  const { deliveries, source } = event;
  const first = deliveries[0];
  const pill = first && sources.get(first.rule);
  const colour = pill && pill.colour !== "none" ? pill.colour : "steel";
  const icon = calendarIcon(pill?.name || source.calendar_name);
  const mixed = deliveries.some((d) => d.state !== first.state);
  const count = deliveries.filter((d) => d.state === "delivered").length;
  return html`<button type="button" class="agenda-event" style=${{ "--tone": `var(--dot-${colour})` }}
      onClick=${() => { window.location.hash = `#/event/${encodeURIComponent(event.id)}`; }}>
    <span class="agenda-times num"><${Times} event=${event} day=${day}/></span>
    <i class="agenda-stripe" aria-hidden="true"></i>
    <span class="agenda-name">
      <strong class="agenda-title">${event.title || t("(no title)")}</strong>
      ${event.location ? html`<small>${event.location}</small>` : null}
    </span>
    <span class="agenda-copies">
      ${deliveries.length ? deliveries.map((d) => html`<${Copy} key=${d.rule}
        source=${source} delivery=${d} model=${model} icon=${icon}/>`) : html`<${DeliveryState} state="none"/>`}
    </span>
    <span class="agenda-mobile" aria-hidden="true">
      ${mixed
        ? html`<span class="agenda-state wait"><${Icon} name="warning"/>${t("Synced")} ${count}/${deliveries.length}</span>`
        : html`<${DeliveryState} state=${first?.state || "none"}/>`}
    </span>
    <${Icon} name="right"/>
  </button>`;
}

function DateBar({ day, today, week, select, onCalendar }) {
  const title = ymd(day) === ymd(today) ? t("Today")
    : ymd(day) === ymd(addDays(today, 1)) ? t("Tomorrow")
    : ymd(day) === ymd(addDays(today, -1)) ? t("Yesterday") : weekdayName(day);
  const label = title === weekdayName(day) ? shortDay(day) : dayLabel(day).replace(" ", " · ");
  return html`<div class="agenda-head">
    <div class="agenda-date"><h2 id="agenda-date">${title}</h2><span>${label}</span></div>
    <div class="agenda-days" role="group" aria-label=${t("Select a date")}>
      ${Array.from({ length: 7 }, (_, i) => {
        const date = addDays(week, i);
        const name = weekdayName(date);
        return html`<button type="button" data-date=${ymd(date)} aria-label=${dayLabel(date)}
            aria-pressed=${ymd(date) === ymd(day) ? "true" : "false"}
            aria-current=${ymd(date) === ymd(today) ? "date" : null}
            onClick=${() => select(ymd(date) === ymd(today) ? null : date)}>
          <small>${getLang() === "zh" ? name.slice(-1) : name}</small>
          <b class="num">${date.getDate()}</b>
        </button>`;
      })}
    </div>
    <button type="button" class="agenda-open" onClick=${() => onCalendar(day)}>
      ${t("View calendar")}<${Icon} name="right"/>
    </button>
  </div>`;
}

// The poller rerenders the overview as the day changes. Fetch the whole week
// once, using the browser's own midnights, so a day switch needs no request.
export function Agenda({ onCalendar }) {
  const { status, error } = useStatus();
  const [selected, select] = useState(null);
  const [data, setData] = useState(null);
  const [retry, setRetry] = useState(0);
  const today = startOfDay(new Date());
  const week = startOfWeek(today);
  const day = selected && ymd(startOfWeek(selected)) === ymd(week) ? selected : today;
  const from = week.toISOString(), to = addDays(week, 7).toISOString();
  const stamp = stampOf(status);
  const ready = Boolean(status && !error);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const signal = controller.signal;
    get("/api/events", { from, to }, { signal }).then((body) => {
      if (!signal.aborted) setData({ from, stamp, events: prepare(body.events, new Set()), truncated: body.truncated });
    }).catch((e) => {
      if (!signal.aborted && e.kind !== "unpaired") setData({ from, stamp, failed: true });
    });
    return () => controller.abort();
  }, [ready, from, to, stamp, retry]);

  const model = useMemo(() => status && mapModel(status), [status]);
  const failed = error || data?.failed;
  const loading = !failed && (!ready || data?.from !== from || data?.stamp !== stamp);
  const events = data?.events && data.from === from ? on(data.events, day).sort(byTime) : [];
  const sources = new Map((model?.rules || []).map((r) => [r.name, r.from]));
  const multiple = model && (model.sources.length > 1 || model.targets.length > 1);
  return html`<section class="agenda" data-accounts=${multiple ? "multiple" : null} aria-labelledby="agenda-date" aria-busy=${loading ? "true" : "false"}>
    <${DateBar} day=${day} today=${today} week=${week} select=${select} onCalendar=${onCalendar}/>
    ${failed ? html`<p class="agenda-message" role="status">
      ${t("Can't read the events right now.")}
      ${!error ? html`<button class="btn" type="button" onClick=${() => { setData(null); setRetry(retry + 1); }}>${t("Read it again")}</button>` : null}
    </p>` : html`<div class="agenda-list">
      ${data?.truncated ? html`<p class="agenda-message" role="status">${t("Too many events in this period: only part of them is shown.")}</p>` : null}
      ${events.length
        ? events.map((event) => html`<${EventRow} key=${event.id} event=${event} day=${day} model=${model} sources=${sources}/>`)
        : html`<p class="agenda-message" role="status">${loading ? t("Loading events…") : t("No events on this day.")}</p>`}
    </div>`}
  </section>`;
}
