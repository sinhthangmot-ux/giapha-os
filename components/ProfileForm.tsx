'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'

import { updateMyProfile } from '@/app/actions/user'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { useI18n } from '@/lib/i18n/useI18n'

type PersonOption = { id: string; full_name: string; birth_year: number | null }

// A <select> of every member is unusable on a big tree, so a text filter
// narrows it first. shortcut: capped at 50 options, upgrade to a combobox.
const MAX_OPTIONS = 50

export default function ProfileForm({
  initialName,
  initialPersonId,
  approvedPersonId,
  isAdmin,
  persons
}: {
  initialName: string
  /** The person asked for, or the approved one. */
  initialPersonId: string | null
  approvedPersonId: string | null
  isAdmin: boolean
  persons: PersonOption[]
}) {
  const { t } = useI18n()
  const [name, setName] = useState(initialName)
  const [personId, setPersonId] = useState(initialPersonId ?? '')
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )
  const [pending, startTransition] = useTransition()

  // Anyone but an admin asks for a person; removing the link needs nobody.
  const needsApproval =
    !isAdmin && personId !== '' && personId !== approvedPersonId

  const options = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const list = q
      ? persons.filter((p) => p.full_name.toLowerCase().includes(q))
      : persons
    const shown = list.slice(0, MAX_OPTIONS)
    const selected = persons.find((p) => p.id === personId)
    // Keep the current choice visible even when the filter hides it.
    return selected && !shown.includes(selected) ? [selected, ...shown] : shown
  }, [filter, persons, personId])

  function save(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    startTransition(async () => {
      const res = await updateMyProfile(name, personId || null)
      setMessage(
        res.error
          ? { ok: false, text: res.error }
          : {
              ok: true,
              text: t(needsApproval ? 'linkRequestSent' : 'profileSaved')
            }
      )
    })
  }

  return (
    <form onSubmit={save} className='card-feature space-y-5'>
      <div>
        <label
          htmlFor='display-name'
          className='mb-1 block text-sm font-medium'>
          {t('displayName')}
        </label>
        <input
          id='display-name'
          value={name}
          maxLength={100}
          placeholder={t('displayNamePlaceholder')}
          onChange={(e) => setName(e.target.value)}
          className='w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'
        />
      </div>

      <div>
        <label
          htmlFor='person-filter'
          className='mb-1 block text-sm font-medium'>
          {t('linkedPerson')}
        </label>
        <input
          id='person-filter'
          value={filter}
          placeholder={t('searchPerson')}
          onChange={(e) => setFilter(e.target.value)}
          className='mb-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'
        />
        <select
          aria-label={t('linkedPerson')}
          value={personId}
          onChange={(e) => setPersonId(e.target.value)}
          className='w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'>
          <option value=''>{t('linkedPersonNone')}</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
              {p.birth_year ? ` (${p.birth_year})` : ''}
            </option>
          ))}
        </select>
        {needsApproval && (
          <p className='mt-2 text-sm text-amber-700'>
            {t(
              personId === initialPersonId
                ? 'linkRequestWaiting'
                : 'linkRequestNeeded'
            )}
          </p>
        )}
        {personId && (
          <Link
            href={`/dashboard/members/${personId}`}
            className='mt-2 inline-block text-sm text-amber-700 underline'>
            {t('viewMyProfileOnTree')}
          </Link>
        )}
      </div>

      <div>
        <p className='mb-1 block text-sm font-medium'>{t('language')}</p>
        <LanguageSwitcher />
      </div>

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
          {message.text}
        </p>
      )}

      <button type='submit' disabled={pending} className='btn-primary w-full'>
        {t('saveProfile')}
      </button>
    </form>
  )
}
