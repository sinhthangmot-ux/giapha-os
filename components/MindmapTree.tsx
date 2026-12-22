'use client'

import { Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { useMemberListView } from '@/context/useMemberListView'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, Relationship } from '@/types'
import { viewerExpandedIds } from '@/utils/mindmapDefaultExpanded'
import { buildAdjacencyLists, buildNodeChildrenMap } from '@/utils/treeHelpers'

import MindMapCanvas from './MindMapCanvas'
import { MindmapContextData, MindmapNode } from './MindmapNode'
import MindmapToolbar from './MindmapToolbar'

const DEFAULT_AUTO_COLLAPSE_LEVEL = 4

interface MindmapTreeProps {
  personsMap: Map<string, Person>
  relationships: Relationship[]
  roots: Person[]
  canEdit?: boolean
  /** Member linked to the viewer's account. */
  viewerPersonId?: string | null
}

export default function MindmapTree({
  personsMap,
  relationships,
  roots,
  canEdit,
  viewerPersonId
}: MindmapTreeProps) {
  const { showAvatar, setMemberModalId } = useMemberListView()
  const { t } = useI18n()
  const [mode, setMode] = useState<'map' | 'list'>('map')
  const [hideDaughtersInLaw, setHideDaughtersInLaw] = useState(false)
  const [hideSonsInLaw, setHideSonsInLaw] = useState(false)
  const [hideDaughters, setHideDaughters] = useState(false)
  const [hideSons, setHideSons] = useState(false)
  const [hideMales, setHideMales] = useState(false)
  const [hideFemales, setHideFemales] = useState(false)
  const [hideExpandButtons, setHideExpandButtons] = useState(false)
  const [autoCollapseLevel, setAutoCollapseLevel] = useState(
    DEFAULT_AUTO_COLLAPSE_LEVEL
  )
  const [expandSignal, setExpandSignal] = useState<{
    type: 'expand' | 'collapse'
    ts: number
  } | null>(null)

  // Adjacency lists only depend on the data, not on the view filters
  const adj = useMemo(
    () => buildAdjacencyLists(relationships, personsMap),
    [relationships, personsMap]
  )

  // Start folded: only root -> viewer and the viewer's own branch are open.
  const defaultExpanded = useMemo(() => {
    if (!roots[0]) return undefined
    const spouseIds = viewerPersonId
      ? (adj.spousesByPersonId.get(viewerPersonId) ?? []).map(
          (s) => s.person.id
        )
      : []
    return viewerExpandedIds(
      buildNodeChildrenMap(adj),
      roots[0].id,
      viewerPersonId ? [viewerPersonId, ...spouseIds] : []
    )
  }, [adj, roots, viewerPersonId])

  const ctx: MindmapContextData = useMemo(() => {
    return {
      personsMap,
      relationships,
      adj,
      hideDaughtersInLaw,
      hideSonsInLaw,
      hideDaughters,
      hideSons,
      hideMales,
      hideFemales,
      showAvatar,
      hideExpandButtons,
      autoCollapseLevel,
      expandSignal,
      setMemberModalId
    }
  }, [
    personsMap,
    relationships,
    adj,
    hideDaughtersInLaw,
    hideSonsInLaw,
    hideDaughters,
    hideSons,
    hideMales,
    hideFemales,
    showAvatar,
    hideExpandButtons,
    autoCollapseLevel,
    expandSignal,
    setMemberModalId
  ])

  if (roots.length === 0) {
    return (
      <div className='p-8 text-center'>
        <div className='mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-stone-100'>
          <Share2 className='size-8 text-stone-300' />
        </div>
        <p className='font-medium text-stone-500'>{t('emptyFamilyTree')}</p>
      </div>
    )
  }

  return (
    <div className='relative flex h-full min-h-[calc(100vh-140px)] w-full justify-start overflow-x-auto p-4 sm:p-4 lg:justify-center lg:p-5'>
      <MindmapToolbar
        hideDaughtersInLaw={hideDaughtersInLaw}
        setHideDaughtersInLaw={setHideDaughtersInLaw}
        hideSonsInLaw={hideSonsInLaw}
        setHideSonsInLaw={setHideSonsInLaw}
        hideDaughters={hideDaughters}
        setHideDaughters={setHideDaughters}
        hideSons={hideSons}
        setHideSons={setHideSons}
        hideMales={hideMales}
        setHideMales={setHideMales}
        hideFemales={hideFemales}
        setHideFemales={setHideFemales}
        hideExpandButtons={hideExpandButtons}
        setHideExpandButtons={setHideExpandButtons}
        autoCollapseLevel={autoCollapseLevel}
        setAutoCollapseLevel={setAutoCollapseLevel}
        setExpandSignal={setExpandSignal}
        canEdit={canEdit}
        leading={
          <div className='inline-flex h-10 overflow-hidden rounded-full border border-stone-200/60 bg-white/80 text-sm font-medium'>
            {(['map', 'list'] as const).map((m) => (
              <button
                key={m}
                type='button'
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`px-3 transition-colors md:px-4 ${mode === m ? 'bg-lacquer text-white' : 'text-stone-600 hover:bg-stone-100'}`}>
                {t(m === 'map' ? 'mindmapViewMap' : 'mindmapViewList')}
              </button>
            ))}
          </div>
        }
      />

      <div className='min-w-max pb-20 font-sans'>
        {mode === 'map' ? (
          <MindMapCanvas
            roots={roots}
            ctx={ctx}
            defaultExpanded={defaultExpanded}
          />
        ) : (
          <div id='export-container' className='p-6 px-0 sm:px-5'>
            {roots.map((root, index) => (
              <MindmapNode
                key={root.id}
                personId={root.id}
                level={0}
                isLast={index === roots.length - 1}
                ctx={ctx}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
