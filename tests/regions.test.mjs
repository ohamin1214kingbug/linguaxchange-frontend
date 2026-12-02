// Members are grouped by region on the admin page; a country in the wrong
// group, or in two, puts a member where the admin will not look for them.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { REGIONS, UNKNOWN, regionOfCode, regionOfTimezone } from '../lib/regions.js'

test('the countries members actually come from land in the right region', () => {
  const expected = {
    ES: 'Spain', DE: 'Rest of Europe', FR: 'Rest of Europe', IT: 'Rest of Europe', PT: 'Rest of Europe', GB: 'Rest of Europe',
    KR: 'East Asia', JP: 'East Asia', CN: 'East Asia', IN: 'South and Southeast Asia', VN: 'South and Southeast Asia',
    TR: 'Middle East', KZ: 'Central Asia', US: 'North America', CA: 'North America',
    BR: 'Latin America', MX: 'Latin America', AR: 'Latin America', MA: 'Africa', AU: 'Oceania',
  }
  for (const [code, region] of Object.entries(expected)) assert.equal(regionOfCode(code), region, code)
})

// A code we don't know, or none at all, is Unknown, listed last.
test('an unknown or missing code is Unknown, listed last', () => {
  assert.equal(regionOfCode(undefined), UNKNOWN)
  assert.equal(regionOfCode('ZZ'), UNKNOWN)
  assert.equal(REGIONS.at(-1), UNKNOWN)
})

// Members with no nationality are placed by time zone as a last resort.
test('time zones land in the right region', () => {
  const expected = {
    'Europe/Madrid': 'Spain', 'Atlantic/Canary': 'Spain', 'Europe/Berlin': 'Rest of Europe', 'Europe/Istanbul': 'Middle East',
    'America/New_York': 'North America', 'America/Indiana/Indianapolis': 'North America', 'America/Toronto': 'North America',
    'America/Mexico_City': 'Latin America', 'America/Sao_Paulo': 'Latin America', 'Asia/Seoul': 'East Asia',
    'Asia/Kolkata': 'South and Southeast Asia', 'Asia/Dubai': 'Middle East', 'Asia/Almaty': 'Central Asia',
    'Africa/Lagos': 'Africa', 'Australia/Sydney': 'Oceania', 'Asia/Nowhere': UNKNOWN, 'UTC': UNKNOWN,
  }
  for (const [tz, region] of Object.entries(expected)) assert.equal(regionOfTimezone(tz), region, tz)
  assert.equal(regionOfTimezone(null), UNKNOWN)
})

test('no country is listed under two regions', () => {
  const source = readFileSync(new URL('../lib/regions.js', import.meta.url), 'utf8')
  const codes = [...source.matchAll(/^\s+(?:\w+|'[\w ]+'): '([A-Z ]+)',$/gm)].flatMap(m => m[1].split(' '))
  assert.ok(codes.length > 200)
  assert.equal(new Set(codes).size, codes.length)
})

// The admin member list: one heading per region, biggest first, empty
// regions left out and Unknown last. A member whose region isn't in REGIONS would vanish from
// the list without any error, so every member has to come back out.
import { countryOptions, groupByRegion, placeOf } from '../lib/countries.js'

test('the admin list puts each member under their region, biggest first, empty regions left out', () => {
  const members = [
    { id: 1, nationality: 'Spain' },
    { id: 2, nationality: null }, // Google signup, never asked
    { id: 3, nationality: 'South Korea' },
    { id: 4, nationality: 'Atlantis' },
    { id: 5, nationality: 'Korean' }, // free text from before the dropdown
    { id: 6, nationality: 'Germany' },
    { id: 7, nationality: '' },
  ]
  assert.deepEqual(groupByRegion(members).map(([region, group]) => [region, group.map(m => m.id)]), [
    ['East Asia', [3, 5]],
    ['Spain', [1]],
    ['Rest of Europe', [6]],
    ['Unknown', [2, 4, 7]],
  ])
  assert.deepEqual(groupByRegion([]), [])
})

// Google sign-ups have no nationality: their phone number, then their time
// zone, places them, and the card says which one was used.
test('a member with no nationality is placed by phone, then time zone', () => {
  assert.deepEqual(placeOf({ nationality: 'Germany', phone_number: '+34612345678' }), { region: 'Rest of Europe', source: 'nationality' })
  assert.deepEqual(placeOf({ nationality: null, phone_number: '+34612345678', timezone: 'Asia/Seoul' }), { region: 'Spain', source: 'phone' })
  assert.deepEqual(placeOf({ nationality: '', phone_number: null, timezone: 'Europe/Madrid' }), { region: 'Spain', source: 'timezone' })
  assert.deepEqual(placeOf({ nationality: 'Atlantis', phone_number: 'not a number', timezone: 'UTC' }), { region: 'Unknown', source: null })
  assert.deepEqual(placeOf(), { region: 'Unknown', source: null })
})

test('no member vanishes from the admin list, whatever country they picked', () => {
  const members = [...countryOptions('EN').map(o => ({ nationality: o.value })), { nationality: null }, { nationality: 'Atlantis' }]
  assert.equal(groupByRegion(members).flatMap(([, group]) => group).length, members.length)
})

// Card colours: the frontend list must match the backend's, or a saved
// colour renders as the default and a picked one is refused.
import { PROFILE_COLORS, profileColorClass } from '../lib/profileColors.js'

test('card colours match the backend list, and unknown ones fall back', () => {
  const backend = readFileSync(new URL('../../linguaxchange-backend/utils/profileFields.js', import.meta.url), 'utf8')
  const listed = /PROFILE_COLORS = \[([^\]]+)\]/.exec(backend)?.[1].match(/'(\w+)'/g).map(c => c.slice(1, -1))
  if (listed) assert.deepEqual(Object.keys(PROFILE_COLORS), listed)
  assert.equal(profileColorClass(undefined), PROFILE_COLORS.yellow)
  assert.equal(profileColorClass('neon'), PROFILE_COLORS.yellow)
})
