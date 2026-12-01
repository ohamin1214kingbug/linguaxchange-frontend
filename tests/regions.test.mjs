// Members are grouped by region on the admin page; a country in the wrong
// group, or in two, puts a member where the admin will not look for them.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { REGIONS, regionOfCode } from '../lib/regions.js'

test('the countries members actually come from land in the right region', () => {
  const expected = {
    ES: 'Europe', DE: 'Europe', FR: 'Europe', IT: 'Europe', PT: 'Europe', GB: 'Europe',
    KR: 'East Asia', JP: 'East Asia', CN: 'East Asia', IN: 'South and Southeast Asia', VN: 'South and Southeast Asia',
    TR: 'Middle East', KZ: 'Central Asia', US: 'North America', CA: 'North America',
    BR: 'Latin America', MX: 'Latin America', AR: 'Latin America', MA: 'Africa', AU: 'Oceania',
  }
  for (const [code, region] of Object.entries(expected)) assert.equal(regionOfCode(code), region, code)
})

// A nationality that isn't a known country has no code and is Other. A member
// with no nationality at all is Not given (lib/countries.js decides that
// before a code is looked up), listed after Other.
test('an unknown or missing code is Other; Other and Not given are listed last', () => {
  assert.equal(regionOfCode(undefined), 'Other')
  assert.equal(regionOfCode('ZZ'), 'Other')
  assert.deepEqual(REGIONS.slice(-2), ['Other', 'Not given'])
})

test('no country is listed under two regions', () => {
  const source = readFileSync(new URL('../lib/regions.js', import.meta.url), 'utf8')
  const codes = [...source.matchAll(/^\s+(?:\w+|'[\w ]+'): '([A-Z ]+)',$/gm)].flatMap(m => m[1].split(' '))
  assert.ok(codes.length > 200)
  assert.equal(new Set(codes).size, codes.length)
})

// The admin member list: one heading per region, in REGIONS order, empty
// regions left out. A member whose region isn't in REGIONS would vanish from
// the list without any error, so every member has to come back out.
import { countryOptions, groupByRegion } from '../lib/countries.js'

test('the admin list puts each member under their region, in order, empty regions left out', () => {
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
    ['Europe', [1, 6]],
    ['East Asia', [3, 5]],
    ['Other', [4]],
    ['Not given', [2, 7]],
  ])
  assert.deepEqual(groupByRegion([]), [])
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
