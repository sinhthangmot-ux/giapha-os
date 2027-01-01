'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'

import MemberList from '@/components/MemberList'
import RootSelector from '@/components/RootSelector'
import { useMemberListView } from '@/context/useMemberListView'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, Relationship } from '@/types'
import { subtreePersonIds } from '@/utils/branchExport'
import { pickDefaultRootId, resolveRootId } from '@/utils/treeRoot'

const FamilyTree = dynamic(() => import('@/components/FamilyTree'))
const MindmapTree = dynamic(() => import('@/components/MindmapTree'))
const BubbleMapTree = dynamic(
  () =>
    import('@/components/BubbleMapTree').catch((err) => {
      console.error('Failed to load BubbleMapTree:', err)
      return {
        default: function BubbleMapFallback() {
          const { t } = useI18n()

          return (
            <div className='absolute inset-0 flex items-center justify-center rounded-2xl border border-stone-200/60 bg-stone-50 p-4 text-center text-stone-500'>
              {t('unsupportedBrowserNoDetails')}
            </div>
          )
        }
      }
    }),
  { ssr: false }
)

interface MembersViewsProps {
  persons: Person[]
  relationships: Relationship[]
  canEdit?: boolean
  /** Root the server picked for this viewer (one generation above them). */
  defaultRootId?: string | null
  /** Member linked to the viewer's account. */
  viewerPersonId?: string | null
}

export default function MembersViews({
  persons,
  relationships,
  canEdit = false,
  defaultRootId: serverRootId,
  viewerPersonId
}: MembersViewsProps) {
  const { view: currentView, rootId } = useMemberListView()

  // Prepare map and roots for tree views
  const { personsMap, roots, defaultRootId } = useMemo(() => {
    const pMap = new Map<string, Person>()
    persons.forEach((p) => pMap.set(p.id, p))

    let finalRootId = rootId

    // If no rootId is provided, open on the earliest ancestor
    if (!finalRootId || !pMap.has(finalRootId)) {
      finalRootId =
        (serverRootId && pMap.has(serverRootId) ? serverRootId : null) ??
        pickDefaultRootId(persons, relationships) ??
        null
    }

    let calculatedRoots: Person[] = []
    if (finalRootId && pMap.has(finalRootId)) {
      calculatedRoots = [pMap.get(finalRootId)!]
    }

    return {
      personsMap: pMap,
      roots: calculatedRoots,
      defaultRootId: finalRootId
    }
  }, [persons, relationships, rootId, serverRootId])

  const activeRootId = resolveRootId(rootId, personsMap, defaultRootId)

  // The list shows only the branch of the active root, like the tree views.
  const listPersons = useMemo(() => {
    if (!activeRootId) return persons
    const ids = subtreePersonIds(relationships, activeRootId)
    return persons.filter((p) => ids.has(p.id))
  }, [persons, relationships, activeRootId])

  return (
    <>
      <main className='flex flex-1 flex-col overflow-auto bg-stone-50/50'>
        {persons.length > 0 && activeRootId && (
          <div className='relative z-20 mx-auto flex w-full max-w-7xl flex-col flex-wrap items-center gap-2 px-4 pt-2 pb-1 sm:flex-row sm:justify-between sm:px-4 lg:px-5'>
            <RootSelector
              persons={persons}
              personsMap={personsMap}
              relationships={relationships}
              currentRootId={activeRootId}
              viewerPersonId={viewerPersonId}
            />
            <div
              id='tree-toolbar-portal'
              className='flex flex-wrap items-center justify-center gap-2'
            />
          </div>
        )}

        {currentView === 'list' && (
          <div className='relative z-10 mx-auto w-full max-w-7xl px-4 py-3 sm:px-4 lg:px-5'>
            <MemberList
              initialPersons={listPersons}
              relationships={relationships}
              canEdit={canEdit}
            />
          </div>
        )}

        <div className='relative z-10 w-full flex-1'>
          {currentView === 'tree' && (
            <FamilyTree
              personsMap={personsMap}
              relationships={relationships}
              roots={roots}
              canEdit={canEdit}
            />
          )}
          {currentView === 'mindmap' && (
            <MindmapTree
              personsMap={personsMap}
              relationships={relationships}
              roots={roots}
              canEdit={canEdit}
              viewerPersonId={viewerPersonId}
            />
          )}
          {currentView === 'bubble' && (
            <BubbleMapTree
              personsMap={personsMap}
              relationships={relationships}
              roots={roots}
              canEdit={canEdit}
            />
          )}
        </div>
      </main>
    </>
  )
}
