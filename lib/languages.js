// The languages GongbuLeng teaches, and the CEFR ladder.
//
// Shared rather than copied: registration, class creation and the resources
// grid all render the same list, and a list that drifts between them means a
// language you can register to learn but can't create a class for.
//
// Takes `t` rather than importing it, because the names are translated and
// the caller already holds the language context.
export function languageOptions(t) {
  return [
    { code: 'KO', flag: '🇰🇷', name: t('home.langKorean') },
    { code: 'ES', flag: '🇪🇸', name: t('home.langSpanish') },
    { code: 'DE', flag: '🇩🇪', name: t('home.langGerman') },
    { code: 'EN', flag: '🇬🇧', name: t('home.langEnglish') },
    { code: 'PT', flag: '🇧🇷', name: t('home.langPortuguese') },
    { code: 'FR', flag: '🇫🇷', name: t('home.langFrench') },
    { code: 'IT', flag: '🇮🇹', name: t('home.langItalian') },
    // Full languages since 2026-12-01 (alert-only before).
    { code: 'ZH', flag: '🇨🇳', name: t('home.langChinese') },
    { code: 'JA', flag: '🇯🇵', name: t('home.langJapanese') },
  ]
}

// Flags by code, for places that only need the flag.
export const FLAGS = { KO: '🇰🇷', ES: '🇪🇸', DE: '🇩🇪', EN: '🇬🇧', PT: '🇧🇷', FR: '🇫🇷', IT: '🇮🇹', ZH: '🇨🇳', JA: '🇯🇵' }

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

// Teaching (owner, 2026-12-01): up to 3 languages, each B2 or higher, the
// first one being the main one. Same rule as the backend's cleanTeaching.
export const TEACH_LEVELS = ['Native', 'C2', 'C1', 'B2']
export const MAX_TEACH = 3
// Every language a member teaches, main first. Older records only have
// teach_language.
export const teachList = u => (u?.teach_languages?.length ? u.teach_languages : u?.teach_language ? [u.teach_language] : [])

// One brand colour per language, for decoration only: bands, flag circles,
// tinted buttons. Text stays navy on these light tints, since brand teal or
// yellow as text fails contrast. Full class names, not built strings, so
// Tailwind can see them. Shared by the guides page and the home hero.
export const LANGUAGE_COLORS = {
  KO: { band: 'bg-brand-blue', tint: 'bg-brand-blue/15', hover: 'hover:bg-brand-blue/30' },
  ES: { band: 'bg-brand-red', tint: 'bg-brand-red/15', hover: 'hover:bg-brand-red/30' },
  DE: { band: 'bg-brand-yellow', tint: 'bg-brand-yellow/20', hover: 'hover:bg-brand-yellow/40' },
  EN: { band: 'bg-brand-purple', tint: 'bg-brand-purple/15', hover: 'hover:bg-brand-purple/30' },
  PT: { band: 'bg-brand-green', tint: 'bg-brand-green/15', hover: 'hover:bg-brand-green/30' },
  FR: { band: 'bg-brand-teal', tint: 'bg-brand-teal/15', hover: 'hover:bg-brand-teal/30' },
  IT: { band: 'bg-brand-coral', tint: 'bg-brand-coral/15', hover: 'hover:bg-brand-coral/30' },
  ZH: { band: 'bg-brand-orange', tint: 'bg-brand-orange/15', hover: 'hover:bg-brand-orange/30' },
  JA: { band: 'bg-brand-pink', tint: 'bg-brand-pink/20', hover: 'hover:bg-brand-pink/40' },
}

// Korean learners measure themselves in TOPIK, not CEFR — a student who has
// passed TOPIK 3 does not think of themselves as "B1" and will not recognise
// a class labelled that way.
//
// CEFR stays the stored value. It is the only scale the other six languages
// use, and switching Korean rows to TOPIK would break every cross-language
// filter: browsing B1 would silently exclude Korean. TOPIK is shown alongside
// it, never instead of it.
//
// The correspondence is NIIED's own published linkage (한국어능력시험 TOPIK -
// 유럽공통참조기준 CEFR 연계표 및 등급기술문), supported by a 2025 alignment
// study in 한국어교육 that compared the two sets of level descriptors. It is a
// linkage rather than an identity — no TOPIK certificate states a CEFR level —
// which is the reason both are displayed rather than one being substituted
// for the other.
//
// Japanese and Chinese (owner, 2026-12-01) work the same way:
// - JLPT: the official CEFR reference printed on JLPT score reports since
//   December 2025 (jlpt.jp/e/about/cefr_reference.html). A pass maps to
//   N5 A1, N4 A2, N3 A2-B1, N2 B1-B2, N1 B2-C1 by score; each JLPT level is
//   shown at the highest CEFR level it reaches. JLPT stops at C1, so C2 has
//   no JLPT label.
// - HSK: the 9-level HSK 3.0 (first regular exams 13 Dec 2026). No official
//   CEFR table exists; this follows its own stages (1-3 beginner, 4-6
//   intermediate, 7-9 advanced) and is an approximation the owner chose
//   over the old 1-to-1 HSK 1-6 claim. Replace it if CTI publishes a table.
const EXAM_BY_CEFR = {
  KO: { A1: 'TOPIK 1', A2: 'TOPIK 2', B1: 'TOPIK 3', B2: 'TOPIK 4', C1: 'TOPIK 5', C2: 'TOPIK 6' },
  JA: { A1: 'JLPT N5', A2: 'JLPT N4', B1: 'JLPT N3', B2: 'JLPT N2', C1: 'JLPT N1' },
  ZH: { A1: 'HSK 1', A2: 'HSK 2–3', B1: 'HSK 4', B2: 'HSK 5–6', C1: 'HSK 7–8', C2: 'HSK 9' },
}

// The language's own exam level for a CEFR level, or '' when it has none.
export const examLevel = (languageCode, level) => EXAM_BY_CEFR[languageCode]?.[level] || ''

// Renders a level for display: the CEFR level plus the language's own exam
// level (Korean, Japanese, Chinese), else the bare level. A junk level comes
// back unchanged rather than "undefined · TOPIK undefined".
// `t` is optional: server components and the Open Graph image renderer call
// this without a translation context, and get the stored value back.
export function levelLabel(languageCode, level, t) {
  // 'Native' is the stored value, and every screen showing it was printing
  // it raw — so a Korean member read "Native" in an otherwise Korean page.
  // Translating it here rather than at each call site is also what stops the
  // label being mistaken for the value: callers now pass 'Native' and render
  // whatever comes back.
  if (level === 'Native') return t ? t('profile.native') : level
  const exam = examLevel(languageCode, level)
  return exam ? `${level} · ${exam}` : level
}

// English names, for the places that cannot call t(): server components and
// Open Graph images both run where the translation context — a client-side
// React provider — does not exist.
export const LANGUAGE_NAMES_EN = {
  KO: 'Korean', ES: 'Spanish', DE: 'German', EN: 'English',
  PT: 'Portuguese', FR: 'French', IT: 'Italian',
  ZH: 'Chinese', JA: 'Japanese',
}
