import Link from 'next/link'
import { notFound } from 'next/navigation'

import EventRitual from '@/components/EventRitual'
import { getServerTranslations } from '@/lib/i18n/server'
import { fetchAllRowsOrThrow } from '@/utils/supabase/fetchAll'
import { getSupabase } from '@/utils/supabase/queries'
import { isUuid } from '@/utils/uuid'

export async function generateMetadata() {
  const { t } = await getServerTranslations()
  return { title: t('ritualPageTitle') }
}

export default async function EventRitualPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()

  const [{ t }, supabase] = await Promise.all([
    getServerTranslations(),
    getSupabase()
  ])

  const { data: event } = await supabase
    .from('custom_events')
    .select('id, name, event_date, location, portions, has_offerings')
    .eq('id', id)
    .maybeSingle()
  if (!event) notFound()

  const [{ data: duties }, { data: offerings }, allDuties, persons] =
    await Promise.all([
      supabase
        .from('event_duties')
        .select('id, person_id, cycle, mode, done')
        .eq('event_id', id)
        .order('created_at'),
      supabase
        .from('event_offerings')
        .select('id, person_id, donor_name, amount, in_kind, note')
        .eq('event_id', id)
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
        duties={duties ?? []}
        offerings={offerings ?? []}
        allDuties={allDuties.data ?? []}
        persons={persons.data ?? []}
      />
    </div>
  )
}
