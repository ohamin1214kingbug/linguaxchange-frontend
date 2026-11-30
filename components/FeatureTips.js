'use client'
import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useLanguage } from '../lib/i18n/LanguageContext'

// "Did you know?" tips for signed-in members (owner, 2026-11-30; version B
// of the samples): a small card in the corner, a sheet on phones, never on
// the welcome or sign-in pages (the classroom has no Navbar).
// Random, and up to 5 a day (owner, 2026-11-30): each one appears at a
// random moment 1 to 5 minutes into a visit, at least 30 minutes after the
// last, and the tip itself is a random pick, weighted towards features the
// member hasn't used. "Got it" hides that tip for 14 days, "Don't show
// tips" turns them off. Kept per device in localStorage: no database.
// ponytail: per device, so a second device shows its own tips; move to
// the users table if members complain.
const TIPS = [
  { key: 'interests', href: '/profile', show: p => !(p.interests || []).length, weight: 3 },
  { key: 'stamps', event: 'open-streak' },
  { key: 'freeHours', href: '/classes?tab=requests' },
  { key: 'tandem', href: '/people#tandem-partners' },
  { key: 'lateStart', href: '/dashboard', show: p => Boolean(p.teach_language) },
  { key: 'writing', href: '/classes?tab=assignments' },
  { key: 'guides', href: '/resources' },
  { key: 'invite', href: '/dashboard' },
  { key: 'chat', href: '/dashboard' },
  { key: 'groups', href: '/tandem?tab=groups' },
  { key: 'alerts', href: '/classes' },
  { key: 'feedback', href: '/history' },
  { key: 'saved', href: '/people?tab=saved' },
  { key: 'university', href: '/settings?tab=university', show: p => !p.university_verified_at },
  { key: 'decks', href: '/resources?tab=teachers', show: p => Boolean(p.teach_language) },
  { key: 'timezone', href: '/settings' },
]
const OFF = 'gl-tips-off', SEEN = 'gl-tips-seen', LOG = 'gl-tips-log', VISIT = 'gl-visit-start'
const MAX_PER_DAY = 5
const MIN_GAP = 30 * 60 * 1000
const RETIRE_FOR = 14 * 24 * 60 * 60 * 1000
const DELAY_MIN = 60 * 1000, DELAY_MAX = 5 * 60 * 1000
const FIRST_OF_DAY_DELAY = 2000
const read = (store, key) => { try { return store.getItem(key) } catch { return null } }
const write = (store, key, v) => { try { store.setItem(key, v) } catch {} }
const json = (store, key, fallback) => { try { return JSON.parse(read(store, key)) ?? fallback } catch { return fallback } }
// The member's own calendar day (en-CA formats it YYYY-MM-DD): "first visit
// of the day" starts at their midnight, not at UTC's.
const today = () => new Date().toLocaleDateString('en-CA')
// { tipKey: retired until (ms) }; the first version stored a plain list.
const retired = () => {
  const seen = json(localStorage, SEEN, {})
  return Array.isArray(seen) ? Object.fromEntries(seen.map(k => [k, Date.now() + RETIRE_FOR])) : seen
}
const pick = list => {
  let r = Math.random() * list.reduce((n, x) => n + (x.weight || 1), 0)
  return list.find(x => (r -= x.weight || 1) < 0) || list[0]
}

