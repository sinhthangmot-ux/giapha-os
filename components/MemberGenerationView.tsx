'use client'

import PersonCard from '@/components/PersonCard'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person } from '@/types'
import {
  bloodlineFirst,
  FamilySortedPerson,
  groupIntoCoupleGroups,
  sortGenerationKeys
} from '@/utils/memberSorting'

interface MemberGenerationViewProps {
  sortedPersons: FamilySortedPerson[]
  generationSort: 'generation_asc' | 'generation_desc'
  parentsOf: Map<string, string[]>
  spousesOf: Map<string, string[]>
  personMap: Map<string, Person>
}

export default function MemberGenerationView({
  sortedPersons,
  generationSort,
  parentsOf,
  spousesOf,
  personMap
}: MemberGenerationViewProps) {
  const { t } = useI18n()
  const byGeneration = new Map<number, FamilySortedPerson[]>()
  sortedPersons.forEach((p) => {
    // An in-law with no generation of their own sits with their spouse.
    const g =
      p.generation ||
      (spousesOf.get(p.id) || [])
        .map((id) => personMap.get(id)?.generation)
        .find(Boolean) ||
      0
    if (!byGeneration.has(g)) byGeneration.set(g, [])
    byGeneration.get(g)!.push(p)
  })

  return (
    <div className='space-y-4'>
      {sortGenerationKeys(
        Array.from(byGeneration.keys()),
        generationSort === 'generation_desc'
      ).map((genNum) => {
        const gen = String(genNum)
        const persons = byGeneration.get(genNum)!
        const familiesMap = new Map<string, typeof persons>()
        persons.forEach((p) => {
          const fid = p._familyId || 'unknown'
          if (!familiesMap.has(fid)) familiesMap.set(fid, [])
          familiesMap.get(fid)!.push(p)
        })

        return (
          <div key={gen} className='space-y-2'>
            <div className='flex items-center gap-3'>
              <div className='h-px flex-1 bg-stone-200'></div>
              <h3 className='rounded-full border border-amber-200/50 bg-amber-50 px-3 py-0.5 font-serif text-base font-semibold text-amber-800'>
                {gen === '0'
                  ? t('unknownGeneration')
                  : t('generationOf', { generation: gen })}
              </h3>
              <div className='h-px flex-1 bg-stone-200'></div>
            </div>
            <div className='space-y-3'>
              {Array.from(familiesMap.values()).map((famPersons, idx) => (
                // Off-screen families skip rendering. The top padding keeps the
                // parent label (positioned above the card) inside the
                // paint-contained box so it isn't clipped.
                <div
                  key={idx}
                  className='pt-3 [contain-intrinsic-size:auto_120px] [content-visibility:auto]'>
                  <div className='relative rounded-2xl border border-stone-300 bg-white p-2'>
                    <FamilyLabel
                      famPersons={famPersons}
                      familyIndex={idx}
                      familyCount={familiesMap.size}
                      parentsOf={parentsOf}
                      personMap={personMap}
                    />
                    <div className='flex flex-wrap gap-2'>
                      {groupIntoCoupleGroups(famPersons, spousesOf).map(
                        (group, gIdx) => {
                          const ordered = bloodlineFirst(group)
                          // A couple is one box: bloodline card, then the in-law
                          // card(s) below it, indented by one avatar.
                          return (
                            <div
                              key={gIdx}
                              className={`flex w-full flex-col gap-1 sm:w-56 ${
                                ordered.length > 1
                                  ? 'rounded-xl border border-amber-200/80 bg-amber-50/70 p-1'
                                  : ''
                              }`}>
                              {ordered.map((person) => (
                                <div
                                  key={person.id}
                                  className={
                                    person.is_in_law && ordered.length > 1
                                      ? 'ml-11'
                                      : ''
                                  }>
                                  <PersonCard person={person} />
                                </div>
                              ))}
                            </div>
                          )
                        }
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function FamilyLabel({
  famPersons,
  familyIndex,
  familyCount,
  parentsOf,
  personMap
}: {
  famPersons: Person[]
  familyIndex: number
  familyCount: number
  parentsOf: Map<string, string[]>
  personMap: Map<string, Person>
}) {
  const { t } = useI18n()
  const firstBloodline = famPersons.find((p) => !p.is_in_law) || famPersons[0]
  const parentIds = parentsOf.get(firstBloodline.id) || []
  const parents = parentIds
    .map((id) => personMap.get(id))
    .filter(Boolean) as Person[]
  const parentNames = parents
    .map((p) => p.full_name.trim().split(' ').splice(-2).join(' '))
    .join(' & ')

  const label = parentNames
    ? t('childOf', { parents: parentNames })
    : familyCount > 1
      ? t('familyNumber', { number: familyIndex + 1 })
      : null

  if (!label) return null

  return (
    <div className='absolute -top-3 left-6 z-20 rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0 text-xs font-medium text-stone-600'>
      {label}
    </div>
  )
}
