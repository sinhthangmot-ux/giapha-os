'use client'

import { useState, useTransition } from 'react'

import { decideLinkRequest } from '@/app/actions/user'
import { useI18n } from '@/lib/i18n/useI18n'
import type { LinkRequest } from '@/types'

/** Accounts waiting for someone to confirm who they are in the tree. */
export default function LinkRequests({
  requests
}: {
  requests: LinkRequest[]
}) {
  const { t } = useI18n()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const decide = (request: LinkRequest, approve: boolean) => {
    setError(null)
    startTransition(async () => {
      const res = await decideLinkRequest(
        request.user_id,
        request.person_id,
        approve
      )
      if (res.error) setError(res.error)
    })
  }

  if (requests.length === 0) return null
  return (
    <section className='mb-3 rounded-3xl border border-amber-200 bg-amber-50/60 p-4'>
      <h2 className='font-serif font-semibold text-stone-900'>
        {t('linkRequestsTitle')}
      </h2>
      <ul className='mt-2 divide-y divide-amber-200/70'>
        {requests.map((r) => (
          <li
            key={r.user_id}
            className='flex flex-wrap items-center justify-between gap-3 py-3'>
            <div className='min-w-0 text-sm text-stone-700'>
              <p className='break-words'>
                {t('linkRequestLine', {
                  user: [r.display_name, r.email].filter(Boolean).join(' · '),
                  person: r.birth_year
                    ? `${r.person_name} (${r.birth_year})`
                    : r.person_name
                })}
              </p>
              {r.current_name && (
                <p className='text-stone-500'>
                  {t('linkRequestCurrent', { person: r.current_name })}
                </p>
              )}
            </div>
            <div className='flex gap-2'>
              <button
                type='button'
                className='btn'
                disabled={pending}
                onClick={() => decide(r, false)}>
                {t('linkRequestReject')}
              </button>
              <button
                type='button'
                className='btn-primary'
                disabled={pending}
                onClick={() => decide(r, true)}>
                {t('linkRequestApprove')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p role='alert' className='text-sm text-red-600'>
          {error}
        </p>
      )}
    </section>
  )
}