export default function FeatureTips({ profile }) {
  const { t } = useLanguage()
  const pathname = usePathname()
  const router = useRouter()
  const [tip, setTip] = useState(null)
  // Lucky tip (owner, 2026-11-30): the server rolls once a day whether this
  // tip carries a free banana (backend utils/luckyTip.js); null, true, 'claimed'.
  const [lucky, setLucky] = useState(null)
  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState('')
  const auth = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` })

  useEffect(() => {
    if (tip || !profile || /^\/(welcome|auth)/.test(pathname || '')) return
    if (read(localStorage, OFF) === '1') return
    const log = json(localStorage, LOG, {})
    const count = log.day === today() ? log.count || 0 : 0
    if (count >= MAX_PER_DAY) return
    if (!read(sessionStorage, VISIT)) write(sessionStorage, VISIT, String(Date.now()))
    const off = retired()
    const fits = TIPS.filter(x => !x.show || x.show(profile))
    const fresh = fits.filter(x => !(off[x.key] > Date.now()))
    // The first tip of the day always shows (owner, 2026-11-30), a moment
    // after the page loads; if every tip was retired with "Got it", any tip
    // will do. The rest of the day stays random: 1-5 minutes into the
    // visit, never within 30 minutes of the last tip.
    const first = count === 0
    const options = fresh.length ? fresh : first ? fits : []
    if (!options.length) return
    const target = first
      ? Date.now() + FIRST_OF_DAY_DELAY
      : Math.max(Number(read(sessionStorage, VISIT)) + DELAY_MIN + Math.random() * (DELAY_MAX - DELAY_MIN), (log.lastAt || 0) + MIN_GAP)
    const timer = setTimeout(async () => {
      const latest = json(localStorage, LOG, {})
      const n = latest.day === today() ? latest.count || 0 : 0
      // Another tab may have shown one meanwhile. The first of the day skips
      // the gap: last night's tip at 23:50 mustn't block today's at 00:05.
      if (n >= MAX_PER_DAY || (n > 0 && Date.now() - (latest.lastAt || 0) < MIN_GAP)) return
      write(localStorage, LOG, JSON.stringify({ day: today(), count: n + 1, lastAt: Date.now() }))
      // The lucky roll is the server's and once a day, so more tips don't
      // mean more bananas (backend utils/luckyTip.js).
      const roll = await fetch('/api/users/me/tip-roll', { method: 'POST', headers: auth() }).then(r => r.json()).catch(() => null)
      if (roll?.lucky) setLucky(true)
      setTip(pick(options))
    }, Math.max(0, target - Date.now()))
    return () => clearTimeout(timer)
  }, [profile, pathname, tip])

  if (!tip) return null
  const retire = () => {
    write(localStorage, SEEN, JSON.stringify({ ...retired(), [tip.key]: Date.now() + RETIRE_FOR }))
    setTip(null)
  }
  const showMe = () => {
    retire()
    if (tip.event) window.dispatchEvent(new Event(tip.event))
    else router.push(tip.href)
  }
  const stop = () => { write(localStorage, OFF, '1'); setTip(null) }
  const claim = async () => {
    setClaiming(true); setClaimError('')
    const res = await fetch('/api/users/me/lucky-claim', { method: 'POST', headers: auth() }).catch(() => null)
    const d = res ? await res.json().catch(() => ({})) : {}
    if (res?.ok) { setLucky('claimed'); window.dispatchEvent(new Event('credits-changed')) }
    else setClaimError(d.error || 'tips.claimFailed')
    setClaiming(false)
  }

  if (lucky) return (
    <aside role="dialog" aria-label={t('tips.luckyLabel')}
      className={`fixed z-40 bottom-0 inset-x-0 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-80 border-t-2 sm:border-2 border-navy rounded-t-2xl sm:rounded-2xl sm:shadow-[4px_4px_0_var(--color-navy)] p-4 text-navy ${lucky === 'claimed' ? 'bg-white' : 'bg-[#ffd23f]'}`}>
      <button type="button" onClick={() => { setTip(null); setLucky(null) }} aria-label={t('tips.close')} className="absolute top-2 right-3 text-lg text-navy/50 hover:text-navy">✕</button>
      {lucky === 'claimed' ? (<>
        <p className="font-display font-extrabold text-lg leading-tight">{t('tips.claimed')}</p>
        <p className="text-navy/70 text-sm mt-1">{t('tips.claimedBody')}</p>
        <button type="button" onClick={() => { setTip(null); setLucky(null); router.push('/classes') }} className="mt-3 bg-white border-2 border-navy rounded-full px-4 py-1.5 text-sm font-bold">🔎 {t('tips.findClass')}</button>
      </>) : (<>
        <p className="text-[11px] font-bold uppercase tracking-wide text-navy/70">🍀 {t('tips.luckyLabel')}</p>
        <p className="font-display font-extrabold text-lg leading-tight mt-1 pr-6">{t('tips.luckyTitle')}</p>
        <p className="text-sm mt-1">{t('tips.luckyBody')}</p>
        {claimError && <p className="text-brand-red text-sm font-bold mt-2">{t(claimError)}</p>}
        <button type="button" onClick={claim} disabled={claiming} className="mt-3 bg-brand-red text-white border-2 border-navy rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50">🎁 {t('tips.claim')}</button>
        <p className="text-[11px] text-navy/70 mt-2">{t('tips.luckyNote')}</p>
      </>)}
    </aside>
  )

  return (
    <aside role="dialog" aria-label={t('tips.didYouKnow')}
      className="fixed z-40 bottom-0 inset-x-0 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-80 bg-white border-t-2 sm:border-2 border-navy rounded-t-2xl sm:rounded-2xl sm:shadow-[4px_4px_0_var(--color-navy)] p-4 text-navy">
      <button type="button" onClick={() => setTip(null)} aria-label={t('tips.close')} className="absolute top-2 right-3 text-lg text-navy/50 hover:text-navy">✕</button>
      <p className="text-[11px] font-bold uppercase tracking-wide text-navy/55">💡 {t('tips.didYouKnow')}</p>
      <p className="font-display font-extrabold text-lg leading-tight mt-1 pr-6">{t(`tips.${tip.key}Title`)}</p>
      <p className="text-navy/70 text-sm mt-1">{t(`tips.${tip.key}Body`)}</p>
      <div className="flex gap-2 mt-3">
        <button type="button" onClick={showMe} className="bg-brand-red text-white border-2 border-navy rounded-full px-4 py-1.5 text-sm font-bold">{t('tips.showMe')}</button>
        <button type="button" onClick={retire} className="bg-white border-2 border-navy rounded-full px-4 py-1.5 text-sm font-bold">{t('tips.gotIt')}</button>
      </div>
      <button type="button" onClick={stop} className="block mt-2.5 text-xs text-navy/55 underline">{t('tips.stop')}</button>
    </aside>
  )
}
