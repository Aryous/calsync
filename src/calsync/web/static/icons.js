// The icon system: one SVG sprite (UI glyphs drawn on a 16-unit grid in one 1.5 stroke, and the
// Google Calendar and iCloud service marks), rendered once by <Sprite/>, used by <Icon/>,
// <Service/> and <CalendarName/>. From the concept (.impeccable/mocks/canvas/index.html).
// No style attributes anywhere (CSP): sizes and colours come from styles.css classes.

import { html } from "/static/vendor/htm-preact-standalone.mjs";
import { calendarLabel, serviceName } from "/static/format.js";

const GLYPHS = {
  moon: html`<path transform="scale(.666667)" stroke-width="1.7" d="M20.8 14.8A9.2 9.2 0 0 1 9.3 3.2 9.2 9.2 0 1 0 20.8 14.8Z"/>`,
  sun: html`<path transform="scale(.666667)" stroke-width="1.7" d="M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>`,
  layers: html`<path transform="scale(.666667)" stroke-width="1.8" d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>`,
  sliders: html`<path transform="scale(.666667)" stroke-width="1.7" d="M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z"/>`,
  overview: html`<path transform="scale(.666667)" stroke-width="1.7" d="M3 6h2q6 0 9 6t7 6M3 18h2q4 0 6-4m4-7 1-1h5m-4-3 4 3-4 3"/>`,
  calendar: html`<path transform="scale(.666667)" stroke-width="1.7" d="M6 5h12q3 0 3 3v11q0 2-3 2H6q-3 0-3-3V8q0-3 3-3Zm1-3v5m10-5v5M3 10h18M8 14h2m4 0h2m-8 3h2"/>`,
  activity: html`<path transform="scale(.666667)" stroke-width="1.7" d="M2 12h5l3-9 4 18 3-9h5"/>`,
  briefcase: html`<path transform="scale(.666667)" stroke-width="1.7" d="M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2Zm3 0V5q0-2 2-2h4q2 0 2 2v2M3 11q9 4 18 0m-9 1v3"/>`,
  house: html`<path transform="scale(.666667)" stroke-width="1.7" d="M3 10 12 3l9 7v9q0 2-2 2h-5v-7h-4v7H5q-2 0-2-2Z"/>`,
  book: html`<path transform="scale(.666667)" stroke-width="1.7" d="M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14"/>`,
  bell: html`<path transform="scale(.666667)" stroke-width="1.7" d="M9 20q3 4 6 0m-3-18v2c-4 0-6 3-6 7 0 3-1 4-2 6h16c-1-2-2-3-2-6 0-4-2-7-6-7"/>`,
  checked: html`<path transform="scale(.666667)" stroke-width="1.7" d="M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM8 12l3 3 5-6"/>`,
  warning: html`<path transform="scale(.666667)" stroke-width="1.7" d="M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v6m0 3v.2"/>`,
  clock: html`<path transform="scale(.666667)" stroke-width="1.7" d="M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v5l3 2"/>`,
  arrow: html`<path transform="scale(.666667)" stroke-width="1.7" d="M4 12h16m-6-6 6 6-6 6"/>`,
  sync: html`<path transform="scale(.666667)" stroke-width="1.7" d="M20 10a8 8 0 0 0-14-3L4 10m0-5v5h5M4 14a8 8 0 0 0 14 3l2-3m0 5v-5h-5"/>`,
  right: html`<path transform="scale(.666667)" stroke-width="1.7" d="m9 5 7 7-7 7"/>`,
  left: html`<path transform="scale(.666667)" stroke-width="1.7" d="m15 5-7 7 7 7"/>`,
  gear: html`<circle cx="8" cy="8" r="2.1"/><path d="M8 1.8v1.6M8 12.6v1.6M14.2 8h-1.6M3.4 8H1.8M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1M12.4 12.4l-1.1-1.1M4.7 4.7 3.6 3.6"/>`,
  x: html`<path d="M4 4l8 8M12 4l-8 8"/>`,
  plus: html`<path d="M8 3.5v9M3.5 8h9"/>`,
  pen: html`<path d="M10.6 3.2l2.2 2.2-7.3 7.3-2.8.6.6-2.8z"/>`,
  revert: html`<path d="M5.5 4 3 6.5 5.5 9"/><path d="M3.3 6.5h6.2a3.3 3.3 0 0 1 0 6.6H7"/>`,
  alert: html`<circle cx="8" cy="8" r="5.8"/><path d="M8 5v3.4M8 10.8v.1"/>`,
  minus: html`<path d="M4 8h8"/>`,
  copy: html`<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.6"/><path d="M3 10.5V4.6C3 3.7 3.7 3 4.6 3h5.9"/>`,
  lock: html`<rect x="3.5" y="7" width="9" height="6.5" rx="1.6"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>`,
  check: html`<path d="M3.5 8.4 6.6 11.4 12.5 5"/>`,
};

