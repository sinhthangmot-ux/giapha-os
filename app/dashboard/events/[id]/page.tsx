import Link from 'next/link'
import { notFound } from 'next/navigation'

import EventRitual from '@/components/EventRitual'
import { getServerTranslations } from '@/lib/i18n/server'
import { vnToday } from '@/utils/dateHelpers'
import { ritualYears } from '@/utils/ritualSummary'
import { fetchAllRowsOrThrow } from '@/utils/supabase/fetchAll'
import { getSupabase } from '@/utils/supabase/queries'
import { isUuid } from '@/utils/uuid'

export async function generateMetadata() {
  const { t } = await getServerTranslations()
  return { title: t('ritualPageTitle') }
}

export default async function EventRitualPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ year?: string }>
}) {
  const { id } = await params
  const { year: yearParam } = await searchParams
  if (!isUuid(id)) notFound()

  const [{ t }, supabase] = await Promise.all([
    getServerTranslations(),
    getSupabase()
  ])

  const { data: event } = await supabase
    .from('custom_events')
    .select(
      'id, name, event_date, location, portions, pay_portions, has_offerings, recurrence'
    )
    .eq('id', id)
    .maybeSingle()
  if (!event) notFound()

  const { data: years } = await supabase
    .from('event_duties')
    .select('year')
    .eq('event_id', id)
  const { data: offerYears } = await supabase
    .from('event_offerings')
    .select('year')
    .eq('event_id', id)
  const yearList = ritualYears(
    event,
    [...(years ?? []), ...(offerYears ?? [])].map((r) => r.year as number),
    vnToday().getFullYear()
  )
  const requested = Number(yearParam)
  const year = yearList.includes(requested)
    ? requested
    : Number.isInteger(requested) && requested > 1900 && requested < 3000
      ? requested
      : yearList[0]

  const [{ data: duties }, { data: offerings }, allDuties, persons] =
    await Promise.all([
      supabase
        .from('event_duties')
        .select('id, person_id, cycle, mode, done')
        .eq('event_id', id)
        .eq('year', year)
        .order('created_at'),
      supabase
        .from('event_offerings')
        .select('id, person_id, donor_name, amount, in_kind, note')
        .eq('event_id', id)
        .eq('year', year)
        .order('created_at'),
      fetchAllRowsOrThrow<{ person_id: string; cycle: number }>((from, to) =>
        supabase
          .from('event_duties')
          .select('person_id, cycle')
          .order('id')
          .range(from, to)
      ),
      fetchAllRowsOrThrow<{
        id: string
        full_name: string
        gender: string
        is_in_law: boolean
        is_deceased: boolean
        joined_clan: boolean | null
        generation: number | null
        birth_year: number | null
      }>((from, to) =>
        supabase
          .from('persons')
          .select(
            'id, full_name, gender, is_in_law, is_deceased, joined_clan, generation, birth_year'
          )
          .order('id')
          .range(from, to)
      )
    ])

  return (
    <div className='mx-auto w-full max-w-3xl flex-1 px-4 pb-8 lg:px-5'>
      <Link
        href='/dashboard/events'
        className='mt-3 inline-block text-sm text-amber-700 hover:underline'>
        ← {t('eventsTitle')}
      </Link>
      <EventRitual
        event={event}
        year={year}
        years={[...new Set([year, ...yearList])].sort((a, b) => b - a)}
        duties={duties ?? []}
        offerings={offerings ?? []}
        allDuties={allDuties.data ?? []}
        persons={persons.data ?? []}
      />
    </div>
  )
}
