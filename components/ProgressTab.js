'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { languageOptions } from '../lib/languages'
import { getLocale } from '../lib/i18n/locale'
import { saveRequestDraft } from '../lib/requestDraft'

// The dashboard's Progress tab (owner-approved sample, 2026-12-04): per
// language they learn, the level from their last level check, the guide's
// "I can" list to tick, its grammar topics with practice scores (and "Ask
// for a class" on anything not done), the questions they missed, and their
// classes. Backend routes/progress.js; guide outlines from /guide-outline.
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const GUIDE_LEVELS = ['A1', 'A2', 'B1', 'B2']
const DAY = 24 * 60 * 60 * 1000
const BTN = 'inline-flex items-center gap-1.5 border-2 border-navy rounded-full px-3 py-1 text-sm font-bold text-navy bg-white hover:bg-cream transition-colors'
const RED = 'inline-flex items-center gap-1.5 border-2 border-navy rounded-full px-3 py-1 text-sm font-bold text-white bg-brand-red hover:bg-brand-red-dark transition-colors'
const H = 'text-xs font-extrabold text-navy/55 uppercase tracking-wide mb-2'
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\*\*/g, '')
const words = s => strip(s).toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length >= 4)

const auth = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` })

// A class coming up on this topic: same language and level, sharing a word
// of 4+ letters with the topic. Rough on purpose (owner was told).
function matchClass(classes, code, level, title) {
  const want = new Set(words(title))
  return classes.find(c => c.language_code === code && c.level === level
    && words(`${c.title} ${c.topic || ''}`).some(w => want.has(w)))
}

function AskButton({ title, found, onAsk, t }) {
  return found
    ? <Link href={`/classes/${found.id}`} className="text-xs font-bold text-brand-teal-dark underline whitespace-nowrap">📅 {t('progress.classOn', { title: found.title })}</Link>
    : <button type="button" onClick={() => onAsk(title)} className="shrink-0 border-2 border-navy rounded-full px-2.5 py-0.5 text-xs font-extrabold text-navy bg-white hover:bg-cream whitespace-nowrap">🙋 {t('progress.ask')}</button>
}

function LanguageCard({ code, data, setStudy, profile, classes, t }) {
  const router = useRouter()
  const lang = languageOptions(t).find(l => l.code === code)
  const checks = data.checks.filter(c => c.language_code === code)
  const last = checks[0]
  const stated = profile?.learn_details?.[code]?.level
  // A level the member picked beats an older level check; a newer check wins.
  const picked = data.study?.[code]?.level
  const usePick = Boolean(picked) && (!last || new Date(picked.at) > new Date(last.created_at))
  const shown = usePick ? picked.level : last?.level
  const current = shown || (GUIDE_LEVELS.includes(stated) ? stated : 'A1')
  const guideLevel = GUIDE_LEVELS.includes(current) ? current : 'B2'
  const goal = LEVELS[Math.min(LEVELS.indexOf(current) + 1, LEVELS.length - 1)]
  const [outline, setOutline] = useState({ can: [], topics: [] })
  const date = iso => new Date(iso).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

  useEffect(() => {
    fetch(`/guide-outline?language=${code}&level=${guideLevel}`).then(r => r.json()).then(setOutline).catch(() => {})
  }, [code, guideLevel])

  const mine = data.study?.[code]?.[guideLevel] || {}
  const ticked = new Set(mine.can || [])
  const save = async (kind, index, value, level = guideLevel) => {
    const res = await fetch('/api/progress/study', { method: 'PUT', headers: auth(), body: JSON.stringify({ language_code: code, level, kind, index, value }) })
    const d = await res.json().catch(() => ({}))
    if (res.ok && d.study) setStudy(d.study)
  }
  const ask = topic => {
    saveRequestDraft({ language_code: code, level: guideLevel, topic: strip(topic).slice(0, 80) })
    router.push(`/classes?tab=requests&language=${code}`)
  }
  const guideHref = (lv, id) => `/resources/${code.toLowerCase()}/${lv.toLowerCase()}${id ? `#${id}` : ''}`
  const classesHere = data.classes[code] || { count: 0, minutes: 0 }
  const score = i => mine.practice?.[i]
  const doneTopic = (s, total) => Boolean(s) && s[0] * 3 >= (s[1] || total) * 2
  const topicsDone = outline.topics.filter(tp => doneTopic(score(tp.index), tp.total)).length
  const found = title => matchClass(classes, code, guideLevel, title)
  const lastUp = checks[1] && LEVELS.indexOf(last.level) > LEVELS.indexOf(checks[1].level)

  return (
    <section className="bg-white rounded-2xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] p-5 mb-6">
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div>
          <p className="font-display font-extrabold text-2xl text-navy">{lang?.flag} {lang?.name || code}</p>
          <p className="text-navy/65 text-sm">{t('progress.goal', { level: goal })} · {last ? t('progress.lastCheck', { date: date(last.created_at) }) : t('progress.noCheck')}{usePick && last ? ` · ${t('progress.checkSaid', { level: last.level })}` : ''}</p>
        </div>
        <div className={`border-2 border-navy rounded-xl px-4 py-2 text-center ${shown ? 'bg-brand-blue/10' : 'bg-white'}`}>
          <p className="font-display font-extrabold text-2xl text-navy leading-none">{shown || '?'}</p>
          <p className="text-[11px] font-bold text-navy/60">{usePick ? t('progress.youPicked') : last ? t('progress.levelNow') : t('progress.notChecked')}</p>
        </div>
      </div>

      <div className="flex mt-5 mb-1" role="group" aria-label={t('progress.pickHint')}>
        {GUIDE_LEVELS.map(lv => {
          const i = LEVELS.indexOf(lv), c = LEVELS.indexOf(shown || '')
          const state = !shown ? '' : i < c ? 'done' : i === c ? 'now' : lv === goal ? 'goal' : ''
          return (
            <button type="button" key={lv} onClick={() => lv !== shown && save('level', 0, null, lv)} aria-pressed={lv === shown}
              className="flex-1 text-center relative cursor-pointer group">
              <span className={`block h-2 ${state === 'done' || state === 'now' ? 'bg-brand-teal' : 'bg-navy/10'}`}/>
              <span className={`absolute left-1/2 -translate-x-1/2 -top-1.5 w-5 h-5 rounded-full border-[3px] border-navy ${state === 'done' ? 'bg-brand-teal' : state === 'now' ? 'bg-brand-yellow' : 'bg-white'} ${state === 'goal' ? 'border-dashed' : ''}`}/>
              <p className="text-xs font-extrabold text-navy mt-3 group-hover:underline">{lv}{state === 'goal' ? ' 🎯' : ''}</p>
            </button>
          )
        })}
      </div>
      <p className="text-[11px] text-navy/50 text-center">{t('progress.pickHint')}</p>

      {last && Object.keys(last.per_level || {}).length > 0 && (
        <div className="mt-4 pt-3 border-t-2 border-dashed border-navy/10">
          <p className={H}>{t('progress.byLevel', { date: date(last.created_at) })}</p>
          {Object.entries(last.per_level).map(([lv, [right, total]]) => (
            <div key={lv} className="flex items-center gap-3 text-sm font-bold text-navy py-0.5">
              <span className="w-7">{lv}</span>
              <span className="flex-1 h-2.5 rounded-full bg-navy/10 overflow-hidden"><span className={`block h-full ${right * 3 >= total * 2 ? 'bg-brand-teal' : 'bg-brand-yellow'}`} style={{ width: `${(right / total) * 100}%` }}/></span>
              <span className={`w-12 text-right ${right === total ? 'text-brand-teal-dark' : ''}`}>{right}/{total}{right === total ? ' ✓' : ''}</span>
            </div>
          ))}
        </div>
      )}

      {outline.can.length > 0 && (
        <div className="mt-4 pt-3 border-t-2 border-dashed border-navy/10">
          <p className={H}>{t('progress.canTitle', { level: guideLevel, n: ticked.size, total: outline.can.length })}</p>
          <div className="h-2 rounded-full bg-navy/10 overflow-hidden mb-2"><span className="block h-full bg-brand-teal" style={{ width: `${(ticked.size / outline.can.length) * 100}%` }}/></div>
          {outline.can.map((item, i) => (
            <div key={i} className="flex items-start gap-2.5 py-1">
              <input type="checkbox" checked={ticked.has(i)} onChange={e => save('can', i, e.target.checked)} className="w-5 h-5 mt-0.5 shrink-0 accent-brand-teal" aria-label={strip(item)}/>
              <span className={`text-sm flex-1 ${ticked.has(i) ? 'text-navy/60' : 'text-navy'}`}>{strip(item)}</span>
              {!ticked.has(i) && <AskButton title={item} found={found(item)} onAsk={ask} t={t} />}
            </div>
          ))}
          <p className="text-navy/55 text-xs mt-1">{t('progress.canNote')}</p>
        </div>
      )}

      {outline.topics.length > 0 && (
        <div className="mt-4 pt-3 border-t-2 border-dashed border-navy/10">
          <p className={H}>{t('progress.topicsTitle', { level: guideLevel, n: topicsDone, total: outline.topics.length })}</p>
          {outline.topics.map(tp => {
            const s = score(tp.index)
            const done = doneTopic(s, tp.total)
            return (
              <div key={tp.index} className={`flex items-center justify-between gap-2 flex-wrap rounded-xl px-3 py-1.5 mb-1 text-sm ${done ? 'bg-brand-teal/10' : s ? 'bg-brand-yellow/15' : 'bg-navy/5'}`}>
                <span className="text-navy">{done ? '✅' : s ? '⚠️' : '⬜'} {strip(tp.title)}</span>
                <span className="flex items-center gap-2 text-xs text-navy/60">
                  {s && t('progress.practice', { n: s[0], total: s[1] })}
                  <a href={guideHref(guideLevel, tp.id)} className="underline font-bold">{s ? t('progress.review') : t('progress.start')}</a>
                  {!done && <AskButton title={tp.title} found={found(tp.title)} onAsk={ask} t={t} />}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {last?.missed?.length > 0 && (
        <div className="mt-4 pt-3 border-t-2 border-dashed border-navy/10">
          <p className={H}>{t('progress.toReview')}</p>
          {last.missed.slice(0, 5).map((m, i) => (
            <div key={i} className="border-l-4 border-brand-yellow bg-brand-yellow/5 px-3 py-1.5 mb-2">
              <p className="text-sm font-bold text-navy">“{m.prompt}” <span className="text-navy/50 font-semibold">· {m.level}</span></p>
              <p className="text-xs text-navy/70">{t('progress.youChose', { given: m.given || '—', right: m.right })}</p>
            </div>
          ))}
        </div>
      )}

      {checks.length > 1 && (
        <div className="mt-4 pt-3 border-t-2 border-dashed border-navy/10">
          <p className={H}>{t('progress.history')}</p>
          {checks.slice(0, 5).map((c, i) => (
            <div key={i} className="flex justify-between text-sm py-0.5">
              <span className="text-navy/70">{date(c.created_at)}</span>
              <span className={`font-bold ${i === 0 && lastUp ? 'text-brand-teal-dark' : 'text-navy'}`}>{c.level} · {c.correct}/{c.total}{i === 0 && lastUp ? ' ↑' : ''}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mt-4">
        <div className="border-2 border-navy/10 rounded-xl p-2 text-center"><p className="font-display font-extrabold text-xl text-navy">{classesHere.count}</p><p className="text-xs text-navy/65">{t('progress.classes')}</p></div>
        <div className="border-2 border-navy/10 rounded-xl p-2 text-center"><p className="font-display font-extrabold text-xl text-navy">{t('history.hoursShort', { n: Math.round(classesHere.minutes / 6) / 10 })}</p><p className="text-xs text-navy/65">{t('progress.hours')}</p></div>
      </div>

      {!last && <p className="mt-4 border-2 border-dashed border-navy/30 rounded-xl p-3 text-sm text-navy">{t('progress.emptyCheck', { lang: lang?.name || code })}</p>}
      {last && GUIDE_LEVELS.includes(goal) && (
        <p className="mt-4 bg-[#fff8e6] border-2 border-navy rounded-xl px-3 py-2 text-sm text-navy">📚 {t('progress.next', { lang: lang?.name || code, level: goal, date: new Date(new Date(last.created_at).getTime() + 28 * DAY).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' }) })}</p>
      )}
      <div className="flex flex-wrap gap-2 mt-4">
        {last && GUIDE_LEVELS.includes(goal) && <a href={guideHref(goal)} className={RED}>{t('progress.openGuide', { level: goal })}</a>}
        <a href={`/classes?language=${code}`} className={BTN}>{t('progress.classesWeek')}</a>
        <a href={guideHref(guideLevel)} className={last ? BTN : RED}>{last ? t('progress.again') : t('progress.takeCheck', { lang: lang?.name || code })}</a>
      </div>
    </section>
  )
}

export default function ProgressTab({ profile }) {
  const { t } = useLanguage()
  const [data, setData] = useState(null)
  const [classes, setClasses] = useState([])
  useEffect(() => {
    fetch('/api/progress', { headers: auth() }).then(r => r.json()).then(d => setData(d?.checks ? d : { checks: [], study: {}, classes: {}, tandem_calls: 0 })).catch(() => {})
    fetch('/api/classes').then(r => r.json()).then(d => setClasses(Array.isArray(d) ? d : [])).catch(() => {})
  }, [])
  if (!data) return <p className="text-navy/65 text-sm">{t('common.loading')}</p>

  const learn = (profile?.learn_languages || []).filter(Boolean)
  if (!learn.length) return <p className="bg-white rounded-2xl p-6 border-2 border-navy text-navy/65 text-sm">{t('progress.noLanguages')} <a href="/profile" className="font-bold underline">→</a></p>

  const monthAgo = Date.now() - 30 * DAY
  const levelUps = learn.reduce((n, code) => {
    const c = data.checks.filter(x => x.language_code === code)
    return n + c.filter((x, i) => new Date(x.created_at) > monthAgo && c[i + 1] && LEVELS.indexOf(x.level) > LEVELS.indexOf(c[i + 1].level)).length
  }, 0)
  const spots = Object.values(data.study || {}).flatMap(byLevel => Object.values(byLevel))
  const canCount = spots.reduce((n, s) => n + (s.can?.length || 0), 0)
  const topicCount = spots.reduce((n, s) => n + Object.keys(s.practice || {}).length, 0)
  const sessions = Object.values(data.classes || {}).reduce((n, c) => n + c.count, 0) + (data.tandem_calls || 0)
  const setStudy = study => setData(d => ({ ...d, study }))

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[[levelUps, 'progress.sumLevelUps'], [canCount, 'progress.sumCan'], [topicCount, 'progress.sumTopics'], [sessions, 'progress.sumPractice']].map(([n, key]) => (
          <div key={key} className="bg-white rounded-2xl border-2 border-navy shadow-[3px_3px_0_var(--color-navy)] py-3 px-2 text-center">
            <p className="font-display font-extrabold text-2xl text-navy leading-tight">{n}</p>
            <p className="text-navy/65 text-xs font-semibold">{t(key)}</p>
          </div>
        ))}
      </div>
      {learn.map(code => <LanguageCard key={code} code={code} data={data} setStudy={setStudy} profile={profile} classes={classes} t={t} />)}
    </div>
  )
}
