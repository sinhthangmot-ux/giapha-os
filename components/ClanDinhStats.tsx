'use client'

import Link from 'next/link'
import { useState } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'
import { shareOf, type DinhStats } from '@/utils/dinhStats'

export default function ClanDinhStats({ stats }: { stats: DinhStats }) {
  const { t } = useI18n()
  const [raw, setRaw] = useState('')
  const total = Number(raw.replace(/\D/g, '')) || 0
  const fmt = (n: number) => n.toLocaleString('vi-VN')

  return (
    <section className='card-feature mt-4 space-y-4'>
      <h2 className='text-lg font-semibold text-stone-800'>
        {t('dinhStatsTitle')}
      </h2>
      <div className='grid grid-cols-2 gap-3 text-center'>
        <div className='rounded-xl bg-amber-50 p-3'>
          <div className='text-2xl font-bold text-amber-700'>
            {stats.joined}
          </div>
          <div className='text-sm text-stone-600'>{t('dinhJoined')}</div>
        </div>
        <div className='rounded-xl bg-stone-50 p-3'>
          <div className='text-2xl font-bold text-stone-700'>
            {stats.dinh - stats.joined}
          </div>
          <div className='text-sm text-stone-600'>{t('dinhNotJoined')}</div>
        </div>
      </div>

      {stats.byGeneration.length > 0 && (
        <p className='text-sm text-stone-600'>
          {stats.byGeneration
            .map((g) =>
              g.gen
                ? `${t('generationLabel', { generation: g.gen })}: ${g.count}`
                : `${t('dinhNoGeneration')}: ${g.count}`
            )
            .join(' · ')}
        </p>
      )}

      <label className='block'>
        <span className='mb-1 block text-sm font-medium text-stone-700'>
          {t('locToTotal')}
        </span>
        <input
          inputMode='numeric'
          className='w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base'
          value={total ? fmt(total) : ''}
          onChange={(e) => setRaw(e.target.value)}
          placeholder='0'
        />
      </label>
      <p className='text-base font-semibold text-emerald-700'>
        {t('locToPerDinh')}: {fmt(shareOf(total, stats.joined))} đ
      </p>

      {stats.notJoined.length > 0 && (
        <details className='text-sm'>
          <summary className='cursor-pointer text-stone-600'>
            {t('dinhNotJoinedList')} ({stats.notJoined.length})
          </summary>
          <ul className='mt-2 flex flex-wrap gap-2'>
            {stats.notJoined.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/dashboard/members/${p.id}`}
                  className='rounded-md bg-stone-100 px-2 py-1 hover:bg-amber-100'>
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
