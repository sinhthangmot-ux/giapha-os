'use client'

import { KeyRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { AuthAlerts, AuthField } from '@/components/auth/AuthFormParts'
import { useI18n } from '@/lib/i18n/useI18n'
import { createClient } from '@/utils/supabase/client'

// Where the recovery email lands: /auth/callback has already turned the link
// into a session, so this page only sets the new password.
export default function ResetPasswordPage() {
  const { t } = useI18n()
  const router = useRouter()
  const supabase = createClient()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [hasSession, setHasSession] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setHasSession(!!data.user))
  }, [supabase])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError(t('passwordMismatch'))
      return
    }
    setLoading(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <main className='flex min-h-screen items-center justify-center bg-neutral px-4'>
      <div className='w-full max-w-md rounded-3xl border border-stone-200 bg-white/80 p-6'>
        <h1 className='mb-4 text-center font-serif text-3xl font-semibold text-stone-900'>
          {t('resetPasswordTitle')}
        </h1>
        {hasSession === false ? (
          <div className='space-y-4 text-center'>
            <p className='text-sm text-stone-600'>
              {t('resetPasswordLinkInvalid')}
            </p>
            <Link
              href='/login'
              className='inline-block text-sm font-medium text-amber-700 hover:underline'>
              {t('resetPasswordBack')}
            </Link>
          </div>
        ) : (
          <form className='space-y-4' onSubmit={submit}>
            <AuthField
              id='new-password'
              label={t('newPassword')}
              icon={<KeyRound className='size-5' />}
              type='password'
              autoComplete='new-password'
              required
              placeholder={t('passwordPlaceholder')}
              value={password}
              onChange={setPassword}
            />
            <AuthField
              id='confirm-new-password'
              label={t('confirmPassword')}
              icon={<KeyRound className='size-5' />}
              type='password'
              autoComplete='new-password'
              required
              placeholder={t('confirmPasswordPlaceholder')}
              value={confirm}
              onChange={setConfirm}
            />
            <AuthAlerts error={error} successMessage={null} />
            <button
              type='submit'
              disabled={loading || hasSession === null}
              className='w-full rounded-2xl bg-lacquer px-4 py-3 font-semibold text-white disabled:opacity-50'>
              {t('resetPasswordSave')}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
