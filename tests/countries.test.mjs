// The nationality dropdown (signup, /welcome, /profile) and the admin page's
// region groups. The stored value is the English country name in every
// language, and the admin page groups members by it.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COUNTRY_CODES, countryOptions, regionOf } from '../lib/countries.js'

test('a missing or unknown nationality is Unknown', () => {
  for (const missing of [undefined, null, '', '   ']) assert.equal(regionOf(missing), 'Unknown')
  assert.equal(regionOf('Atlantis'), 'Unknown')
})

test('a stored nationality lands in its region, old free-text Korean included', () => {
  assert.equal(regionOf('Spain'), 'Spain')
  assert.equal(regionOf(' Spain '), 'Spain')
  assert.equal(regionOf('Germany'), 'Rest of Europe')
  assert.equal(regionOf('South Korea'), 'East Asia')
  assert.equal(regionOf('Korean'), 'East Asia')
})

// Unknown is for values that aren't a known country; a country members can
// pick must never end up there. British Indian Ocean Territory did until
// 2026-12-01.
test('every country in the dropdown has a region', () => {
  const unplaced = countryOptions('EN').map(o => o.value).filter(name => regionOf(name) === 'Unknown')
  assert.deepEqual(unplaced, [])
})

test('the dropdown stores the English name, shows the reader\'s, and sorts by what it shows', () => {
  const ko = countryOptions('KO')
  assert.deepEqual(ko.find(o => o.value === 'Spain'), { value: 'Spain', label: '스페인' })
  const labels = ko.map(o => o.label)
  assert.deepEqual(labels, [...labels].sort((a, b) => a.localeCompare(b, 'ko')))
  assert.deepEqual(countryOptions('XX'), countryOptions('EN'))
})

test('excluded nationalities are not offered', () => {
  for (const code of ['KP', 'IR', 'SY', 'CU']) assert.equal(COUNTRY_CODES.includes(code), false, code)
  assert.equal(countryOptions('EN').some(o => o.value === 'North Korea'), false)
})
