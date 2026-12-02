'use client'
import { useEffect, useRef } from 'react'
import { parsePhoneNumber } from 'react-phone-number-input'
import { useLanguage } from '../lib/i18n/LanguageContext'

// The country a number belongs to (ISO code), or undefined. Sent with
// /api/auth/send-otp so the admin email can name it.
export function phoneCountry(phone) {
  try { return parsePhoneNumber(phone || '')?.country } catch { return undefined }
}

// Shown when /api/auth/send-otp answers auth.otpCountryBlocked: Twilio
// doesn't send codes to that country yet, and the backend has already told
// the admin (owner-approved sample, 2026-11-24). Used by both phone steps.
// Some countries can never be switched on (Twilio stopped serving Cuba in
// 2025), so the member doesn't have to wait here (owner, 2026-12-02):
// onSkip (Google sign-up, account exists) skips the step, and the admin
// verifies them by hand; onGoogle (email sign-up, no account until the
// code) sends them to Google sign-up, which then offers the skip.
export default function CountryBlockedNotice({ phone, email, onSkip, onGoogle }) {
  const { t, language } = useLanguage()
  const code = phoneCountry(phone)
  // The box sits above the phone field, off-screen on a phone after tapping
  // the send button, so bring it into view when it appears.
  const box = useRef(null)
  useEffect(() => { box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [])
  let country = t('auth.otpCountryBlockedThis')
  try { if (code) country = new Intl.DisplayNames([language.toLowerCase()], { type: 'region' }).of(code) } catch {}
  return (
    <div ref={box} role="alert" className="bg-[#fff8e6] border-2 border-navy rounded-xl px-4 py-3 mb-4 text-sm text-navy">
      <p className="font-bold">📵 {t('auth.otpCountryBlockedTitle', { country })}</p>
      <p className="mt-0.5">{t('auth.otpCountryBlockedBody')}</p>
      <p className="mt-2 bg-brand-green/30 border-2 border-navy rounded-lg px-2.5 py-1.5 font-bold text-xs">
        ✓ {t('auth.otpCountryBlockedTold')}
      </p>
      {(onSkip || onGoogle) && (
        <div className="mt-3 bg-white border-2 border-navy rounded-xl p-3 shadow-[3px_3px_0_var(--color-navy)]">
          <p className="font-bold">{t(onSkip ? 'auth.otpSkipTitle' : 'auth.otpGoogleTitle')}</p>
          <p className="mt-0.5 text-xs leading-relaxed">
            {onSkip ? (email ? t('auth.otpSkipBody', { email }) : t('auth.otpSkipBodyNoEmail')) : t('auth.otpGoogleBody')}
          </p>
          {onSkip ? (
            <button type="button" onClick={onSkip}
              className="mt-2.5 w-full bg-navy text-white py-2.5 rounded-full font-bold border-2 border-navy hover:bg-navy/90 transition-colors">
              {t('auth.otpSkipButton')}
            </button>
          ) : (
            <button type="button" onClick={onGoogle}
              className="mt-2.5 w-full flex items-center justify-center gap-2 bg-white text-navy py-2.5 rounded-full font-bold border-2 border-navy hover:bg-navy/5 transition-colors">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4C12.955 4 4 12.955 4 24s8.955 20 20 20s20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
                <path fill="#FF3D00" d="m6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4C16.318 4 9.656 8.337 6.306 14.691z"/>
                <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
                <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
              </svg>
              {t('auth.continueWithGoogle')}
            </button>
          )}
        </div>
      )}
      <p className="mt-2 text-navy/65 text-xs">{t('auth.otpCountryBlockedOther')}</p>
    </div>
  )
}
