'use client'

import { ArrowDown, ArrowUp, Crown } from 'lucide-react'
import { useMemo, useState } from 'react'

import { useMemberListView } from '@/context/useMemberListView'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, Relationship } from '@/types'
import { pickDefaultRootId, rootSteps, saveChosenRoot } from '@/utils/treeRoot'

import PersonSelector from './PersonSelector'

const NAV_BUTTON =
  'flex h-10 items-center gap-1.5 rounded-full border border-stone-200/60 bg-white/80 px-3 text-sm font-medium text-stone-600 transition-colors hover:bg-white hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-40'

export default function RootSelector({
  persons,
  personsMap,
  relationships,
  currentRootId,
  viewerPersonId
}: {
  persons: Person[]
  personsMap: ReadonlyMap<string, Person>
  relationships: Relationship[]
  currentRootId: string
  viewerPersonId?: string | null
}) {
  const { t } = useI18n()
  const { setRootId } = useMemberListView()
  // People left behind by Up, so that Down returns along the same branch.
  const [trail, setTrail] = useState<string[]>([])

  const { up, down } = useMemo(
    () =>
      rootSteps(
        currentRootId,
        personsMap,
        relationships,
        trail,
        viewerPersonId
      ),
    [currentRootId, personsMap, relationships, trail, viewerPersonId]
  )
  const top = useMemo(
    () => pickDefaultRootId(persons, relationships) ?? null,
    [persons, relationships]
  )

  const show = (id: string | null, nextTrail: string[] = []) => {
    if (!id) return
    setTrail(nextTrail)
    setRootId(id)
    saveChosenRoot(window.localStorage, id)
  }

  const buttons = [
    {
      label: t('rootUp'),
      hint: t('rootUpHint'),
      Icon: ArrowUp,
      target: up,
      go: () => show(up, [...trail, currentRootId])
    },
    {
      label: t('rootDown'),
      hint: t('rootDownHint'),
      Icon: ArrowDown,
      target: down,
      go: () => show(down, down === trail.at(-1) ? trail.slice(0, -1) : [])
    },
    {
      label: t('rootTop'),
      hint: t('rootTopHint'),
      Icon: Crown,
      target: top === currentRootId ? null : top,
      go: () => show(top)
    }
  ]

  return (
    <div className='flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row'>
      <PersonSelector
        persons={persons}
        selectedId={currentRootId}
        onSelect={show}
        placeholder={t('choosePerson')}
        label={t('displayRoot')}
        className='w-full sm:w-72'
      />
      <div className='flex items-center gap-2'>
        {buttons.map(({ label, hint, Icon, target, go }) => {
          const name = target && personsMap.get(target)?.full_name
          return (
            <button
              key={label}
              type='button'
              onClick={go}
              disabled={!target}
              title={name ? `${hint}: ${name}` : hint}
              className={NAV_BUTTON}>
              <Icon className='size-4' aria-hidden='true' />
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
