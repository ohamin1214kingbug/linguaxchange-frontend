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
