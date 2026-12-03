'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { languageOptions } from '../lib/languages'
import { formatInTimezone } from '../lib/timezone'
import { getLocale } from '../lib/i18n/locale'

// First-class bonus (backend utils/firstClassBonus.js; owner-approved
// sample, 2026-12-03): post your first class within 7 days of joining and
// get +1 banana. "welcome" is the card on the last sign-up screen, with a
// ready-made class to post in one tap; "dashboard" is the countdown at the
// top of the dashboard. Neither shows once the offer is gone, or before the
// phone is verified (posting needs it).

// Guides exist for these (app/resources); the class links its A2 one.
const GUIDE_LANGS = ['KO', 'ES', 'DE', 'EN', 'PT', 'FR', 'IT']
const MINUTES = 30
const SIZE = 3
const LEVEL = 'A2'

// Tomorrow at 19:00, the member's own time.
function suggestedTime() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(19, 0, 0, 0)
  return d
}

export default function FirstClassOffer({ variant = 'dashboard', onPosted }) {
  const { t } = useLanguage()
  const [demand, setDemand] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [posted, setPosted] = useState(null)
  const [me, setMe] = useState(null)

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || 'null')
    setMe(user)
    if (!user || user.phone_verified === false) return
    fetch('/api/classes/teach-demand', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(r => r.json()).then(setDemand).catch(() => {})
  }, [])

  const offer = demand?.first_class_offer
  if (!posted && (!offer || !demand.language_code)) return null

  const code = demand.language_code
  const lang = languageOptions(t).find(l => l.code === code)
  const langName = lang?.name || code
  const title = t('firstClass.classTitle', { lang: langName })
  const when = suggestedTime()
  const guide = GUIDE_LANGS.includes(code) ? `https://gongbuleng.com/resources/${code.toLowerCase()}/${LEVEL.toLowerCase()}` : ''
  const ends = offer && new Date(offer.until).toLocaleDateString(getLocale(), { weekday: 'short', day: 'numeric', month: 'short' })
  const demandLine = !demand.learners ? t('firstClass.demandNone')
    : demand.upcoming ? t('firstClass.demandSome', { n: demand.learners, lang: langName })
    : t('firstClass.demand', { n: demand.learners, lang: langName })
  const changeHref = `/classes/create?${new URLSearchParams({
    language_code: code, level: LEVEL, topic: title, max_students: String(SIZE), ...(guide ? { guide } : {}),
  })}`

  const post = async () => {
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({
          language_code: code, level: LEVEL, topic: title, title, description: '',
          max_students: SIZE, duration_minutes: MINUTES, format: 'one-time', materials: guide,
          scheduled_at: when.toISOString(),
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setError(d.error || 'auth.errorSomethingWrong'); return }
      setPosted(d)
      onPosted?.(d.first_class_bonus || 0)
    } catch { setError('common.connectionError') } finally { setBusy(false) }
  }

  if (posted) return (
    <div className="bg-brand-yellow/20 border-2 border-navy rounded-xl p-4 mt-4 text-center">
      <p className="text-4xl">🎉</p>
      <p className="font-display font-extrabold text-navy text-xl mt-1">{t('firstClass.posted')}</p>
      <p className="text-navy/65 text-sm">{posted.title} · {formatInTimezone(when.toISOString(), me?.timezone, me?.time_format)}</p>
      {posted.first_class_bonus > 0 && <p className="font-bold text-navy mt-2">{t('firstClass.bonus')}</p>}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Link href={`/classes/${posted.id}`} className="block text-center bg-brand-red text-white border-2 border-navy rounded-full py-2 font-bold text-sm">{t('firstClass.share')}</Link>
        <Link href="/dashboard" className="block text-center bg-white text-navy border-2 border-navy rounded-full py-2 font-bold text-sm">{t('firstClass.seeClass')}</Link>
      </div>
    </div>
  )

  const daysLeft = offer.days_left === 1 ? t('firstClass.dayLeft') : t('firstClass.daysLeft', { n: offer.days_left })

  if (variant === 'dashboard') return (
    <section className="bg-white rounded-2xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] p-5 mb-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="font-display font-extrabold text-xl text-navy">🎁 {daysLeft}: {t('firstClass.bannerTitle')}</p>
        <Link href={changeHref} className="inline-flex items-center gap-1.5 border-2 border-navy rounded-full px-4 py-2 text-sm font-bold text-white bg-brand-red hover:bg-brand-red-dark transition-colors">{t('firstClass.bannerButton')} →</Link>
      </div>
      <div className="flex gap-1.5 mt-3" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7].map(d => <span key={d} className={`flex-1 h-2 rounded-full border border-navy/30 ${d <= 7 - offer.days_left ? 'bg-navy/15' : 'bg-brand-yellow'}`}/>)}
      </div>
      <p className="text-navy/65 text-sm mt-2">{demandLine} {t('firstClass.bannerNote', { date: ends })}</p>
    </section>
  )

  return (
    <div className="bg-brand-yellow/20 border-2 border-navy rounded-xl p-4 mt-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-display font-extrabold text-navy text-lg leading-tight">🎁 {t('firstClass.title')}</p>
        <span className="shrink-0 bg-navy text-white text-[11px] font-extrabold rounded-full px-2 py-0.5">{daysLeft}</span>
      </div>
      <p className="text-navy/75 text-sm mt-1">{demandLine}</p>
      <div className="bg-white border-2 border-navy rounded-xl p-3 mt-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="bg-brand-teal/15 text-brand-teal-dark px-2 py-0.5 rounded-full text-xs font-bold border border-brand-teal/40">{lang?.flag} {LEVEL}</span>
          <span className="text-navy/55 text-xs font-medium">{t('firstClass.meta', { min: MINUTES, n: SIZE })}</span>
        </div>
        <p className="font-display font-extrabold text-navy text-lg mt-1.5">{title}</p>
        <p className="text-navy/65 text-sm">🗓️ {t('firstClass.yourTime', { time: formatInTimezone(when.toISOString(), me?.timezone, me?.time_format) })}</p>
        {guide && <p className="text-navy/55 text-xs mt-1">📄 {t('firstClass.material', { lang: langName })}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button type="button" onClick={post} disabled={busy} className="block w-full text-center bg-brand-red text-white border-2 border-navy rounded-full py-2.5 font-bold disabled:opacity-50">{t('firstClass.post')}</button>
        <Link href={changeHref} className="block w-full text-center bg-white text-navy border-2 border-navy rounded-full py-2.5 font-bold">{t('firstClass.change')}</Link>
      </div>
      {error && <p className="text-brand-red text-xs font-bold mt-2">{t(error)}</p>}
      <p className="text-navy/55 text-xs mt-2">{t('firstClass.ends', { date: ends })}</p>
    </div>
  )
}
