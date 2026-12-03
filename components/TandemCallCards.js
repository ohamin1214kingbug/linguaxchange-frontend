'use client'
import { useState } from 'react'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { getLocale } from '../lib/i18n/locale'

// Tandem Phase 2 (backend utils/tandemOutcomes.js; owner-approved samples,
// 2026-12-03). Used by the tandem chat, the Tandem page and History.

// The question after a call. `question` comes from the backend:
// { call_id, kind: 'rate' | 'came' | 'met' }. The 5 stars look like the
// class review (components/RatingForm.js).
export function TandemQuestion({ question, name, partnerId, onDone }) {
  const { t } = useLanguage()
  const [kind, setKind] = useState(question.kind)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const answer = async body => {
    setBusy(true); setError('')
    try {
      const res = await fetch(`/api/tandems/calls/${question.call_id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(body),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setError(d.error || 'tandem.failed'); return }
      if (d.next === 'rate') { setKind('rate'); return }
      setDone(true)
      onDone?.()
    } catch { setError('common.connectionError') } finally { setBusy(false) }
  }

  if (done) return <p className="text-brand-teal-dark text-sm font-bold">✓ {t('tandem.qThanks')}</p>

  const CHOICE = 'border-2 border-navy rounded-full px-3 py-2 text-sm font-bold text-navy bg-white hover:bg-brand-yellow/20 transition-colors disabled:opacity-50'
  const box = (title, text, body, note) => (
    <div className="bg-cream rounded-xl p-4 border-2 border-navy/10">
      <p className="text-sm font-bold text-navy">{title}</p>
      {text && <p className="text-navy/65 text-xs mb-2">{text}</p>}
      {body}
      {note && <p className="text-navy/55 text-xs mt-2">{note}</p>}
      {error && <p className="text-brand-red text-xs font-bold mt-2">{t(error)}</p>}
    </div>
  )

  if (kind === 'came') return box(t('tandem.qCameTitle', { name }), t('tandem.qCameText', { name }),
    <div className="grid grid-cols-2 gap-2 mt-1">
      <button type="button" disabled={busy} onClick={() => answer({ answer: 'missed' })} className={CHOICE}>❌ {t('tandem.qCameNo')}</button>
      <button type="button" disabled={busy} onClick={() => answer({ answer: 'met_other' })} className={CHOICE}>✅ {t('tandem.qMetOther')}</button>
    </div>, t('tandem.qCameNote'))

  if (kind === 'met') return box(t('tandem.qMetTitle', { name }), t('tandem.qMetText'),
    <div className="grid grid-cols-2 gap-2 mt-1">
      <button type="button" disabled={busy} onClick={() => answer({ answer: 'met_other' })} className={CHOICE}>✅ {t('tandem.qMetYes')}</button>
      <button type="button" disabled={busy} onClick={() => answer({ answer: 'not_met' })} className={CHOICE}>{t('tandem.qMetNo')}</button>
    </div>, t('tandem.qMetNote'))

  return box(t('tandem.qRateTitle', { name }), question.kind === 'rate' ? t('tandem.qRateBoth') : null, <>
    <div className="flex gap-1 mb-3" role="radiogroup" aria-label={t('tandem.qRateTitle', { name })}>
      {[1, 2, 3, 4, 5].map(star => (
        <button key={star} type="button" onClick={() => setRating(star)} role="radio" aria-checked={rating === star} aria-label={`${star} ★`}
          className={`text-2xl transition-colors ${rating >= star ? 'text-brand-yellow' : 'text-navy/50'}`}>★</button>
      ))}
    </div>
    <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2} maxLength={500} placeholder={t('tandem.qComment')}
      className="w-full border-2 border-navy/20 rounded-xl px-3 py-2 text-sm resize-none mb-2 focus:border-brand-red focus:outline-none transition-colors"/>
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <button type="button" onClick={() => answer({ answer: 'rate', rating, comment })} disabled={rating === 0 || busy}
        className="bg-brand-red text-white px-4 py-2 rounded-full text-sm font-bold border-2 border-navy disabled:opacity-40 disabled:border-navy/20">{t('tandem.qSend')}</button>
      {partnerId && <a href={`/teachers/${partnerId}#report`} className="text-navy/65 text-xs underline font-bold">🚩 {t('tandem.qReport', { name })}</a>}
    </div>
  </>)
}

// Shown on the Tandem page and in a tandem chat while the member's tandems
// are paused for missed calls.
export function TandemPaused({ until }) {
  const { t } = useLanguage()
  const date = new Date(until).toLocaleDateString(getLocale(), { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <section className="bg-white rounded-2xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] overflow-hidden">
      <p className="bg-brand-yellow border-b-2 border-navy px-5 py-2 text-xs font-extrabold tracking-wide text-navy uppercase">⏸️ {t('tandem.pausedTitle', { date })}</p>
      <div className="p-5">
        <p className="text-navy/80 text-sm">{t('tandem.pausedBody')}</p>
        <p className="text-navy/55 text-xs mt-3">{t('tandem.pausedHelp')}</p>
      </div>
    </section>
  )
}
