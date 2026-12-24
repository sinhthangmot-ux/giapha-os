'use client'

import { useState, useTransition } from 'react'

import { saveSiteSettings } from '@/app/actions/siteSettings'
import { useI18n } from '@/lib/i18n/useI18n'
import { NAME_MAX, TEXT_MAX, type SiteSettings } from '@/lib/siteSettings'

export default function SiteSettingsForm({
  initial
}: {
  initial: SiteSettings
}) {
  const { t } = useI18n()
  const [values, setValues] = useState(initial)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )
  const [pending, startTransition] = useTransition()

  type TextKey = Exclude<keyof SiteSettings, 'allowDescendantEdit'>
  const set = (key: TextKey) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const result = await saveSiteSettings(values)
      setMessage(
        result.success
          ? { ok: true, text: t('siteSettingsSaved') }
          : { ok: false, text: result.error ?? t('siteSettingsSaveError') }
      )
    })
  }

  const field = (
    key: TextKey,
    label: string,
    max: number,
    multiline: boolean
  ) => (
    <label className='block'>
      <span className='mb-1 block text-sm font-medium text-stone-700'>
        {label}
      </span>
      {multiline ? (
        <textarea
          className='w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'
          rows={8}
          maxLength={max}
          value={values[key]}
          onChange={(e) => set(key)(e.target.value)}
        />
      ) : (
        <input
          className='w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'
          maxLength={max}
          value={values[key]}
          onChange={(e) => set(key)(e.target.value)}
        />
      )}
    </label>
  )

  return (
    <form onSubmit={submit} className='card-feature max-w-3xl space-y-4'>
      {field('siteName', t('siteSettingsName'), NAME_MAX, false)}
      {field('sitePlace', t('siteSettingsPlace'), NAME_MAX, false)}
      {field('aboutClan', t('clanIntro'), TEXT_MAX, true)}
      {field('aboutHistory', t('clanHistory'), TEXT_MAX, true)}
      {field('aboutNotables', t('clanNotables'), TEXT_MAX, true)}
      <label className='flex items-start gap-3'>
        <input
          type='checkbox'
          className='mt-1 size-5'
          checked={values.allowDescendantEdit}
          onChange={(e) =>
            setValues((v) => ({ ...v, allowDescendantEdit: e.target.checked }))
          }
        />
        <span className='text-sm font-medium text-stone-700'>
          {t('allowDescendantEdit')}
          <span className='block font-normal text-stone-500'>
            {t('allowDescendantEditHint')}
          </span>
        </span>
      </label>
      <div className='flex items-center gap-3'>
        <button type='submit' disabled={pending} className='btn-primary'>
          {t('save')}
        </button>
        {message && (
          <p
            role='status'
            className={message.ok ? 'text-emerald-700' : 'text-rose-700'}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
