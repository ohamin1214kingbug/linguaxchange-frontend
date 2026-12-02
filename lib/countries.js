import { getCountries, parsePhoneNumber } from 'react-phone-number-input/input'
import countryNamesEn from 'react-phone-number-input/locale/en'
import countryNamesKo from 'react-phone-number-input/locale/ko'
import countryNamesEs from 'react-phone-number-input/locale/es'
import countryNamesDe from 'react-phone-number-input/locale/de'
import countryNamesPt from 'react-phone-number-input/locale/pt'
import countryNamesFr from 'react-phone-number-input/locale/fr'
import countryNamesIt from 'react-phone-number-input/locale/it'
import { regionOfCode, regionOfTimezone, UNKNOWN, REGIONS } from './regions.js'

// Lifted out of the signup form once /profile needed the same dropdown.
// Two copies would mean the excluded list below could be updated in one
// place and quietly not the other.

// Comprehensively-sanctioned countries excluded from signup — named
// explicitly here so the list is easy to see and adjust, rather than a
// magic filter buried in the render.
const EXCLUDED_NATIONALITIES = new Set(['KP', 'IR', 'SY', 'CU'])

const COUNTRY_NAMES_BY_LANG = { EN: countryNamesEn, KO: countryNamesKo, ES: countryNamesEs, DE: countryNamesDe, PT: countryNamesPt, FR: countryNamesFr, IT: countryNamesIt }

export const COUNTRY_CODES = getCountries()
  .filter(code => countryNamesEn[code] && !EXCLUDED_NATIONALITIES.has(code))

// The stored value is the ENGLISH country name, not the code and not the
// localized name — that's the format signup has always written, and it's what
// the teacher profile and saved-teacher cards render straight out of the
// database. Only the label changes with the reader's language.
//
// Sorted by that label, since alphabetical order differs per language.
export function countryOptions(language) {
  const names = COUNTRY_NAMES_BY_LANG[language] || countryNamesEn
  return COUNTRY_CODES
    .map(code => ({ value: countryNamesEn[code], label: names[code] || countryNamesEn[code] }))
    .sort((a, b) => a.label.localeCompare(b.label, (language || 'EN').toLowerCase()))
}

// The region for a stored nationality (the English country name, see above).
// A few old free-text values (written before the dropdown) are mapped by hand.
const CODE_BY_ENGLISH_NAME = {
  ...Object.fromEntries(Object.entries(countryNamesEn).map(([code, name]) => [name, code])),
  Korean: 'KR',
}
export function regionOf(nationality) {
  if (!nationality || !String(nationality).trim()) return UNKNOWN
  return regionOfCode(CODE_BY_ENGLISH_NAME[String(nationality).trim()])
}

// Where the admin page files a member: their nationality, or else the
// country of their phone number, or else their time zone (Google sign-ups
// are never asked a nationality: 36 of 68 members had none on 2026-12-02).
// `source` says which one, since phone and time zone say where someone
// lives, not their nationality. Admin page only; nothing is saved.
export function placeOf({ nationality, phone_number, timezone } = {}) {
  const byNationality = regionOf(nationality)
  if (byNationality !== UNKNOWN) return { region: byNationality, source: 'nationality' }
  let phoneCountry
  try { phoneCountry = parsePhoneNumber(phone_number || '')?.country } catch {}
  const byPhone = regionOfCode(phoneCountry)
  if (byPhone !== UNKNOWN) return { region: byPhone, source: 'phone' }
  const byTimezone = regionOfTimezone(timezone)
  if (byTimezone !== UNKNOWN) return { region: byTimezone, source: 'timezone' }
  return { region: UNKNOWN, source: null }
}

// The admin member list: [region, members], biggest region first, empty
// regions dropped and Unknown last. Here rather than in the page so it can
// be tested.
export function groupByRegion(users) {
  return REGIONS
    .map(region => [region, users.filter(u => placeOf(u).region === region)])
    .filter(([, group]) => group.length > 0)
    .sort(([a, ga], [b, gb]) => (a === UNKNOWN) - (b === UNKNOWN) || gb.length - ga.length)
}
