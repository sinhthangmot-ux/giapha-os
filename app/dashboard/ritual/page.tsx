import Link from 'next/link'

import { getServerTranslations } from '@/lib/i18n/server'
import { vnToday } from '@/utils/dateHelpers'
import {
  summarizeRituals,
  type RitualDuty,
  type RitualEvent,
  type RitualOffering
} from '@/utils/ritualSummary'
import { fetchAllRowsOrThrow } from '@/utils/supabase/fetchAll'
import { getSupabase } from '@/utils/supabase/queries'

export async function generateMetadata() {
  const { t } = await getServerTranslations()
  return { title: t('ritualMenuTitle') }
}

const fmt = (n: number) => n.toLocaleString('vi-VN')

export default async function RitualListPage({
  searchParams
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const offeringsTab = tab === 'cung'
  const [{ t }, supabase] = await Promise.all([
    getServerTranslations(),
    getSupabase()
  ])

  const [events, duties, offerings, persons] = await Promise.all([
    fetchAllRowsOrThrow<RitualEvent>((from, to) =>
      supabase
        .from('custom_events')
        .select(
          'id, name, event_date, location, portions, pay_portions, has_offerings, recurrence'
        )
        .or('portions.gt.0,has_offerings.eq.true')
        .order('id')
        .range(from, to)
    ),
    fetchAllRowsOrThrow<RitualDuty>((from, to) =>
      supabase
        .from('event_duties')
        .select('event_id, year, person_id, mode, done')
        .order('id')
        .range(from, to)
    ),
    fetchAllRowsOrThrow<RitualOffering>((from, to) =>
      supabase
        .from('event_offerings')
        .select('event_id, year, person_id, donor_name, amount, in_kind')
        .order('id')
        .range(from, to)
    ),
    fetchAllRowsOrThrow<{ id: string; full_name: string }>((from, to) =>
      supabase
        .from('persons')
        .select('id, full_name')
        .order('id')
        .range(from, to)
    )
  ])
  const names = new Map((persons.data ?? []).map((p) => [p.id, p.full_name]))
  const rows = summarizeRituals(
    (events.data ?? []).filter((e) =>
      offeringsTab ? e.has_offerings : (e.portions ?? 0) > 0
    ),
    duties.data ?? [],
    offerings.data ?? [],
    vnToday().getFullYear()
  )

  const tabClass = (on: boolean) =>
    `rounded-xl px-4 py-2 text-sm font-medium ${on ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-700 hover:bg-amber-100'}`

  return (
    <div className='mx-auto w-full max-w-3xl flex-1 px-4 pb-8 lg:px-5'>
      <h1 className='title mt-4'>{t('ritualMenuTitle')}</h1>
      <div className='mt-3 flex gap-2'>
        <Link href='/dashboard/ritual' className={tabClass(!offeringsTab)}>
          {t('ritualTabDuty')}
        </Link>
        <Link
          href='/dashboard/ritual?tab=cung'
          className={tabClass(offeringsTab)}>
          {t('ritualTabOffering')}
        </Link>
      </div>

      {rows.length === 0 && (
        <p className='mt-4 text-sm text-stone-500'>{t('ritualListEmpty')}</p>
      )}

      <ul className='mt-4 space-y-3'>
        {rows.map((r) => (
          <li key={`${r.event.id}-${r.year}`} className='card-feature'>
            <Link
              href={`/dashboard/events/${r.event.id}?year=${r.year}`}
              className='flex flex-wrap items-baseline justify-between gap-2'>
              <span className='font-semibold text-stone-800'>
                {r.event.name} {r.year}
              </span>
              <span className='text-sm text-stone-500'>
                {r.event.event_date}
              </span>
            </Link>
            {offeringsTab ? (
              <>
                <p className='mt-1 text-sm text-stone-600'>
                  {t('offeringTotal')}: <b>{fmt(r.offeringTotal)} đ</b> ·{' '}
                  {r.offerings.length}
                </p>
                <p className='mt-1 text-sm text-stone-500'>
                  {r.offerings
                    .map((o) =>
                      o.person_id ? names.get(o.person_id) : o.donor_name
                    )
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </>
            ) : (
              <>
                <p className='mt-1 text-sm text-stone-600'>
                  {t('dutyCook')} {r.needs.cook.have}/{r.needs.cook.need} ·{' '}
                  {t('dutyPay')} {r.needs.pay.have}/{r.needs.pay.need} ·{' '}
                  {t('dutyDone')} {r.done}
                  {r.needs.cook.missing + r.needs.pay.missing > 0 && (
                    <span className='ml-2 font-medium text-amber-700'>
                      {t('dutyMissing', {
                        cook: r.needs.cook.missing,
                        pay: r.needs.pay.missing
                      })}
                    </span>
                  )}
                </p>
                <p className='mt-1 text-sm text-stone-500'>
                  {r.duties
                    .map(
                      (d) =>
                        `${names.get(d.person_id) ?? ''} (${d.mode === 'cook' ? t('dutyCook') : t('dutyPay')})`
                    )
                    .join(', ')}
                </p>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
