'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { languageOptions, levelLabel } from '../lib/languages'
import { getLocale } from '../lib/i18n/locale'
import { dateParts } from './ClassCard'
import { nextSessionDate } from '../lib/classSchedule'

// First-join bonus (participation plan 2; backend utils/firstJoinBonus.js;
// owner-approved sample 2026-12-03): attend your first class or tandem call
// within 7 days of joining, get +1 banana back. "welcome" lists the classes
// the welcome screen already found (`classes`); "dashboard" is a countdown.
// onActive(true) tells the welcome screen to drop its own list of the same
// classes. Hidden before the phone is verified (joining needs bananas).
export default function FirstJoinOffer({ variant = 'dashboard', classes = [], onActive }) {
  const { t } = useLanguage()
  const [offer, setOffer] = useState(null)
  const [me, setMe] = useState(null)

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || 'null')
    setMe(user)
    if (!user || user.phone_verified === false) return
    fetch('/api/classes/join-offer', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(r => r.json()).then(d => setOffer(d?.first_join_offer || null)).catch(() => {})
  }, [])
  useEffect(() => { onActive?.(Boolean(offer)) }, [offer])

  if (!offer) return null
  const ends = new Date(offer.until).toLocaleDateString(getLocale(), { weekday: 'short', day: 'numeric', month: 'short' })
  const daysLeft = offer.days_left === 1 ? t('firstClass.dayLeft') : t('firstClass.daysLeft', { n: offer.days_left })
  const flag = code => languageOptions(t).find(l => l.code === code)?.flag || ''

  if (variant === 'dashboard') return (
    <section className="bg-white rounded-2xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] p-5 mb-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="font-display font-extrabold text-xl text-navy">🎁 {daysLeft}: {t('joinBonus.bannerTitle')}</p>
        <Link href="/classes" className="inline-flex items-center gap-1.5 border-2 border-navy rounded-full px-4 py-2 text-sm font-bold text-white bg-brand-red hover:bg-brand-red-dark transition-colors">{t('joinBonus.bannerButton')} →</Link>
      </div>
      <div className="flex gap-1.5 mt-3" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6, 7].map(d => <span key={d} className={`flex-1 h-2 rounded-full border border-navy/30 ${d <= 7 - offer.days_left ? 'bg-navy/15' : 'bg-brand-blue'}`}/>)}
      </div>
      <p className="text-navy/65 text-sm mt-2">{t('joinBonus.note', { date: ends })}</p>
    </section>
  )

  return (
    <div className="bg-brand-blue/10 border-2 border-navy rounded-xl p-4 mt-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-display font-extrabold text-navy text-lg leading-tight">🎁 {t('joinBonus.title')}</p>
        <span className="shrink-0 bg-navy text-white text-[11px] font-extrabold rounded-full px-2 py-0.5">{daysLeft}</span>
      </div>
      {classes.length > 0 && (
        <div className="space-y-2 mt-3">
          {classes.slice(0, 2).map(c => {
            const when = dateParts(nextSessionDate(c).toISOString(), { timezone: me?.timezone, timeFormat: me?.time_format, locale: getLocale() })
            return (
              <Link key={c.id} href={`/classes/${c.id}`} className="flex gap-3 items-center bg-white border-2 border-navy rounded-xl p-2.5 hover:bg-cream">
                <span className="w-14 shrink-0 border-2 border-navy rounded-lg bg-brand-yellow/20 text-center py-1">
                  <span className="block text-[10px] font-bold uppercase text-navy">{when.weekday}</span>
                  <span className="block font-display font-extrabold text-xl text-navy leading-none">{when.day}</span>
                  <span className="block text-[10px] font-bold text-navy">{when.time}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-xs bg-brand-teal/15 text-brand-teal-dark px-1.5 py-0.5 rounded-full font-bold border border-brand-teal/40">{flag(c.language_code)} {levelLabel(c.language_code, c.level)}</span>
                  <span className="block font-bold text-navy text-sm mt-1 leading-tight">{c.title}</span>
                </span>
                <span className="shrink-0 bg-brand-red text-white border-2 border-navy rounded-full px-3 py-1 text-xs font-bold">{t('joinBonus.join')}</span>
              </Link>
            )
          })}
        </div>
      )}
      <p className="text-navy/65 text-xs mt-3">🤝 {t('joinBonus.tandemToo')} <Link href="/tandem" className="font-bold underline">{t('joinBonus.findPartner')}</Link></p>
      <p className="text-navy/55 text-xs mt-1">{t('joinBonus.ends', { date: ends })}</p>
    </div>
  )
}
