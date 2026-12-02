// Which part of the world a country is in, by ISO code. Used by the admin
// page to group members; pure, so it can be tested without the country-name
// files lib/countries.js loads.
//
// The first version had five continents, which put Korea with India and the
// United States with Brazil: for a language exchange those are different
// communities. Spain is its own group (owner, 2026-12-02): most members
// study in Madrid, so "Europe" was mostly one country.
//
// "Middle East" follows the UN's Western Asia, so it includes Turkey and the
// Caucasus. "Latin America" includes Mexico and the Caribbean.
const CODES = {
  Spain: 'ES',
  'Rest of Europe': 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK',
  'Middle East': 'AE AM AZ BH GE IL IQ IR JO KW LB OM PS QA SA SY TR YE',
  'East Asia': 'CN HK JP KP KR MN MO TW',
  'South and Southeast Asia': 'AF BD BN BT ID IN KH LA LK MM MV MY NP PH PK SG TH TL VN',
  'Central Asia': 'KG KZ TJ TM UZ',
  'North America': 'BM CA GL PM US',
  'Latin America': 'AG AI AR AW BB BL BO BQ BR BS BZ CL CO CR CU CW DM DO EC FK GD GF GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PR PY SR SV SX TC TT UY VC VE VG VI',
  Africa: 'AC AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW IO KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TA TD TG TN TZ UG YT ZA ZM ZW',
  Oceania: 'AS AU CC CK CX FJ FM GU KI MH MP NC NF NR NU NZ PF PG PW SB TK TO TV VU WF WS',
}

// A member we can't place: no known nationality, phone country or time zone.
export const UNKNOWN = 'Unknown'
// Tie order on the admin page (it sorts by size); Unknown always last.
export const REGIONS = [...Object.keys(CODES), UNKNOWN]

export const REGION_ICONS = {
  Spain: '🇪🇸', 'Rest of Europe': '🇪🇺', 'Middle East': '🌍', 'East Asia': '🌏', 'South and Southeast Asia': '🌏',
  'Central Asia': '🌏', 'North America': '🌎', 'Latin America': '🌎', Africa: '🌍', Oceania: '🌏', [UNKNOWN]: '❔',
}

const REGION_BY_CODE = Object.fromEntries(
  Object.entries(CODES).flatMap(([region, codes]) => codes.split(' ').map(code => [code, region]))
)

export function regionOfCode(code) {
  return REGION_BY_CODE[code] || UNKNOWN
}

// From an IANA time zone (users.timezone, e.g. "Europe/Madrid"), for members
// who never gave a nationality. No time zone → country table is installed,
// so: the zones that name Spain, the American and Asian zones members are
// likely to have, and the continent for the rest.
// ponytail: an uncommon American or Asian zone is Unknown; add it here if
// one turns up on the admin page.
const SPAIN_ZONES = new Set(['Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta'])
const NORTH_AMERICA_ZONE = /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Juneau|Sitka|Nome|Adak|Yakutat|Metlakatla|Boise|Detroit|Menominee|Indiana\/|Kentucky\/|North_Dakota\/|Toronto|Vancouver|Edmonton|Winnipeg|Regina|Halifax|St_Johns|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Dawson|Iqaluit|Nuuk|Godthab|Montreal)|^Pacific\/Honolulu$|^US\/|^Canada\//
const ASIA_ZONES = {
  'East Asia': 'Seoul Tokyo Shanghai Chongqing Harbin Hong_Kong Macau Taipei Ulaanbaatar Pyongyang',
  'South and Southeast Asia': 'Kolkata Calcutta Bangkok Jakarta Manila Singapore Kuala_Lumpur Ho_Chi_Minh Saigon Dhaka Karachi Kathmandu Colombo Yangon Phnom_Penh Vientiane Kabul Brunei Dili Thimphu',
  'Middle East': 'Dubai Riyadh Tehran Jerusalem Tel_Aviv Baghdad Beirut Amman Kuwait Qatar Bahrain Muscat Yerevan Baku Tbilisi Damascus Aden Gaza Hebron',
  'Central Asia': 'Almaty Tashkent Bishkek Dushanbe Ashgabat Samarkand',
}
const REGION_BY_ASIA_CITY = Object.fromEntries(
  Object.entries(ASIA_ZONES).flatMap(([region, cities]) => cities.split(' ').map(city => [`Asia/${city}`, region]))
)

export function regionOfTimezone(tz) {
  if (!tz) return UNKNOWN
  if (SPAIN_ZONES.has(tz)) return 'Spain'
  if (tz === 'Europe/Istanbul') return 'Middle East'
  if (tz.startsWith('Europe/') || tz === 'Atlantic/Reykjavik') return 'Rest of Europe'
  if (tz.startsWith('Africa/')) return 'Africa'
  if (NORTH_AMERICA_ZONE.test(tz)) return 'North America'
  if (tz.startsWith('America/')) return 'Latin America'
  if (tz.startsWith('Australia/') || tz.startsWith('Pacific/')) return 'Oceania'
  return REGION_BY_ASIA_CITY[tz] || UNKNOWN
}
