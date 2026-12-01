'use client'
import { useState, useEffect } from 'react'
import Navbar from '../../components/Navbar'
import { useLanguage } from '../../lib/i18n/LanguageContext'
import { userCode } from '../../lib/userCode'
import { languageOptions, levelLabel, teachList } from '../../lib/languages'
import TandemByLanguage from '../../components/TandemByLanguage'

const API = ''

// The search is a lookup, not a directory: an empty box shows nothing
// rather than everyone, for reaching a person you already have in mind.
// Browsing is only for members who chose to be found: the tandem section
// below lists those who switched on "Find me a partner" (owner, 2026-11-27).
//
// Layout (owner, 2026-12-01): search on top, always visible; under it two
// tabs, Tandem (the default, the page's main purpose) and Saved, which
// replaced the separate /saved-teachers page. ?tab=saved opens Saved, which
// is where that old address now redirects.
export default function People() {
  const { t } = useLanguage()
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [savedList, setSavedList] = useState([])
  const [savingId, setSavingId] = useState(null)
  const [me, setMe] = useState(null)
  const [tab, setTab] = useState('tandem')
  const saved = new Set(savedList.map(x => x.id))

  // One request for the whole list: the Saved tab shows it, and the hearts
  // on search results read it, instead of a request per result.
  const loadSaved = () => {
    const token = localStorage.getItem('token')
    if (!token) return
    fetch(`${API}/api/saved-teachers`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : []))
      .then(list => setSavedList(Array.isArray(list) ? list : []))
      .catch(() => {})
  }

  useEffect(() => {
    setMe(JSON.parse(localStorage.getItem('user') || 'null')?.id ?? null)
    if (new URLSearchParams(window.location.search).get('tab') === 'saved') setTab('saved')
    loadSaved()
  }, [])

  // Kept in the address so a reload or a shared link stays on the same tab.
  const pickTab = next => {
    setTab(next)
    window.history.replaceState(null, '', next === 'saved' ? '/people?tab=saved' : '/people')
  }

  const toggleSaved = async id => {
    const token = localStorage.getItem('token')
    if (!token) { window.location.href = '/auth/login'; return }
    setSavingId(id)
    const wasSaved = saved.has(id)
    const res = wasSaved
      ? await fetch(`${API}/api/saved-teachers/${id}`, {
          method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
        })
      : await fetch(`${API}/api/saved-teachers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ teacher_id: id })
        })
    // Only move the heart if the server agreed. Flipping it optimistically
    // would show someone a saved teacher who is not on their list. A save
    // reloads the list because the Saved tab needs the teacher's details,
    // which the save response does not carry.
    if (res.ok) {
      if (wasSaved) setSavedList(prev => prev.filter(x => x.id !== id))
      else loadSaved()
    }
    setSavingId(null)
  }

  const search = async e => {
    e?.preventDefault()
    const token = localStorage.getItem('token')
    if (!token) { window.location.href = '/auth/login'; return }
    if (q.trim().length < 2) { setError(t('people.tooShort')); return }

    setSearching(true); setError('')
    try {
      const res = await fetch(`${API}/api/users/search?q=${encodeURIComponent(q.trim())}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || t('people.failed')); setResults(null) }
      else setResults(data)
    } catch (err) {
      setError(t('people.failed')); setResults(null)
    }
    setSearching(false)
  }

  const heart = id => (
    <button onClick={() => toggleSaved(id)} disabled={savingId === id}
      aria-label={saved.has(id) ? t('teacher.savedLabel') : t('teacher.saveLabel')}
      title={saved.has(id) ? t('teacher.savedLabel') : t('teacher.saveLabel')}
      className="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-xl hover:bg-cream disabled:opacity-40 transition-colors">
      {saved.has(id) ? '❤️' : '🤍'}
    </button>
  )

  const tabClass = on => `flex-1 rounded-full px-3 py-2.5 text-sm md:text-base font-extrabold whitespace-nowrap transition-colors ${on ? 'bg-navy text-white' : 'text-navy hover:bg-cream'}`

  const langName = code => {
    const match = languageOptions(t).find(l => l.code === code)
    return match ? `${match.flag} ${match.name}` : code
  }

  // One row, used by search results and the Saved tab alike. The card is a
  // div with the link inside rather than a link wrapping everything: a
  // button nested in an anchor is invalid HTML, and the heart must not also
  // navigate to the profile.
  const person = u => (
    <div key={u.id} className="flex items-center gap-3 py-2.5 border-b border-navy/10 last:border-b-0">
      <a href={`/teachers/${u.id}`} className="flex items-center gap-3 min-w-0 flex-1 hover:opacity-80 transition-opacity">
        {u.photo_url ? (
          <img src={u.photo_url} alt="" className="w-11 h-11 rounded-full object-cover border-2 border-navy flex-shrink-0"/>
        ) : (
          <div className="w-11 h-11 rounded-full bg-brand-teal flex items-center justify-center text-white font-display font-bold border-2 border-navy flex-shrink-0">
            {u.first_name?.[0]}{u.last_name?.[0]}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-bold text-navy truncate">{u.first_name} {u.last_name}</p>
          <p className="text-navy/65 text-xs">
            {teachList(u).length
              ? teachList(u).map(c => {
                  const lv = u.teach_levels?.[c] || (c === u.teach_language ? u.teach_level : '')
                  return `${langName(c)}${lv ? ` · ${levelLabel(c, lv, t)}` : ''}`
                }).join(', ')
              : u.nationality || ''}
            {/* The code sits here on purpose: finding someone by name is
                how you get the code the report form asks for. */}
            <span className="font-mono"> · {userCode(u.id)}</span>
          </p>
        </div>
      </a>
      {/* Only where saving is possible: the API refuses a user who teaches
          nothing, and refuses you saving yourself. */}
      {u.teach_language && u.id !== me && heart(u.id)}
    </div>
  )

  return (
    <main className="min-h-screen bg-cream">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 md:px-8 py-8 md:py-12">
        <h1 className="font-display font-extrabold text-2xl md:text-3xl text-navy mb-1">{t('nav.people')}</h1>
        <p className="text-navy/65 mb-6">{t('people.intro')}</p>

        <section className="bg-white rounded-3xl border-2 border-navy shadow-[4px_4px_0_var(--color-navy)] p-4 md:p-5">
          <h2 className="font-display font-extrabold text-lg text-navy">🔍 {t('people.title')}</h2>
          <p className="text-navy/65 text-sm mb-3">{t('people.subtitle')}</p>
          <form onSubmit={search} className="flex gap-2">
            <input value={q} onChange={e => setQ(e.target.value)}
              placeholder={t('people.placeholder')} maxLength={60} aria-label={t('people.placeholder')}
              className="flex-1 min-w-0 border-2 border-navy/20 rounded-full px-4 py-2.5 text-sm focus:border-brand-red focus:outline-none transition-colors"/>
            <button type="submit" disabled={searching}
              className="bg-navy text-white px-5 py-2.5 rounded-full text-sm font-bold border-2 border-navy disabled:opacity-50">
              {searching ? t('people.searching') : t('people.search')}
            </button>
          </form>

          {error && <p className="text-brand-red text-sm font-bold mt-3">{error}</p>}

          {results && (
            <div className="mt-3 pt-1 border-t-2 border-navy/10">
              {results.length === 0
                ? <p className="text-navy/65 text-sm pt-3">{t('people.noMatches')}</p>
                : results.map(person)}
            </div>
          )}
        </section>

        <div role="tablist" className="flex gap-1 bg-white border-2 border-navy rounded-full p-1 mt-8 mb-5">
          <button role="tab" aria-selected={tab === 'tandem'} onClick={() => pickTab('tandem')}
            className={`${tabClass(tab === 'tandem')} ${tab === 'tandem' ? '' : 'bg-[#ffe0e3]'}`}>
            🤝 {t('nav.tandem')}
          </button>
          <button role="tab" aria-selected={tab === 'saved'} onClick={() => pickTab('saved')} className={tabClass(tab === 'saved')}>
            ❤️ {t('savedTeachers.tab')} <span className="opacity-65">{savedList.length}</span>
          </button>
        </div>

        {tab === 'tandem' && <TandemByLanguage />}

        {tab === 'saved' && (
          <section role="tabpanel" className="bg-white rounded-3xl border-2 border-navy shadow-[6px_6px_0_var(--color-navy)] p-4 md:p-6">
            <h2 className="font-display font-extrabold text-2xl text-navy">❤️ {t('savedTeachers.title')}</h2>
            <p className="text-navy/65 text-sm mt-1 mb-2">{t('savedTeachers.subtitle')}</p>
            {savedList.length > 0
              ? savedList.map(person)
              : <p className="border-2 border-dashed border-navy/30 rounded-2xl p-4 text-sm text-navy/65 mt-3">{t('savedTeachers.empty')}</p>}
          </section>
        )}
      </div>
    </main>
  )
}
