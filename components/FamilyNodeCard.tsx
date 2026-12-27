'use client'

import Image from 'next/image'
import { memo } from 'react'

import { GenerationSeal } from '@/components/CardMarks'
import FitName from '@/components/FitName'
import { useAvatarUrl } from '@/context/AvatarUrlContext'
import { useMemberListView } from '@/context/useMemberListView'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person } from '@/types'
import { avatarRing } from '@/utils/personStatus'
import { InLaw } from '@/utils/styleHelpers'

interface FamilyNodeCardProps {
  person: Person
  role?: string // e.g., "Chồng", "Vợ"
  note?: string | null
  onClickCard?: () => void
  onClickName?: (e: React.MouseEvent) => void
  isRingVisible?: boolean
  inLaw?: InLaw
  level: number
}

// Pastel card: con dâu violet, con rể teal, otherwise by gender (men sky blue,
// women pink). Soft fill with a slightly deeper border, dark text.
const FILL = {
  dau: ['#ddd6fe', '#a78bfa'],
  re: ['#99f6e4', '#2dd4bf'],
  male: ['#bfdbfe', '#60a5fa'],
  female: ['#fbcfe8', '#f472b6']
} as const

function fillOf(person: Person, inLaw?: InLaw) {
  const key =
    inLaw === 'dau' || inLaw === 're'
      ? inLaw
      : person.gender === 'male' || person.gender === 'female'
        ? person.gender
        : null
  if (!key) return undefined
  const [fill, edge] = FILL[key]
  return { background: fill, borderColor: edge }
}

// Round photo; without one, the first letter of the given name on a light disc.
function TreeAvatar({ person }: { person: Person }) {
  const avatarUrl = useAvatarUrl()
  const url = avatarUrl(person.avatar_url)
  const initial = person.full_name.trim().split(/\s+/).pop()?.[0] ?? '?'
  return (
    <div
      className={`relative z-10 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/70 text-sm font-semibold text-stone-800 ${avatarRing(person)}`}>
      {url ? (
        <Image
          unoptimized
          src={url}
          alt=''
          className='size-full object-cover'
          width={36}
          height={36}
        />
      ) : (
        initial
      )}
    </div>
  )
}

function CornerBadge({ symbol }: { symbol: string }) {
  return (
    <div className='absolute top-1/2 -left-3 z-100 flex size-5 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm font-medium text-stone-500 shadow-sm'>
      <span className='leading-none'>{symbol}</span>
    </div>
  )
}

// Two lines per person: the name, then birth year (left) and birth order (right).
function FamilyNodeCard({
  person,
  onClickCard,
  onClickName,
  isRingVisible = false,
  inLaw
}: FamilyNodeCardProps) {
  const { showAvatar, setMemberModalId } = useMemberListView()
  const { t } = useI18n()

  const label =
    inLaw === 'dau' ? t('inLawDau') : inLaw === 're' ? t('inLawRe') : undefined

  const content = (
    <div
      data-person-id={person.id}
      title={label ? `${person.full_name} (${label})` : person.full_name}
      className={`group relative m-0.5 flex ${showAvatar ? 'w-44 items-center gap-2' : 'w-32 flex-col'} rounded-xl border px-2 py-1 text-left transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-soft-hover ${fillOf(person, inLaw) ? 'text-stone-900' : 'border-stone-200 bg-surface text-stone-800'} ${person.is_deceased ? 'opacity-85' : ''}`}
      style={fillOf(person, inLaw)}>
      {onClickCard && (
        <button
          type='button'
          aria-label={person.full_name}
          className='absolute inset-0 z-20 rounded-xl'
          onClick={onClickCard}
        />
      )}
      {isRingVisible && <CornerBadge symbol='💍' />}
      {(person.generation != null || person.is_in_law) && (
        <GenerationSeal
          generation={person.generation}
          deceased={person.is_deceased}
        />
      )}

      {showAvatar && <TreeAvatar person={person} />}
      <div className='min-w-0 flex-1'>
        {onClickName ? (
          <button
            type='button'
            className='relative z-30 block w-full cursor-pointer text-left text-sm leading-tight font-semibold hover:underline'
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              onClickName(e)
            }}>
            <FitName sealed name={person.full_name} />
          </button>
        ) : (
          <div className='truncate text-sm leading-tight font-semibold'>
            <FitName sealed name={person.full_name} />
          </div>
        )}
        <div className='flex justify-between gap-1 text-xs leading-tight opacity-90'>
          <span>{person.birth_year ?? ''}</span>
          <span>
            {person.birth_order != null
              ? t('nthChild', { count: person.birth_order })
              : ''}
          </span>
        </div>
      </div>
    </div>
  )

  if (onClickCard || onClickName) {
    return content
  }

  return (
    <button
      type='button'
      onClick={() => setMemberModalId(person.id)}
      className='block w-fit rounded-xl'>
      {content}
    </button>
  )
}

export default memo(FamilyNodeCard)
