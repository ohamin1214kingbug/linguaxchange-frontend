// Which classes count as upcoming, and which sessions as finished. A session
// keeps status 'scheduled' after it ends, so a mistake here lists finished
// classes under "Upcoming" with a Join button, or moves a class someone is
// sitting in to their history.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextSessionDate, lastSessionDate, hasUpcomingSession, hasFinished } from '../lib/classSchedule.js'

// session_date comes from the API without a Z. In Seoul (UTC+9, no DST),
// reading it as local time instead of UTC moves it 9 hours, which every
// test below would notice.
process.env.TZ = 'Asia/Seoul'

const NOW = new Date('2026-12-01T12:00:00Z')
const upcoming = {
  class_sessions: [
    { session_date: '2026-11-30T12:00:00', status: 'scheduled' }, // yesterday, never flipped
    { session_date: '2026-12-01T12:10:00', status: 'cancelled' },
    { session_date: '2026-12-03T12:00:00', status: 'scheduled' },
    { session_date: '2026-12-01T12:30:00', status: 'scheduled' }, // in 30 minutes
  ],
}
const done = {
  class_sessions: [
    { session_date: '2026-11-30T12:00:00', status: 'scheduled' },
    { session_date: '2026-12-05T12:00:00', status: 'cancelled' },
  ],
}

test('the next session is the soonest scheduled one still ahead', () => {
  assert.equal(nextSessionDate(upcoming, NOW).toISOString(), '2026-12-01T12:30:00.000Z')
  assert.equal(hasUpcomingSession(upcoming, NOW), true)
})

test('a class with only past or cancelled sessions is not upcoming', () => {
  assert.equal(nextSessionDate(done, NOW), null)
  assert.equal(hasUpcomingSession(done, NOW), false)
  assert.equal(hasUpcomingSession({}, NOW), false)
})

test('the last session is the latest one not cancelled', () => {
  assert.equal(lastSessionDate(upcoming).toISOString(), '2026-12-03T12:00:00.000Z')
  assert.equal(lastSessionDate(done).toISOString(), '2026-11-30T12:00:00.000Z')
  assert.equal(lastSessionDate({}), null)
})

test('a session is finished only after its full length, 60 minutes by default', () => {
  const minutesAgo = m => new Date(Date.now() - m * 60_000).toISOString().slice(0, -1) // no Z, like the API
  assert.equal(hasFinished(minutesAgo(30), 60), false)
  assert.equal(hasFinished(minutesAgo(90), 60), true)
  assert.equal(hasFinished(minutesAgo(90), 120), false)
  assert.equal(hasFinished(minutesAgo(30)), false)
  assert.equal(hasFinished(minutesAgo(61)), true)
  assert.equal(hasFinished(null, 60), false)
})
