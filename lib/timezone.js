import { getLocale } from './i18n/locale.js'

const API = ''

// IANA zone name (e.g. "Asia/Seoul"), not a raw UTC offset — offsets break
// under DST, IANA names don't.
export function detectTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null
  } catch (e) {
    return null
  }
}

// One zone can have two names ("Asia/Kolkata" / "Asia/Calcutta",
// "Europe/Kyiv" / "Europe/Kiev"), and a browser may report either. Running
// both through Intl gives the same spelling for the same zone, so an alias
// is never reported as a mismatch.
export function sameTimezone(a, b) {
  if (!a || !b) return false
  try {
    const canonical = tz => new Intl.DateTimeFormat('en-US', { timeZone: tz }).resolvedOptions().timeZone
    return canonical(a) === canonical(b)
  } catch (e) {
    return a === b
  }
}

// Called right after establishing a session (login, register, Google
// callback). Always sends the detected value rather than fetching first to
// compare — the write is idempotent (same value in = no visible change), so
// comparing first would just be an extra round trip for no behavioral
// difference. Updates the cached localStorage user object with whatever the
// backend confirms, so later pages can read it without another fetch.
// Fire-and-forget: never blocks navigation, never surfaces an error.
export async function syncTimezone(userId, token) {
  const timezone = detectTimezone()
  if (!timezone) return
  try {
    const res = await fetch(`${API}/api/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ timezone })
    })
    if (!res.ok) return
    const updated = await res.json()
    const stored = JSON.parse(localStorage.getItem('user') || '{}')
    localStorage.setItem('user', JSON.stringify({ ...stored, timezone: updated.timezone }))
  } catch (e) {
    // best-effort — a failed sync just means times render in the browser's
    // local zone (the pre-existing default) until the next login
  }
}

// Historically some API timestamps came back as a UTC instant with no 'Z'
// suffix or offset (e.g. "2026-08-03T01:00:00"). A bare `new Date(...)` on a
// date-time string with no timezone marker is parsed as LOCAL time per the
// JS spec, not UTC, silently shifting the displayed time by the viewer's own
// UTC offset. session_date was the reason this function exists.
//
// As of 2026-09-01 every timestamp column in the database is timestamptz, so
// the API always sends an offset and this is a passthrough for current data.
//
// Kept so callers do not have to know which timestamps carry a zone — that
// knowledge is exactly what went wrong before, spread across a dozen call
// sites. It also still repairs any bare string that reaches the frontend
// from somewhere else. Passing an already-parsed Date through unchanged
// keeps it safe to call on values callers may have already converted.
function asUtcDate(date) {
  if (date instanceof Date) return date
  const hasZone = /Z$|[+-]\d{2}:?\d{2}$/.test(date)
  return new Date(hasZone ? date : `${date}Z`)
}

// Renders a UTC ISO date string in `timezone` if given, or the browser's
// local zone otherwise (Intl's own default when timeZone is undefined) —
// which is exactly what a bare `.toLocaleString()` call already did, so
// this is a safe drop-in for a guest or a user with no stored timezone yet.
export function formatInTimezone(dateISO, timezone, timeFormat) {
  try {
    const format = new Intl.DateTimeFormat(getLocale(), {
      timeZone: timezone || undefined,
      dateStyle: 'medium',
      timeStyle: 'short',
      // undefined = the locale's own convention. Only an explicit 12h/24h
      // choice overrides it, so an unset member gets what their language
      // expects rather than what their laptop is set to.
      hour12: timeFormat ? timeFormat === '12h' : undefined
    })
    // Languages with a 24h clock (en-GB, de, fr, it, pt-BR) keep their
    // two-digit hour when switched to 12h: "09:00 pm". A 12h clock is not
    // padded, so the zero is dropped; 24h times keep theirs ("04:00").
    const twelveHour = format.resolvedOptions().hour12
    return format.formatToParts(asUtcDate(dateISO))
      .map(part => twelveHour && part.type === 'hour' ? part.value.replace(/^0(?=\d)/, '') : part.value)
      .join('')
  } catch (e) {
    return asUtcDate(dateISO).toLocaleString(getLocale())
  }
}

// Deterministic rendering for the server pass and the first client render.
//
// Intl's default locale differs between Node and the browser (en-US vs the
// visitor's), so pinning only the timezone still produces two different
// strings and React reports a hydration mismatch. This avoids Intl entirely,
// so both sides emit the same bytes; the viewer's own locale and zone take
// over once the component has mounted.
export function utcLabel(dateISO) {
  const d = asUtcDate(dateISO)
  const p = n => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`
}

// A calendar day, in the viewer's locale, with the month spelled out.
//
// Bare toLocaleDateString() renders 01/02/2026 — which a reader in the US and
// a reader in Spain parse as two different dates. These dates sit on public,
// cross-border pages: a teacher profile, a verification badge. A short month
// name removes the ambiguity without imposing one country's ordering on
// everyone.
//
// The participation record deliberately does NOT use this: it is a document
// meant to read identically for every recipient, so it pins both locale and
// timezone rather than following the viewer.
export function formatDay(dateISO) {
  if (!dateISO) return ''
  return new Date(dateISO).toLocaleDateString(getLocale(), {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

export { asUtcDate }
