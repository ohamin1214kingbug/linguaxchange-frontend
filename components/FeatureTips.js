'use client'
import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useLanguage } from '../lib/i18n/LanguageContext'

// "Did you know?" tips for signed-in members (owner, 2026-11-30; version B
// of the samples): a small card in the corner (a sheet on phones), at most
// one a day, never in the first minute of a visit, never on the welcome or
// sign-in pages (the classroom has no Navbar). Features the member hasn't
// used come first; "Got it" retires a tip for good, "Don't show tips"
// turns them off. Kept per device in localStorage: no database needed.
// ponytail: per device, so a second device shows the same tips again;
// move to the users table if members complain.
const TIPS = [
  { key: 'interests', href: '/profile', show: p => !(p.interests || []).length },
  { key: 'stamps', event: 'open-streak' },
  { key: 'freeHours', href: '/classes?tab=requests' },
  { key: 'tandem', href: '/people#tandem-partners' },
  { key: 'lateStart', href: '/dashboard', show: p => Boolean(p.teach_language) },
  { key: 'writing', href: '/classes?tab=assignments' },
  { key: 'guides', href: '/resources' },
  { key: 'invite', href: '/dashboard' },
]
const OFF = 'gl-tips-off', SEEN = 'gl-tips-seen', LAST = 'gl-tips-last', VISIT = 'gl-visit-start'
const FIRST_MINUTE = 60 * 1000
const read = (store, key) => { try { return store.getItem(key) } catch { return null } }
const write = (store, key, v) => { try { store.setItem(key, v) } catch {} }
const today = () => new Date().toISOString().slice(0, 10)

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
    if (!profile || /^\/(welcome|auth)/.test(pathname || '')) return
    if (read(localStorage, OFF) === '1' || read(localStorage, LAST) === today()) return
    if (!read(sessionStorage, VISIT)) write(sessionStorage, VISIT, String(Date.now()))
    const seen = JSON.parse(read(localStorage, SEEN) || '[]')
    const next = TIPS.find(x => !seen.includes(x.key) && (!x.show || x.show(profile)))
    if (!next) return
    const wait = Math.max(0, FIRST_MINUTE - (Date.now() - Number(read(sessionStorage, VISIT))))
    const timer = setTimeout(async () => {
      write(localStorage, LAST, today())
      const roll = await fetch('/api/users/me/tip-roll', { method: 'POST', headers: auth() }).then(r => r.json()).catch(() => null)
      if (roll?.lucky) setLucky(true)
      setTip(next)
    }, wait)
    return () => clearTimeout(timer)
  }, [profile, pathname])

  if (!tip) return null
  const retire = () => {
    const seen = JSON.parse(read(localStorage, SEEN) || '[]')
    write(localStorage, SEEN, JSON.stringify([...new Set([...seen, tip.key])]))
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