export const ICONS = Object.keys(GLYPHS);

/** The sprite: once, first in the app. */
export function Sprite() {
  return html`<svg class="sprite" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="svc-icloud-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#6CC4F5"/><stop offset="1" stop-color="#3B82E8"/>
      </linearGradient>
      ${Object.entries(GLYPHS).map(([name, body]) => html`<symbol id=${`i-${name}`} viewBox="0 0 16 16">${body}</symbol>`)}
      <symbol id="svc-google" viewBox="0 0 32 32">
        <path fill="#fff" d="M3 3h26v26H3Z"/>
        <path fill="#4285f4" d="M1 6q0-5 5-5h19v6H7v18H1Z"/>
        <path fill="#1967d2" d="M1 25h6v6H5a4 4 0 0 1-4-4Z"/>
        <path fill="#34a853" d="M7 25h18v6H7Z"/>
        <path fill="#fbbc04" d="M25 6h6v19h-6Z"/>
        <path fill="#ea4335" d="M25 1h2q4 0 4 5v1h-6Zm0 24h6l-6 6Z"/>
        <text x="16" y="21" text-anchor="middle" font-size="12.5" font-weight="700" fill="#2563ce">31</text>
      </symbol>
      <symbol id="svc-icloud" viewBox="0 0 32 32">
        <path fill="url(#svc-icloud-sky)" d="M8 26a7 7 0 1 1 1-14 9 9 0 0 1 17 2 6.2 6.2 0 0 1-1 12Z"/>
      </symbol>
      <symbol id="svc-caldav" viewBox="0 0 26 26">
        <rect x="1.5" y="2.5" width="23" height="22" rx="5" fill="#fff" stroke="#DADCE0"/>
        <path d="M1.5 7.5a5 5 0 0 1 5-5h13a5 5 0 0 1 5 5v1h-23z" fill="#8D96A4"/>
        <path d="M8 13.5h10M8 17.5h6" stroke="#8D96A4" stroke-width="1.6" stroke-linecap="round"/>
      </symbol>
    </defs>
  </svg>`;
}

/** A UI glyph: <Icon name="sync"/>. Decorative unless ``label`` is given. */
export function Icon({ name, label, cls = "" }) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" };
  return html`<svg class=${`i ${cls}`.trim()} focusable="false" ...${a11y}><use href=${`#i-${name}`}/></svg>`;
}

/** A service mark (``google``, ``icloud``, ``caldav``), named for assistive tech. */
export function Service({ service, small = false }) {
  const id = service === "google" || service === "icloud" ? service : "caldav";
  return html`<svg class=${small ? "svc xs" : "svc"} role="img" aria-label=${serviceName(id)} focusable="false"><use href=${`#svc-${id}`}/></svg>`;
}

/** A calendar as it is always shown: service mark, name, account. */
export function CalendarName({ service, account, name, small = true }) {
  return html`<span class="cm" title=${calendarLabel({ service, account, name }, { plain: true })}>
    <${Service} service=${service} small=${small}/><span>${calendarLabel({ service, account, name })}</span>
  </span>`;
}

/** One shared mark for the header, pairing, map and browser tab. */
export function Mark() {
  return html`<img src="/static/favicon.svg" alt="" width="34" height="34"/>`;
}
