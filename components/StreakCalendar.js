'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { isSameDay, startOfDay, buildCalendarGrid } from '../lib/calendarGrid'
import { asUtcDate, formatInTimezone } from '../lib/timezone'
import { getLocale } from '../lib/i18n/locale'
import { languageOptions } from '../lib/languages'
import { nextSession } from './ClassCard'

// The streak popup (owner, 2026-11-30): the week as 7 boxes (🎤 taught,
// 🎧 attended), the banana stamp card (3 classes = 1 free banana), what you
// did this week, classes to join when the week isn't counted yet, and the
// month history behind a toggle. All numbers come from GET
// /api/users/me/streak, the same days the streak and stamps are counted from.
const DAY = 24 * 60 * 60 * 1000

export default function StreakCalendar({ userId, streakCount }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(null)
  const [classes, setClasses] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const [viewDate, setViewDate] = useState(() => new Date())
  const now = new Date()
  const langs = languageOptions(t)
  const lang = code => langs.find(l => l.code === code)

  const load = async () => {
    if (data) return
    try {
      const res = await fetch('/api/users/me/streak', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      const d = res.ok ? await res.json() : null
      if (!d) return
      setData(d)
      if (!d.this_week) {
        // Classes before Sunday night in the languages they learn, to keep
        // (or start) the streak. Not their own.
        const end = startOfDay(now); end.setDate(end.getDate() + (7 - ((now.getDay() + 6) % 7)))
        const list = await fetch('/api/classes').then(r => r.json()).catch(() => [])
        setClasses((Array.isArray(list) ? list : [])
          .filter(c => (d.learn_languages || []).includes(c.language_code) && c.teacher_id !== userId)
          .map(c => ({ c, s: nextSession(c, now) }))
          .filter(x => x.s && asUtcDate(x.s.session_date) < end)
          .sort((a, b) => asUtcDate(a.s.session_date) - asUtcDate(b.s.session_date))
          .slice(0, 2))
      }
    } catch {}
  }
  const toggle = () => { setOpen(o => !o); if (!open) load() }
  // The stamp-card tip's "Show me" opens this popup (components/FeatureTips.js).
  useEffect(() => {
    const show = () => { setOpen(true); load() }
    window.addEventListener('open-streak', show)
    return () => window.removeEventListener('open-streak', show)
  })

  const days = (data?.days || []).map(d => ({ ...d, at: asUtcDate(d.date) }))
  const today = startOfDay(now)
  const mondayOffset = (now.getDay() + 6) % 7
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayOffset + i)
    const done = days.filter(d => isSameDay(d.at, date))
    return { date, done, icon: done.some(d => d.kind === 'taught') ? '🎤' : done.length ? '🎧' : '', isToday: isSameDay(date, now) }
  })
  const weekLabels = week.map(({ date }) => new Intl.DateTimeFormat(getLocale(), { weekday: 'narrow' }).format(date))
  const thisWeekDone = week.flatMap(w => w.done.map(d => ({ ...d, date: w.date })))
  const current = data?.current ?? streakCount ?? 0
  const stamps = data?.stamps
  const justAwarded = stamps?.awarded_at && stamps.count === 0 && now - new Date(stamps.awarded_at) < DAY
  const grid = buildCalendarGrid(viewDate)
  const monthLabel = new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric' }).format(viewDate)
  const dayLabel = date => new Intl.DateTimeFormat(getLocale(), { weekday: 'short', day: 'numeric' }).format(date)
  const BTN = 'inline-flex border-2 border-navy rounded-full px-3 py-1 text-xs font-bold'

  return (
    <div className="relative">
      <button onClick={toggle}
        className="hidden sm:inline-block bg-brand-red/10 text-brand-red px-3 py-1 rounded-full text-sm font-bold border-2 border-brand-red/30 hover:bg-brand-red/20 transition-colors">
        {streakCount > 0 ? t('dashboard.weekStreak', { n: streakCount }) : t('streak.startBadge')}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 bg-white border-2 border-navy rounded-2xl z-20 w-[22rem] max-w-[90vw] shadow-[4px_4px_0_var(--color-navy)] overflow-hidden text-navy">
            {!data ? <p className="text-navy/65 text-sm text-center py-8">{t('common.loading')}</p> : (<>
              <div className="px-4 pt-4 pb-3">
                <p className="font-display font-extrabold text-2xl leading-tight">{current > 0 ? t('dashboard.weekStreak', { n: current }) : t('streak.start')}</p>
                <p className="text-navy/65 text-sm mt-0.5">
                  {data.this_week ? t('streak.countsNext', { n: current + 1 })
                    : current > 0 ? t('streak.nothingYet')
                    : `${t('streak.startNote')}${data.longest ? ' ' + t('streak.best', { n: data.longest }) : ''}`}
                </p>
                <div className="grid grid-cols-7 gap-1.5 mt-3">
                  {weekLabels.map((w, i) => <span key={i} className="text-center text-[11px] font-bold text-navy/55">{w}</span>)}
                  {week.map((w, i) => (
                    <span key={i} title={w.done.map(d => d.title).join(', ')}
                      className={`h-10 rounded-xl flex items-center justify-center text-lg border-2 ${w.icon ? 'bg-brand-red border-navy' : w.isToday ? 'border-dashed border-brand-red bg-white' : 'bg-cream border-navy/10'}`}>
                      {w.icon}
                    </span>
                  ))}
                </div>
              </div>

              {stamps && (justAwarded ? (
                <div className="bg-brand-yellow border-y-2 border-navy/15 px-4 py-3">
                  <p className="font-display font-extrabold text-lg">🎉 {t('streak.stampDone')}</p>
                  <p className="text-sm">{t('streak.stampDoneNote')}</p>
                </div>
              ) : (
                <div className="bg-[#fff8e0] border-y-2 border-navy/10 px-4 py-3">
                  <div className="flex justify-between items-baseline">
                    <p className="font-bold text-sm">🍌 {stamps.per - stamps.count === 1 ? t('streak.stampOne') : t('streak.stampMany', { n: stamps.per - stamps.count })}</p>
                    <span className="text-navy/55 text-xs">{stamps.count}/{stamps.per}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-2" aria-label={`${stamps.count}/${stamps.per}`}>
                    {Array.from({ length: stamps.per }, (_, i) => (
                      <span key={i} className={`w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 ${i < stamps.count ? 'bg-brand-yellow border-navy' : 'bg-white border-dashed border-navy/30'}`}>{i < stamps.count ? '🍌' : ''}</span>
                    ))}
                    <span className="text-lg">→</span>
                    <span className="w-10 h-10 rounded-xl border-2 border-navy bg-white flex items-center justify-center text-xl">🎁</span>
                  </div>
                  <p className="text-navy/65 text-xs mt-1.5">{t('streak.stampNote')}</p>
                </div>
              ))}

              {thisWeekDone.length > 0 && (
                <ul className="px-4 py-2.5 space-y-1">
                  {thisWeekDone.map((d, i) => (
                    <li key={i} className="text-sm">{d.kind === 'taught' ? '🎤' : '🎧'} <b>{dayLabel(d.date)}</b> · {t(d.kind === 'taught' ? 'streak.taught' : 'streak.attended')} “{d.title}”</li>
                  ))}
                </ul>
              )}

              {!data.this_week && (
                <div className="px-4 py-3">
                  <p className="font-bold text-sm">{current > 0 ? `⏳ ${t('streak.beforeSunday')}` : t('streak.thisWeek')}</p>
                  {classes.map(({ c, s }) => (
                    <Link key={c.id} href={`/classes/${c.id}`} className="flex items-center gap-2 border-2 border-navy rounded-xl px-2.5 py-1.5 mt-2 text-sm hover:bg-cream">
                      <span>{lang(c.language_code)?.flag}</span>
                      <span className="flex-1 min-w-0 truncate"><b>{formatInTimezone(s.session_date)}</b> · {c.title}</span>
                      <span className={`${BTN} bg-brand-red text-white`}>{t('streak.join')}</span>
                    </Link>
                  ))}
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    <Link href="/classes" className={`${BTN} bg-white`}>🔎 {t('streak.allClasses')}</Link>
                    {data.teach_language && <Link href="/classes/create" className={`${BTN} bg-white`}>🎤 {t('streak.teach', { lang: lang(data.teach_language)?.name || '' })}</Link>}
                  </div>
                </div>
              )}

              <div className="border-t-2 border-navy/10 px-4 py-2.5">
                <button type="button" onClick={() => setShowHistory(h => !h)} className="text-sm font-bold underline">
                  {showHistory ? t('streak.hideHistory') : `${t('streak.history')} →`}
                </button>
                {showHistory && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between">
                      <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))} className="w-6 h-6 rounded-full hover:bg-cream font-bold">‹</button>
                      <span className="text-xs font-bold capitalize">{monthLabel} · {t('streak.best', { n: data.longest })}</span>
                      <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))} className="w-6 h-6 rounded-full hover:bg-cream font-bold">›</button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 mt-1">
                      {grid.map(({ date, inCurrentMonth }, i) => {
                        const done = inCurrentMonth ? days.filter(d => isSameDay(d.at, date)) : []
                        const icon = done.some(d => d.kind === 'taught') ? '🎤' : done.length ? '🎧' : ''
                        return <span key={i} title={done.map(d => d.title).join(', ')}
                          className={`h-6 rounded-md flex items-center justify-center text-[11px] ${!inCurrentMonth ? 'text-navy/15' : icon ? 'bg-brand-red text-white' : 'text-navy/60'}`}>{icon || date.getDate()}</span>
                      })}
                    </div>
                    <p className="text-[11px] text-navy/55 mt-1.5">🎤 {t('streak.taught')} · 🎧 {t('streak.attended')} · <a href="/history" className="underline">{t('nav.viewFullHistory')}</a></p>
                  </div>
                )}
              </div>
            </>)}
          </div>
        </>
      )}
    </div>
  )
}
