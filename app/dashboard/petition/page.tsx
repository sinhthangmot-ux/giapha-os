import PetitionPicker from '@/components/PetitionPicker'
import PetitionShareButton from '@/components/PetitionShareButton'
import PetitionSheet, { SheetColumns } from '@/components/PetitionSheet'
import PrintButton from '@/components/PrintButton'
import { getServerTranslations } from '@/lib/i18n/server'
import type { Person, Relationship } from '@/types'
import { deathLunarDate } from '@/utils/lineageBook'
import {
  PERSON_LIST_COLUMNS,
  RELATIONSHIP_COLUMNS
} from '@/utils/personColumns'
import { deceasedByGeneration, petitionList } from '@/utils/petitionList'
import { fetchAllRowsOrThrow } from '@/utils/supabase/fetchAll'
import { getSupabase } from '@/utils/supabase/queries'

export async function generateMetadata() {
  const { t } = await getServerTranslations()
  return { title: t('petitionTitle') }
}

export default async function PetitionPage({
  searchParams
}: {
  searchParams: Promise<{ person?: string }>
}) {
  const [{ person: personId }, { t }, supabase] = await Promise.all([
    searchParams,
    getServerTranslations(),
    getSupabase()
  ])
  const [{ data: personRows }, { data: relRows }] = await Promise.all([
    fetchAllRowsOrThrow((from, to) =>
      supabase
        .from('persons')
        .select(PERSON_LIST_COLUMNS)
        .order('birth_year', { ascending: true, nullsFirst: false })
        .order('id')
        .range(from, to)
    ),
    fetchAllRowsOrThrow((from, to) =>
      supabase
        .from('relationships')
        .select(RELATIONSHIP_COLUMNS)
        .order('created_at')
        .order('id')
        .range(from, to)
    )
  ])
  const persons = (personRows ?? []) as unknown as Person[]
  const relationships = (relRows ?? []) as unknown as Relationship[]
  const person = persons.find((p) => p.id === personId)
  const sections = person ? petitionList(person.id, persons, relationships) : []
  const souls = deceasedByGeneration(persons).map(
    ({ generation, members }) => ({
      title: generation
        ? t('generationOf', { generation })
        : t('petitionSoulsNoGeneration'),
      groups: members.map((p) => {
        const d = deathLunarDate(p)
        return {
          note: d
            ? t('petitionDeathDay', {
                date: `${d.day}/${d.month}${d.leap ? t('leapMonth') : ''}`
              })
            : null,
          names: [p.full_name]
        }
      })
    })
  )
  const heading = person
    ? t('petitionHeading', { name: person.full_name })
    : t('petitionTitle')

  return (
    <div className='mx-auto w-full max-w-3xl flex-1 px-4 pb-8 lg:px-5 print:max-w-none print:p-0'>
      <div className='mt-4 space-y-3 print:hidden'>
        <h1 className='title'>{t('petitionTitle')}</h1>
        <p className='text-sm text-stone-500'>{t('petitionDescription')}</p>
        <div className='flex flex-wrap items-end gap-3'>
          <PetitionPicker persons={persons} selectedId={person?.id ?? null} />
          {person && (sections.length > 0 || souls.length > 0) && (
            <>
              <PrintButton title={heading} />
              <PetitionShareButton key={person.id} title={heading} />
            </>
          )}
        </div>
      </div>
      {person && (
        <div
          data-share-page={sections.length > 0 ? '' : undefined}
          className={`card-feature mt-4 ${sections.length > 0 ? '' : 'print:hidden'} print:mt-0 print:rounded-none! print:bg-transparent! print:p-0!`}>
          <h2 className='mb-5 text-center font-serif text-xl font-semibold text-stone-900'>
            {heading}
          </h2>
          {sections.length > 0 ? (
            <PetitionSheet sections={sections} t={t} />
          ) : (
            <p className='text-sm text-stone-500'>{t('petitionEmpty')}</p>
          )}
        </div>
      )}
      {person && souls.length > 0 && (
        <div
          data-share-page=''
          className={`card-feature mt-4 ${sections.length > 0 ? 'print:break-before-page' : ''} print:mt-0 print:rounded-none! print:bg-transparent! print:p-0!`}>
          <h2 className='mb-5 text-center font-serif text-xl font-semibold text-stone-900'>
            {t('petitionSouls')}
          </h2>
          <SheetColumns blocks={souls} />
        </div>
      )}
    </div>
  )
}
