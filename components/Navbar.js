'use client'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { useLanguage } from '../lib/i18n/LanguageContext'
import LanguageSwitcher from './LanguageSwitcher'
import StreakCalendar from './StreakCalendar'
import FeatureTips from './FeatureTips'
import { logout } from '../lib/auth'
import { detectTimezone, sameTimezone } from '../lib/timezone'
import GiftReveal from './GiftReveal'

const API = ''
const NOTIFICATIONS_POLL_MS = 30 * 1000
// Mirrors LOW_CREDIT_THRESHOLD in the backend's utils/lowCreditNudge.js — the
// balance at which it already emails "you're running low".
const LOW_BANANAS = 1
// Holds "<device zone>|<saved zone>" once the member has answered the
// time zone banner for that pair, so it doesn't ask again on every page.
const TZ_PROMPT_KEY = 'tzPromptDismissed'

function timeAgo(iso, t) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return t('nav.justNow')
  if (minutes < 60) return t('nav.minutesAgo', { n: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('nav.hoursAgo', { n: hours })
  return t('nav.daysAgo', { n: Math.floor(hours / 24) })
}

// A live class is the one place a notification should skip the dashboard
// and drop the user straight into the call.
function notificationHref(n) {
  if (n.type === 'class_started' && n.class_session_id) return `/classroom/${n.class_session_id}`
  // Someone answered a request you posted or backed — the class is on the
  // browse page waiting to be joined, not on your dashboard yet.
  if (n.type === 'request_fulfilled') return '/classes'
  if (n.type === 'report_update') return '/reports'
  if (n.type === 'invite_joined') return '/dashboard'
  if (n.type === 'tandem_group') return '/tandem?tab=groups'
  if (n.type?.startsWith('tandem_')) return '/tandem'
  if (n.type === 'chat_message' && n.class_session_id) return `/chat/${n.class_session_id}`
  if ((n.type === 'request_offer' || n.type === 'request_chat') && n.request_id) return `/chat/request/${n.request_id}`
  return '/dashboard'
}

// Tailwind's scanner needs literal class strings, not interpolated ones —
// hence the two full variants rather than a templated `w-${size}`.
function Avatar({ user, size = 'sm' }) {
  const sizeClass = size === 'md' ? 'w-9 h-9 flex-shrink-0' : 'w-8 h-8 flex-shrink-0'
  return user.photo_url ? (
    <img src={user.photo_url} alt={user.first_name}
      className={`${sizeClass} rounded-full object-cover border-2 border-navy`} />
  ) : (
    <div className={`${sizeClass} bg-brand-red rounded-full flex items-center justify-center text-white font-display font-bold text-sm border-2 border-navy`}>
      {user.first_name?.[0]?.toUpperCase()}
    </div>
  )
}

export default function Navbar() {
  const { t } = useLanguage()
  const [user, setUser] = useState(null)
  const [credits, setCredits] = useState(null)
  const [streak, setStreak] = useState(null)
  const [profile, setProfile] = useState(null)
  const [needsPhone, setNeedsPhone] = useState(false)
  const [profileIncomplete, setProfileIncomplete] = useState(false)
  const [tzMismatch, setTzMismatch] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [showCreditsTip, setShowCreditsTip] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('user')
    const token = localStorage.getItem('token')
    if (!stored || !token) return
    const parsedUser = JSON.parse(stored)
    setUser(parsedUser)

    const headers = { Authorization: `Bearer ${token}` }

    // A 401 means the token is genuinely dead — expired, revoked by a logout
    // or password reset, or invalidated by a JWT_SECRET rotation. A network
    // blip throws instead, so it never lands here.
    //
    // This is why the balance "disappeared": every authed call was 401ing, and
    // `d?.balance ?? null` turned that into null, which hides the badge. The
    // page still looked signed in because the streak comes from
    // GET /api/users/:id, which is public and kept working. Sign the dead
    // session out instead of rendering a half-broken navbar.
    const authed = (path) =>
      fetch(`${API}${path}`, { headers }).then(r => {
        if (r.status === 401) { logout(); return null }
        return r.json()
      })

    const fetchCredits = () => {
      authed('/api/credits').then(d => d && setCredits(d.balance ?? 0))
    }
    fetchCredits()
    fetch(`${API}/api/users/${parsedUser.id}`, { headers }).then(r => r.json()).then(d => {
      setStreak(d?.current_streak ?? 0)
      if (d?.id) setProfile(d)
      // Login only stores id/email/first_name, so the photo never reached
      // the avatar. Take it from the profile and keep the stored copy fresh.
      if (d?.photo_url !== undefined) {
        setUser(u => ({ ...u, photo_url: d.photo_url }))
        try { localStorage.setItem('user', JSON.stringify({ ...parsedUser, photo_url: d.photo_url })) } catch (e) {}
      }
      // The zone is only re-detected at login and a session lasts 7 days, so
      // a member who travels keeps seeing the old zone's times. A manually
      // picked zone is never overwritten at login at all. Ask instead of
      // guessing, and stop asking once they've answered for this pair.
      const device = detectTimezone()
      if (d?.timezone && device && !sameTimezone(d.timezone, device)) {
        let dismissed = null
        try { dismissed = localStorage.getItem(TZ_PROMPT_KEY) } catch (e) {}
        if (dismissed !== `${device}|${d.timezone}`) {
          setTzMismatch({ device, saved: d.timezone, source: d.timezone_source })
        }
      }
    })

    // A Google sign-up is sent to /auth/verify-phone once, on its very first
    // login (app/auth/callback/page.js gates on isNewUser). Skip it and there
    // is no route back: nothing else in the app links there, so the account
    // sits without its signup grant and without any way to claim it.
    authed('/api/auth/me').then(d => {
      if (!d) return
      setNeedsPhone(d.phone_verified === false)
      // True when either a native language or a bio is missing. A Google
      // sign-up never sees the registration form — its row is created with an
      // email, a name and a google_id — so it arrives with neither, and
      // nothing in the app asked for them afterwards. Four of the first five
      // accounts were in that state, which is the same as the site having no
      // supply, since every teaching path keys on the language.
      //
      // The server derives the flag so this call does not carry a paragraph of
      // bio prose on every page load to answer a yes/no question.
      setProfileIncomplete(d.profile_incomplete === true)
    })

    const fetchNotifications = () => {
      authed('/api/notifications').then(d => setNotifications(Array.isArray(d) ? d : []))
    }
    fetchNotifications()
    const interval = setInterval(fetchNotifications, NOTIFICATIONS_POLL_MS)

    // Other pages fire this after an action that changes the balance (join,
    // cancel) so the badge doesn't sit stale until the next navigation.
    window.addEventListener('credits-changed', fetchCredits)
    return () => {
      clearInterval(interval)
      window.removeEventListener('credits-changed', fetchCredits)
    }
  }, [])

  // "Keep" pins the saved zone as a manual choice: left on auto, the next
  // login would quietly switch it to the device zone anyway.
  const answerTimezone = async (useDevice) => {
    const { device, saved, source } = tzMismatch
    setTzMismatch(null)
    const remember = () => { try { localStorage.setItem(TZ_PROMPT_KEY, `${device}|${saved}`) } catch (e) {} }
    if (!useDevice && source === 'manual') return remember()
    const body = useDevice
      ? { timezone: device, timezone_source: 'auto' }
      : { timezone: saved, timezone_source: 'manual' }
    try {
      const res = await fetch(`${API}/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(body)
      })
      if (!res.ok) return
      remember()
      const stored = JSON.parse(localStorage.getItem('user') || '{}')
      localStorage.setItem('user', JSON.stringify({ ...stored, ...body }))
      // Pages read the zone once on mount; reload so every time on screen
      // switches over, not just the ones rendered after this.
      if (useDevice) window.location.reload()
    } catch (e) {
      // Leave it unanswered; the banner comes back on the next page.
    }
  }

  const markRead = (id) => {
    setNotifications(ns => ns.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    fetch(`${API}/api/notifications/${id}/read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    }).catch(() => {})
  }

  const unreadCount = notifications.filter(n => !n.read_at).length
  // Oldest unopened banana gift first; the next one opens after this is collected.
  const gift = [...notifications].reverse().find(n => n.type === 'credit_added' && !n.read_at)
  const collectGift = () => {
    markRead(gift.id)
    window.dispatchEvent(new Event('credits-changed'))
  }
  // "1 bananas" reads wrong, and the count shows in both the tooltip and the
  // dropdown heading — so pick the wording once.
  const bananaLabel = credits === 1
    ? t('common.bananasCountOne')
    : t('common.bananasCount', { n: credits })

  // The banana is the one invented concept on this site, and the homepage
  // mentions "1 free banana" without ever defining it. This panel is the
  // definition, and it opens the credits menu.
  //
  // Deliberately not persisted. An earlier version remembered the dismissal
  // in localStorage and showed the panel once ever; the site owner asked for
  // it on every visit instead, on the grounds that almost nobody here has
  // seen it yet and the explanation is the point. Plain component state
  // resets on each page load, so the panel returns after every reload and
  // stays dismissed while the visitor is on the page.
  //
  // The cost is a click for returning users on every load. Revisit if the
  // site ever has enough repeat visitors for that to be the common case.
  const [bananaExplained, setBananaExplained] = useState(false)
  const dismissBananaExplainer = () => setBananaExplained(true)

  return (
    <>
    {/* Shown only when the phone banner is not: verifying a phone is what
        unlocks the signup grant, so it takes priority when both apply.
        Persistent rather than a modal — a dialog on first login is the version
        people close, and this needs to still be there tomorrow. */}
    {!needsPhone && profileIncomplete && (
      <div className="bg-brand-teal/15 border-b-2 border-brand-teal px-4 md:px-8 py-2.5 flex items-center justify-center gap-3 flex-wrap text-center">
        <span className="text-navy text-sm font-medium">🗣️ {t('nav.completeProfileBanner')}</span>
        <a href="/profile"
          className="bg-navy text-white px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap hover:bg-navy/90 transition-colors">
          {t('nav.completeProfileCta')}
        </a>
      </div>
    )}
    {needsPhone && (
      <div className="bg-brand-yellow/20 border-b-2 border-brand-yellow px-4 md:px-8 py-2.5 flex items-center justify-center gap-3 flex-wrap text-center">
        <span className="text-navy text-sm font-medium">📱 {t('nav.verifyPhoneBanner')}</span>
        <a href="/auth/verify-phone"
          className="bg-navy text-white px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap hover:bg-navy/90 transition-colors">
          {t('nav.verifyPhoneCta')}
        </a>
      </div>
    )}
    <GiftReveal gift={gift} onCollect={collectGift} t={t} />
    {tzMismatch && (
      <div className="bg-brand-teal/15 border-b-2 border-brand-teal px-4 md:px-8 py-2.5 flex items-center justify-center gap-3 flex-wrap text-center">
        <span className="text-navy text-sm font-medium">🕒 {t('nav.timezoneMismatchBanner', tzMismatch)}</span>
        <button type="button" onClick={() => answerTimezone(true)}
          className="bg-navy text-white px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap hover:bg-navy/90 transition-colors">
          {t('nav.timezoneSwitch', tzMismatch)}
        </button>
        <button type="button" onClick={() => answerTimezone(false)}
          className="border-2 border-navy text-navy px-4 py-1 rounded-full text-xs font-bold whitespace-nowrap hover:bg-navy/5 transition-colors">
          {t('nav.timezoneKeep', tzMismatch)}
        </button>
      </div>
    )}
    <nav className="flex items-center justify-between px-4 md:px-8 py-4 border-b border-navy/10 bg-white">
      <a href="/" className="font-display font-bold text-lg text-navy">Gongbu<span className="text-brand-red">Leng</span></a>
      {/* A signed-in phone carries the language switch, bananas, bell and
          avatar; Guides on top of that pushed the bar past 375px and cut the
          avatar off. Below sm it moves into the profile menu, with Explore
          and People, which had no way in on a phone at all. */}
      <div className="flex gap-2 sm:gap-3 md:gap-4 items-center">
        <a href="/classes" className="hidden sm:block text-navy/70 font-medium hover:text-navy">{t('common.exploreShort')}</a>
        <a href="/resources" className={`${user ? 'hidden sm:block' : ''} text-navy/70 font-medium hover:text-navy`}>{t('nav.resources')}</a>
        <a href="/people" className="hidden sm:block text-navy/70 font-medium hover:text-navy">{t('nav.people')}</a>
        {user && <Link href="/tandem" className="hidden md:block text-navy/70 font-medium hover:text-navy">{t('nav.tandem')}</Link>}
        <LanguageSwitcher />

        {!user && (
          <a href="/auth/login" className="text-navy/70 font-medium hover:text-navy">{t('common.signIn')}</a>
        )}

        {user && (
          <>
            {/* Shown at 0 too ("Start a streak"), so everyone can reach the
                stamp card (owner, 2026-11-30). */}
            {streak !== null && <StreakCalendar userId={user.id} streakCount={streak} />}
            {credits !== null && (
              <div className="relative">
                {/* Low state mirrors LOW_CREDIT_THRESHOLD in the backend's
                    utils/lowCreditNudge.js rather than inventing a number, so
                    the badge turns amber at exactly the balance that already
                    triggers the low-balance email. */}
                <button onClick={() => setShowCreditsTip(o => !o)}
                  title={bananaLabel}
                  className={`px-3 py-1 rounded-full text-sm font-bold border-2 whitespace-nowrap transition-colors ${
                    credits <= LOW_BANANAS
                      ? 'bg-brand-red/10 text-brand-red border-brand-red/40 hover:bg-brand-red/20'
                      : 'bg-brand-yellow/15 text-navy border-brand-yellow hover:bg-brand-yellow/25'}`}>
                  🍌 {credits}
                </button>
                {showCreditsTip && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowCreditsTip(false)} />
                    <div className="absolute right-0 mt-2 bg-white border-2 border-navy rounded-xl z-20 w-64 shadow-lg overflow-hidden">
                      {!bananaExplained ? (
                        /* First open only. The links are deliberately not
                           rendered yet: someone who has never been told what a
                           banana is cannot make sense of "spend one to join",
                           and a panel they can scroll past is a panel they
                           will scroll past. */
                        <div className="bg-brand-yellow/25 px-4 py-4 text-center">
                          {/* The source PNG has no alpha, so the teal ground
                              is baked in — cropped to a circle it reads as a
                              deliberate badge rather than a pasted rectangle. */}
                          <img src="/banana-monkey.png" alt=""
                            className="w-16 h-16 rounded-full mx-auto mb-2 border-2 border-navy object-cover" />
                          <p className="font-display font-extrabold text-navy text-sm">
                            {t('common.bananaWhatTitle')}
                          </p>
                          <p className="text-navy text-xs mt-1.5 leading-relaxed">
                            {t('common.bananaWhatRule')}
                          </p>
                          <p className="text-navy/65 text-xs mt-1">
                            {t('common.bananaWhatNoMoney')}
                          </p>
                          <button onClick={dismissBananaExplainer}
                            className="mt-3 w-full bg-navy text-white rounded-full py-2 text-sm font-bold hover:bg-navy/90 transition-colors">
                            {t('common.bananaWhatGotIt')}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="px-4 py-3 border-b border-navy/10">
                            <p className="font-display font-extrabold text-navy">
                              {bananaLabel}
                            </p>
                            <p className="text-navy/65 text-xs mt-0.5">
                              {credits <= LOW_BANANAS ? t('common.bananasLow') : t('common.creditsTip')}
                            </p>
                          </div>
                          {/* Teaching is the only way to earn, so it leads when
                              you're low — browsing costs a banana you don't have. */}
                          <a href="/classes/create" className="block px-4 py-2.5 text-sm font-bold text-navy hover:bg-cream transition-colors">{t('classes.createClass')} →</a>
                          <a href="/classes" className="block px-4 py-2.5 text-sm font-bold text-navy hover:bg-cream transition-colors">{t('classes.browseClasses')} →</a>
                          <a href="/dashboard" className="block px-4 py-2.5 text-sm font-medium text-navy/70 hover:bg-cream transition-colors border-t border-navy/10">{t('dashboard.creditHistory')} →</a>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="relative">
              <button onClick={() => setShowNotifications(o => !o)} aria-label={t('nav.notifications')}
                className="relative w-9 h-9 flex items-center justify-center rounded-full hover:bg-cream transition-colors text-lg">
                🔔
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 bg-brand-red text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowNotifications(false)} />
                  <div className="absolute right-0 mt-2 bg-white border-2 border-navy rounded-xl z-20 w-72 shadow-lg overflow-hidden max-h-96 overflow-y-auto">
                    <p className="px-4 py-3 text-sm font-bold text-navy border-b border-navy/10">{t('nav.notifications')}</p>
                    {notifications.length === 0 && (
                      <p className="px-4 py-6 text-sm text-navy/65 text-center">{t('nav.noNotifications')}</p>
                    )}
                    {notifications.map(n => (
                      <a key={n.id} href={notificationHref(n)} onClick={() => markRead(n.id)}
                        className={`block px-4 py-3 text-sm border-b border-navy/5 hover:bg-cream transition-colors last:border-0 ${!n.read_at ? 'bg-brand-red/5' : ''}`}>
                        <p className={!n.read_at ? 'text-navy font-medium' : 'text-navy/65'}>{n.message}</p>
                        <p className="text-navy/65 text-xs mt-0.5">{timeAgo(n.created_at, t)}</p>
                      </a>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button onClick={() => setShowProfileMenu(o => !o)} aria-label={t('common.profile')}>
                <Avatar user={user} />
              </button>
              {showProfileMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowProfileMenu(false)} />
                  <div className="absolute right-0 mt-2 bg-white border-2 border-navy rounded-xl z-20 w-56 shadow-lg overflow-hidden">
                    <div className="px-4 py-3 border-b border-navy/10 flex items-center gap-3">
                      <Avatar user={user} size="md" />
                      <p className="font-bold text-navy text-sm">{user.first_name} {user.last_name}</p>
                    </div>
                    <a href="/" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.home')}</a>
                    <a href="/classes" className="sm:hidden block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('common.exploreShort')}</a>
                    <a href="/resources" className="sm:hidden block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.resources')}</a>
                    <a href="/people" className="sm:hidden block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.people')}</a>
                    <Link href="/tandem" className="md:hidden block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.tandem')}</Link>
                    <a href="/profile" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('common.profile')}</a>
                    <a href="/dashboard" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('common.dashboard')}</a>
                    <a href="/history" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.myClasses')}</a>
                    <a href="/saved-teachers" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.savedTeachers')}</a>
                    <a href="/reports" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('myReports.title')}</a>
                    <a href="/settings" className="block px-4 py-2.5 text-sm font-medium text-navy hover:bg-cream transition-colors">{t('nav.settings')}</a>
                    <button onClick={() => window.confirm(t('common.logoutConfirm')) && logout()}
                      className="block w-full text-left px-4 py-2.5 text-sm font-medium text-brand-red hover:bg-cream transition-colors border-t border-navy/10">
                      {t('common.logout')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </nav>
    {user && profile && <FeatureTips profile={profile} />}
    </>
  )
}
