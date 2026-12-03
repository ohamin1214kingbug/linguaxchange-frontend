'use client'
// "When are you usually free?" (owner-approved sample, 2026-12-04):
// learners tick parts of the week; teachers see, while posting a class,
// how many learners of that language are free (never who). Keys are
// "<weekday 0=Mon>-<part>" in the member's own time zone; the backend
// (utils/freeTimes.js) moves them into the teacher's zone.
import { useState } from 'react'
import { useLanguage } from '../lib/i18n/LanguageContext'
import { getLocale } from '../lib/i18n/locale'

export const PARTS = [['morning', '🌅', '9–13'], ['afternoon', '☀️', '13–17'], ['evening', '🌆', '17–21'], ['night', '🌙', '21–24']]
const PART_START = { morning: 10, afternoon: 15, evening: 19, night: 21 }
// 1 Jan 2024 was a Monday.
const dayNames = () => [0, 1, 2, 3, 4, 5, 6].map(i => new Date(2024, 0, 1 + i).toLocaleDateString(getLocale(), { weekday: 'short' }))

function Grid({ cell, t }) {
  const days = dayNames()
  return (
    <table className="w-full table-fixed text-xs border-separate border-spacing-1">
      <thead><tr><th className="w-24"/>{days.map(d => <th key={d} className="font-extrabold text-navy/70">{d}</th>)}</tr></thead>
      <tbody>
        {PARTS.map(([p, icon, hours]) => (
          <tr key={p}>
            <th className="text-left font-bold text-navy whitespace-nowrap pr-1">{icon} {t(`freeTimes.${p}`)}<br/><span className="font-normal text-navy/50">{hours}</span></th>
            {days.map((d, i) => <td key={i}>{cell(`${i}-${p}`, `${d} ${t(`freeTimes.${p}`)}`)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function FreeTimesPicker({ value = [], onChange }) {
  const { t } = useLanguage()
  const on = new Set(value)
  const flip = k => onChange(on.has(k) ? value.filter(v => v !== k) : [...value, k])
  return (
    <Grid t={t} cell={(k, label) => (
      <button type="button" onClick={() => flip(k)} aria-pressed={on.has(k)} aria-label={label}
        className={`w-full h-9 rounded-lg border-2 font-extrabold ${on.has(k) ? 'bg-brand-teal border-navy text-white' : 'bg-white border-navy/15 text-navy/30 hover:border-navy/40'}`}>
        {on.has(k) ? '✓' : ''}
      </button>
    )} />
  )
}

// The dashboard card: open until they've saved some times, then one line
// with "Edit".
export function FreeTimesCard({ initial = [] }) {
  const { t } = useLanguage()
  const [saved, setSaved] = useState(initial)
  const [value, setValue] = useState(initial)
  const [open, setOpen] = useState(initial.length === 0)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const save = async () => {
    setBusy(true)
    const res = await fetch('/api/users/me/free-times', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: JSON.stringify({ free_times: value }),
    }).catch(() => null)
    setBusy(false)
    if (!res?.ok) return
    setSaved(value); setOpen(false); setNote(t('freeTimes.saved'))
  }
  if (!open) return (
    <div className="bg-white rounded-2xl border-2 border-navy px-4 py-3 mb-6 flex items-center justify-between gap-3 text-sm">
      <span className="text-navy">🗓 {note || t('freeTimes.yours', { n: saved.length })}</span>
      <button type="button" onClick={() => { setOpen(true); setNote('') }} className="font-bold text-navy underline">{t('freeTimes.edit')}</button>
    </div>
  )
  return (
    <section className="bg-white rounded-2xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] p-5 mb-6">
      <p className="font-display font-extrabold text-xl text-navy">🗓 {t('freeTimes.title')}</p>
      <p className="text-navy/65 text-sm mt-1 mb-4">{t('freeTimes.note')}</p>
      <FreeTimesPicker value={value} onChange={setValue} />
      <div className="flex items-center gap-3 mt-4">
        <button type="button" onClick={save} disabled={busy || value.length === 0}
          className="bg-brand-red text-white border-2 border-navy rounded-full px-5 py-2 font-bold disabled:opacity-40">{t('freeTimes.save')}</button>
        <span className="text-navy/55 text-xs">{t('freeTimes.picked', { n: value.length })}</span>
      </div>
    </section>
  )
}

// The create-class panel. counts: { "1-evening": 8, ... } in the teacher's
// time zone. onPick(key) fills the date.
export function BestTimes({ langName, counts = {}, total = 0, learners = 0, onPick }) {
  const { t } = useLanguage()
  const max = Math.max(1, ...Object.values(counts))
  const days = dayNames()
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 2)
  const label = k => { const [d, p] = k.split('-'); return `${days[d]} ${t(`freeTimes.${p}`)}` }
  return (
    <div className="bg-cream border-2 border-navy rounded-xl p-4">
      <p className="font-bold text-navy">📊 {t('freeTimes.bestTitle', { lang: langName })}</p>
      <p className="text-navy/65 text-xs mt-0.5 mb-3">{total ? t('freeTimes.bestNote', { learners, lang: langName, total }) : t('freeTimes.none')}</p>
      {top.length > 0 && (
        <p className="text-sm text-navy mb-3">{t('freeTimes.best')} {top.map(([k, n], i) => <span key={k}>{i ? ' · ' : ''}<b>{label(k)}</b> ({n})</span>)}</p>
      )}
      {total > 0 && <Grid t={t} cell={(k, name) => {
        const n = counts[k] || 0
        return (
          <button type="button" onClick={() => n && onPick?.(k)} disabled={!n} aria-label={`${name}: ${n}`}
            className="w-full h-9 rounded-lg border-2 border-navy/15 font-extrabold text-navy disabled:cursor-default"
            style={{ background: n ? `rgba(32, 178, 170, ${0.15 + 0.85 * n / max})` : '#fff', color: n / max > 0.55 ? '#fff' : undefined }}>
            {n || ''}
          </button>
        )
      }} />}
    </div>
  )
}

// The next date for a key, at the part's usual start hour, local time.
export function nextDateFor(key, now = new Date()) {
  const [d, p] = key.split('-'); const want = Number(d)
  const day = new Date(now); day.setHours(PART_START[p], 0, 0, 0)
  const today = (now.getDay() + 6) % 7
  let add = (want - today + 7) % 7
  if (add === 0 && day <= now) add = 7
  day.setDate(day.getDate() + add)
  return day
}
