'use client'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { languageOptions, levelLabel, TEACH_LEVELS, MAX_TEACH } from '../lib/languages'

// The languages a member teaches (owner, 2026-12-01): up to 3, a level for
// each, the first one is the main one. Used by the welcome steps and the
// profile. value = { languages: ['KO', 'EN'], levels: { KO: 'Native', EN: 'C1' } }.
// The last language can't be removed: everyone teaches at least one.
export default function TeachPicker({ value, onChange }) {
  const { t } = useLanguage()
  const langs = languageOptions(t)
  const { languages, levels } = value
  const lang = code => langs.find(l => l.code === code)

  const toggle = code => {
    if (languages.includes(code)) {
      if (languages.length === 1) return
      const rest = { ...levels }; delete rest[code]
      onChange({ languages: languages.filter(c => c !== code), levels: rest })
    } else if (languages.length < MAX_TEACH) {
      onChange({ languages: [...languages, code], levels: { ...levels, [code]: 'Native' } })
    }
  }
  const makeMain = code => onChange({ languages: [code, ...languages.filter(c => c !== code)], levels })
  const setLevel = (code, lv) => onChange({ languages, levels: { ...levels, [code]: lv } })

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {langs.map(l => {
          const on = languages.includes(l.code)
          return (
            <button key={l.code} type="button" onClick={() => toggle(l.code)} aria-pressed={on}
              disabled={!on && languages.length >= MAX_TEACH}
              className={`border-2 border-navy rounded-full px-3 py-1.5 text-sm font-bold transition-colors disabled:opacity-40 ${on ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}>
              {l.flag} {l.name}
            </button>
          )
        })}
      </div>
      {languages.length > 0 && (<>
        <p className="text-sm font-bold text-navy mt-5 mb-2">{t('teachPick.levelEach')}</p>
        <div className="space-y-2">
          {languages.map((code, i) => (
            <div key={code} className="flex flex-wrap items-center gap-2 border-2 border-navy rounded-xl px-3 py-2">
              <span className="font-bold text-navy flex-1 min-w-[8rem]">
                {lang(code)?.flag} {lang(code)?.name}
                <span className="font-normal text-navy/65 text-xs"> · {i === 0 ? t('teachPick.main')
                  : <button type="button" onClick={() => makeMain(code)} className="underline">{t('teachPick.makeMain')}</button>}</span>
              </span>
              <span className="flex gap-1">
                {TEACH_LEVELS.map(lv => (
                  <button key={lv} type="button" onClick={() => setLevel(code, lv)} aria-pressed={levels[code] === lv}
                    className={`border-2 rounded-full px-2.5 py-0.5 text-xs font-bold transition-colors ${levels[code] === lv ? 'border-navy bg-brand-yellow text-navy' : 'border-navy/20 bg-white text-navy'}`}>
                    {levelLabel(code, lv, t)}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </div>
        <p className="text-navy/65 text-xs mt-2">{t('teachPick.count', { n: languages.length })}</p>
      </>)}
    </div>
  )
}
