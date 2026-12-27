'use client'

import Image from 'next/image'
import { memo } from 'react'

import FitName from '@/components/FitName'
import { useAvatarUrl } from '@/context/AvatarUrlContext'
import { useMemberListView } from '@/context/useMemberListView'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person } from '@/types'
import { lifeYearsLabel } from '@/utils/memberSearch'
import { avatarRing } from '@/utils/personStatus'
import { getAvatarBg, inLawOf } from '@/utils/styleHelpers'

import { FemaleIcon, MaleIcon } from './GenderIcons'

interface PersonCardProps {
  person: Person
}

function getGenderStyle(gender: string) {
  if (gender === 'male') return 'bg-indigo-100 text-indigo-600'
  if (gender === 'female') return 'bg-pink-100 text-pink-600'
  return 'bg-stone-100 text-stone-600'
}

// Whole-card tint: con dâu violet, con rể teal, otherwise by gender.
function tintOf(person: Person) {
  const inLaw = inLawOf(person.gender, 0, person.is_in_law)
  if (inLaw === 'dau') return 'border-violet-400 bg-violet-100'
  if (inLaw === 're') return 'border-teal-400 bg-teal-100'
  if (person.gender === 'male') return 'border-indigo-300 bg-indigo-100'
  if (person.gender === 'female') return 'border-pink-300 bg-pink-100'
  return 'border-border bg-surface'
}

function PersonAvatar({ person }: { person: Person }) {
  const { t } = useI18n()
  const avatarUrl = useAvatarUrl()
  const inLaw = inLawOf(person.gender, 0, person.is_in_law)
  return (
    <div className='relative shrink-0'>
      <div
        className={`flex size-9 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-white shadow ${avatarRing(person)} ${getAvatarBg(person.gender, inLaw)}`}>
        {avatarUrl(person.avatar_url) ? (
          <Image
            unoptimized
            src={avatarUrl(person.avatar_url)!}
            alt=''
            width={36}
            height={36}
            className='h-full w-full object-cover'
          />
        ) : (
          // No photo: the initial on the category colour (men indigo, women
          // pink, con dâu violet, con rể teal).
          <span aria-hidden='true'>
            {person.full_name.trim().split(/\s+/).pop()?.charAt(0)}
          </span>
        )}
      </div>
      <div
        className={`absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full ring-1 ring-white ${getGenderStyle(person.gender)}`}>
        {person.gender === 'male' ? (
          <MaleIcon className='size-3.5' label={t('male')} />
        ) : person.gender === 'female' ? (
          <FemaleIcon className='size-3.5' label={t('female')} />
        ) : null}
      </div>
    </div>
  )
}

export function PersonBadges({
  person,
  isDeceased
}: {
  person: Person
  isDeceased: boolean
}) {
  const { t } = useI18n()

  if (!(
    isDeceased ||
    person.is_in_law ||
    (person.birth_order != null && !person.is_in_law) ||
    person.generation != null
  )) {
    return null
  }

  return (
    <div className='mt-2 flex shrink-0 flex-wrap items-center gap-1.5'>
      {person.is_in_law && (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-sm font-medium sm:text-sm ${
            person.gender === 'male'
              ? 'border-indigo-200/60 bg-indigo-50 text-indigo-700'
              : person.gender === 'female'
                ? 'border-pink-200/60 bg-pink-50 text-pink-700'
                : 'border-stone-200/60 bg-stone-50 text-stone-700'
          }`}>
          {person.gender === 'male'
            ? t('inLawMale')
            : person.gender === 'female'
              ? t('inLawFemale')
              : t('inLawOther')}
        </span>
      )}
      {person.birth_order != null && !person.is_in_law && (
        <span className='inline-flex items-center rounded-md border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-sm font-medium text-amber-700 sm:text-sm'>
          {person.birth_order === 1
            ? t('firstChild')
            : t('nthChild', { count: person.birth_order })}
        </span>
      )}
      {person.generation != null && (
        <span className='inline-flex items-center rounded-md border border-emerald-200/60 bg-emerald-50 px-2 py-0.5 text-sm font-medium text-emerald-700 sm:text-sm'>
          {t('generationLabel', { generation: person.generation })}
        </span>
      )}
      {isDeceased && (
        <span className='inline-flex items-center rounded-md border border-stone-200/60 bg-stone-100 px-2 py-0.5 text-sm font-medium text-stone-500 sm:text-sm'>
          {t('deceased')}
        </span>
      )}
    </div>
  )
}

function PersonCard({ person }: PersonCardProps) {
  const { setMemberModalId } = useMemberListView()
  const { t } = useI18n()

  const isDeceased = person.is_deceased

  // Two lines: the name, then the years (left) and birth order (right).
  return (
    <button
      type='button'
      onClick={() => setMemberModalId(person.id)}
      className={`group relative block w-full rounded-xl border px-2.5 py-1.5 text-left transition duration-300 hover:-translate-y-0.5 hover:shadow-soft-hover ${tintOf(person)} ${isDeceased ? 'opacity-85' : ''}`}>
      <div className='flex items-center gap-2'>
        <PersonAvatar person={person} />
        <div className='min-w-0 flex-1'>
          <h3 className='truncate text-sm leading-tight font-semibold text-stone-900 group-hover:text-amber-700'>
            <FitName name={person.full_name} />
          </h3>
          <p className='flex justify-between gap-2 text-xs leading-tight text-stone-600'>
            <span className='truncate'>
              {lifeYearsLabel({ ...person, is_deceased: isDeceased }, '...')}
            </span>
            {person.birth_order != null && !person.is_in_law && (
              <span className='shrink-0'>
                {person.birth_order === 1
                  ? t('firstChild')
                  : t('nthChild', { count: person.birth_order })}
              </span>
            )}
          </p>
        </div>
      </div>
    </button>
  )
}

export default memo(PersonCard)
