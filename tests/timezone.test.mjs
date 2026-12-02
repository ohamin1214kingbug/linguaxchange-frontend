// The navbar asks a member to confirm their time zone when the device and
// the saved zone differ. Two spellings of one zone must not count as a
// difference, or members in those zones would be asked on every page.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sameTimezone } from '../lib/timezone.js'

test('the same zone matches, a different one does not', () => {
  assert.equal(sameTimezone('Europe/Madrid', 'Europe/Madrid'), true)
  assert.equal(sameTimezone('Europe/Madrid', 'Asia/Seoul'), false)
})

test('an old alias matches its current name', () => {
  assert.equal(sameTimezone('Asia/Calcutta', 'Asia/Kolkata'), true)
  assert.equal(sameTimezone('Europe/Kiev', 'Europe/Kyiv'), true)
})

test('a missing zone never matches', () => {
  assert.equal(sameTimezone(null, 'Europe/Madrid'), false)
  assert.equal(sameTimezone('Europe/Madrid', ''), false)
})

// formatInTimezone renders class times across the site. The wrong zone, or a
// zone-less string read as the device's local time, shows members a class at
// the wrong hour. Since df9f3d4 the format follows the site language, not
// the browser's. Matched loosely, so a newer ICU's spacing doesn't break it.
import { formatInTimezone } from '../lib/timezone.js'
import { setLocale } from '../lib/i18n/locale.js'

// The device zone, for the case that falls back to it. Los Angeles is far
// from UTC, Seoul and Madrid, so a time read in the wrong zone shows up.
process.env.TZ = 'America/Los_Angeles'
const NOON_UTC = '2026-12-01T12:00:00Z'

test('a class time shows in the member\'s zone, and a zone-less time is read as UTC', () => {
  setLocale('EN')
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul'), /21:00/)
  assert.match(formatInTimezone('2026-12-01T12:00:00', 'Asia/Seoul'), /21:00/)
  assert.match(formatInTimezone('2026-12-01T12:00:00+00:00', 'Europe/Madrid'), /13:00/)
  assert.match(formatInTimezone(new Date(NOON_UTC), 'Asia/Seoul'), /21:00/)
})

test('a member with no saved zone sees the device\'s', () => {
  setLocale('EN')
  assert.match(formatInTimezone(NOON_UTC, null), /04:00/)
})

test('12h or 24h follows the member\'s choice, otherwise the site language', () => {
  setLocale('EN')
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul', '12h'), /9:00\spm/i)
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul', '24h'), /21:00/)
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul'), /21:00/) // English (en-GB) is 24h
  setLocale('KO')
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul'), /오후\s9:00/) // Korean is 12h
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul', '24h'), /21:00/)
})

// A 12h clock is not padded: languages whose own clock is 24h used to show
// "09:00 pm". A 24h clock keeps its zero.
test('a 12h time has no leading zero in any site language; a 24h one keeps it', () => {
  for (const lang of ['EN', 'KO', 'ES', 'DE', 'PT', 'FR', 'IT']) {
    setLocale(lang)
    const shown = formatInTimezone(NOON_UTC, 'Asia/Seoul', '12h')
    assert.match(shown, /(^|\D)9:00/, `${lang}: ${shown}`)
    assert.doesNotMatch(shown, /09:00/, `${lang}: ${shown}`)
  }
  setLocale('EN')
  assert.match(formatInTimezone('2026-12-01T00:05:00Z', 'UTC', '12h'), /12:05\sam/i)
  assert.match(formatInTimezone(NOON_UTC, 'America/Los_Angeles', '24h'), /04:00/)
})

test('the month is written in the site language', () => {
  setLocale('EN')
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul'), /Dec/)
  setLocale('ES')
  assert.match(formatInTimezone(NOON_UTC, 'Asia/Seoul'), /dic/)
})

test('a broken saved zone still shows a time instead of breaking the page', () => {
  setLocale('EN')
  assert.match(formatInTimezone(NOON_UTC, 'Mars/Base'), /2026/)
})

// formatDay: the date on a teacher's university badge and on a certificate
// upload, seen across borders. 2 January is the ambiguous case: written as
// 01/02/2026 it reads as 1 February in the US. The month is spelled out, in
// the site language.
import { formatDay } from '../lib/timezone.js'

test('a day is written with its month spelled out, in the site language', () => {
  const shapes = {
    EN: /^2\sJan\s2026$/, KO: /^2026년\s1월\s2일$/, ES: /^2\sene\s2026$/, DE: /^2\.\sJan\.\s2026$/,
    PT: /^2\sde\sjan\.\sde\s2026$/, FR: /^2\sjanv\.\s2026$/, IT: /^2\sgen\s2026$/,
  }
  for (const [lang, shape] of Object.entries(shapes)) {
    setLocale(lang)
    assert.match(formatDay('2026-01-02T15:00:00+00:00'), shape, lang)
  }
})

// These are moments (stored with a zone), so the day is the viewer's own.
test('the day is the viewer\'s own, and nothing shows without a date', () => {
  setLocale('EN')
  assert.equal(formatDay('2026-12-01T03:00:00+00:00').replace(/\s/g, ' '), '30 Nov 2026') // 7 pm on 30 Nov in Los Angeles
  for (const missing of ['', null, undefined]) assert.equal(formatDay(missing), '')
})
