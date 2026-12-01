'use client'
import { useState, useEffect, use } from 'react'
import { useLanguage } from '../../../lib/i18n/LanguageContext'
import Navbar from '../../../components/Navbar'
import AnnotationEditor from '../../../components/AnnotationEditor'
import FeedbackView from '../../../components/FeedbackView'
import { teachList } from '../../../lib/languages'

const API = ''

export default function AssignmentPage({ params }) {
  const { id } = use(params)
  const { t } = useLanguage()
  const [request, setRequest] = useState(null)
  const [user, setUser] = useState(null)
  // undefined = not resolved yet (defaults to "can't review"); the login
  // response never includes teach_language, so the cached `user` object
  // almost never has it — this always ends up fetching, and that fetch is
  // the only source of truth, not a guess.
  const [teachLanguage, setTeachLanguage] = useState(undefined)
  // Holds either a translation key or a raw server message; t() renders both
  // (see LanguageContext), the same pattern the auth and settings pages use.
  const [error, setError] = useState('')

  const load = () => {
    // Signed in, so an answered request opens for its student and reviewer:
    // to everyone else the API answers 404 (owner, 2026-11-27).
    const token = localStorage.getItem('token')
    fetch(`${API}/api/assignments/${id}`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
      .then(r => (r.ok ? r.json() : null))
      .then(setRequest)
      .catch(() => setRequest(null))
  }

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      const u = JSON.parse(stored)
      setUser(u)
      // Every language they teach (up to 3 since 2026-12-01); the cached
      // login user only carries the main one, so fetch unless the list is there.
      if (Array.isArray(u.teach_languages)) {
        setTeachLanguage(teachList(u))
      } else {
        fetch(`${API}/api/users/${u.id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        })
          .then(r => (r.ok ? r.json() : null))
          .then(data => setTeachLanguage(data ? teachList(data) : []))
          .catch(() => setTeachLanguage([]))
      }
    }
    load()
  }, [id])

  if (!request) return (<><Navbar /><main className="px-4 py-10 max-w-3xl mx-auto" /></>)

  const feedback = (request.assignment_feedback || [])[0]
  const isStudent = user && user.id === request.student_id
  const canReview = user && teachLanguage !== undefined && teachLanguage.includes(request.language_code)

  // The release can fail after the acknowledgement lands (500, retryable), and
  // the reviewer's banana depends on the student clicking again — so the
  // failure has to be visible instead of a silent reload that looks like success.
  const acknowledge = async () => {
    setError('')
    try {
      const res = await fetch(`${API}/api/assignments/${request.id}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'common.connectionError'); return }
      load()
    } catch {
      setError('common.connectionError')
    }
  }

  const withdraw = async () => {
    setError('')
    try {
      const res = await fetch(`${API}/api/assignments/${request.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'common.connectionError'); return }
      window.location.href = '/classes'
    } catch {
      setError('common.connectionError')
    }
  }

  return (
    <>
      <Navbar />
      <main className="px-4 py-10 max-w-3xl mx-auto">
        <h1 className="font-display font-extrabold text-navy text-2xl mb-1">{request.prompt}</h1>
        <p className="text-navy/65 text-sm mb-6">{request.language_code}</p>

        {error && (
          <div className="bg-brand-red/10 text-brand-red border-2 border-brand-red/30 rounded-xl px-4 py-3 mb-4 text-sm font-medium">{t(error)}</div>
        )}

        {feedback ? (
          <FeedbackView request={request} feedback={feedback}
            canAcknowledge={isStudent && !feedback.acknowledged_at}
            onAcknowledge={acknowledge} />
        ) : isStudent ? (
          // Withdrawal exists only while the request is open: once someone has
          // written feedback the banana is theirs, and DELETE refuses it anyway.
          <div>
            <div className="bg-white border-2 border-navy rounded-2xl p-5 whitespace-pre-wrap leading-relaxed mb-4">
              {request.body}
            </div>
            <p className="text-navy/65 mb-4">{t('assignments.awaiting')}</p>
            <button onClick={withdraw}
              className="border-2 border-navy text-navy px-5 py-2.5 rounded-full text-sm font-bold">
              {t('assignments.withdraw')}
            </button>
          </div>
        ) : canReview ? (
          <AnnotationEditor request={request} onSent={load} />
        ) : (
          <div>
            <div className="bg-white border-2 border-navy rounded-2xl p-5 whitespace-pre-wrap leading-relaxed mb-4">
              {request.body}
            </div>
            {!user ? (
              <a href="/auth/login" className="text-brand-red font-bold hover:underline">{t('common.signIn')}</a>
            ) : teachLanguage !== undefined ? (
              <p className="text-navy/65">{t('assignments.notYourLanguage')}</p>
            ) : null}
          </div>
        )}
      </main>
    </>
  )
}
