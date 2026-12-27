'use client'

import { Minus, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'

import { GenerationSeal } from '@/components/CardMarks'
import FitName from '@/components/FitName'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person } from '@/types'
import { EXPORT_IGNORE_PROPS } from '@/utils/exportFilter'
import { layoutMindmap } from '@/utils/mindmapLayout'
import { colorOfPerson, pastelOfPerson } from '@/utils/personColor'
import { childrenOffPath, getFilteredTreeData } from '@/utils/treeHelpers'

import type { MindmapContextData } from './MindmapNode'

const COL_W = 236
const NODE_W = 176
const NODE_H = 46
const ROW_H = 58
const PAD = 24
// A real mind map: the root on the left, curved branches fanning right, one
// colour per branch. Tap a name to open the member, tap the dot to fold it.
export default function MindMapCanvas({
  roots,
  ctx,
  defaultExpanded
}: {
  roots: Person[]
  ctx: MindmapContextData
  /** Branches open on first view; the depth control replaces it. */
  defaultExpanded?: ReadonlySet<string>
}) {
  const { t } = useI18n()
  const [scale, setScale] = useState(1)
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set())
  const [base, setBase] = useState<'auto' | 'all' | 'none'>(
    defaultExpanded ? 'none' : 'auto'
  )
  const [seen, setSeen] = useState({
    ts: ctx.expandSignal?.ts ?? 0,
    level: ctx.autoCollapseLevel
  })

  const [useDefault, setUseDefault] = useState(!!defaultExpanded)

  // Same global controls as the list view: expand all, collapse all, depth.
  if (
    (ctx.expandSignal && ctx.expandSignal.ts !== seen.ts) ||
    ctx.autoCollapseLevel !== seen.level
  ) {
    const signalChanged = !!ctx.expandSignal && ctx.expandSignal.ts !== seen.ts
    const levelChanged = ctx.autoCollapseLevel !== seen.level
    setSeen({ ts: ctx.expandSignal?.ts ?? 0, level: ctx.autoCollapseLevel })
    setBase(
      signalChanged
        ? ctx.expandSignal!.type === 'expand'
          ? 'all'
          : 'none'
        : 'auto'
    )
    setToggled(new Set())
    setUseDefault(!!defaultExpanded && !signalChanged && !levelChanged)
  }

  const filters = useMemo(
    () => ({
      hideDaughtersInLaw: ctx.hideDaughtersInLaw,
      hideSonsInLaw: ctx.hideSonsInLaw,
      hideDaughters: ctx.hideDaughters,
      hideSons: ctx.hideSons,
      hideMales: ctx.hideMales,
      hideFemales: ctx.hideFemales
    }),
    [
      ctx.hideDaughtersInLaw,
      ctx.hideSonsInLaw,
      ctx.hideDaughters,
      ctx.hideSons,
      ctx.hideMales,
      ctx.hideFemales
    ]
  )
  const dataOf = (id: string) =>
    getFilteredTreeData(id, ctx.personsMap, ctx.adj, filters)

  const layout = useMemo(
    () =>
      layoutMindmap(
        roots.map((r) => r.id),
        {
          colWidth: COL_W,
          rowHeight: ROW_H,
          getChildren: (id, path) =>
            childrenOffPath(
              getFilteredTreeData(id, ctx.personsMap, ctx.adj, filters)
                .children,
              path
            ).map((c) => c.id),
          isExpanded: (id, depth) => {
            const open = useDefault
              ? !!defaultExpanded?.has(id)
              : base === 'all'
                ? true
                : base === 'none'
                  ? false
                  : depth <
                    (ctx.autoCollapseLevel > 0 ? ctx.autoCollapseLevel : 4)
            return open !== toggled.has(id)
          }
        }
      ),
    [
      roots,
      ctx.personsMap,
      ctx.adj,
      filters,
      ctx.autoCollapseLevel,
      base,
      toggled,
      useDefault,
      defaultExpanded
    ]
  )

  const byId = new Map(layout.nodes.map((n) => [n.id, n]))
  const width = layout.maxDepth * COL_W + NODE_W + PAD * 2
  const height = Math.max(layout.leaves, 1) * ROW_H + PAD * 2

  const toggle = (id: string) =>
    setToggled((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <div className='relative w-max min-w-full'>
      <div
        className='relative'
        style={{ width: width * scale, height: height * scale }}>
        <div
          id='export-container'
          className='absolute top-0 left-0 origin-top-left'
          style={{ width, height, transform: `scale(${scale})` }}>
          <svg
            width={width}
            height={height}
            className='pointer-events-none absolute inset-0'
            aria-hidden='true'>
            {layout.nodes.map((n) => {
              const parent = n.parentId ? byId.get(n.parentId) : null
              if (!parent) return null
              const x1 = PAD + parent.x + NODE_W
              const y1 = PAD + parent.y + NODE_H / 2
              const x2 = PAD + n.x
              const y2 = PAD + n.y + NODE_H / 2
              const mid = (x1 + x2) / 2
              return (
                <path
                  key={n.id}
                  d={`M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`}
                  fill='none'
                  stroke={pastelOfPerson(ctx.personsMap.get(n.id)).edge}
                  strokeWidth={n.depth <= 1 ? 3 : 2}
                  strokeLinecap='round'
                  strokeOpacity={0.85}
                />
              )
            })}
          </svg>

          {layout.nodes.map((n) => {
            const data = dataOf(n.id)
            const person = data.person
            if (!person) return null
            const { fill, edge: c } = pastelOfPerson(person)
            return (
              <div key={n.id}>
                <button
                  type='button'
                  onClick={() => ctx.setMemberModalId(person.id)}
                  title={person.full_name}
                  className={`absolute flex flex-col justify-center rounded-2xl border-2 px-3 text-left shadow-sm transition hover:shadow-md ${person.is_deceased ? 'opacity-85' : ''}`}
                  style={{
                    left: PAD + n.x,
                    top: PAD + n.y,
                    width: NODE_W,
                    height: NODE_H,
                    borderColor: c,
                    background: fill
                  }}>
                  {person.generation != null && (
                    <GenerationSeal
                      generation={person.generation}
                      deceased={person.is_deceased}
                    />
                  )}
                  <span
                    className='truncate text-sm leading-tight font-semibold'
                    style={{ color: '#292524' }}>
                    <FitName sealed name={person.full_name} />
                  </span>
                  {(person.birth_year || data.spouses.length > 0) && (
                    <span
                      className='flex gap-1.5 truncate text-xs leading-tight'
                      style={{ color: '#57534e' }}>
                      {person.birth_year && <span>{person.birth_year}</span>}
                      {data.spouses.map((sp) => (
                        <span
                          key={sp.person.id}
                          className='min-w-0 flex-1 font-semibold'
                          style={{
                            color: colorOfPerson({
                              ...sp.person,
                              is_in_law: true
                            })
                          }}>
                          <FitName prefix='⚭ ' name={sp.person.full_name} />
                        </span>
                      ))}
                    </span>
                  )}
                </button>
                {n.childCount > 0 && !ctx.hideExpandButtons && (
                  <button
                    type='button'
                    {...EXPORT_IGNORE_PROPS}
                    onClick={() => toggle(n.id)}
                    aria-expanded={n.expanded}
                    aria-label={t('branchOf', { name: person.full_name })}
                    title={n.expanded ? t('collapse') : t('expand')}
                    className="absolute z-10 flex size-6 items-center justify-center rounded-full border-2 bg-surface text-xs font-semibold after:absolute after:-inset-2 after:content-['']"
                    style={{
                      left: PAD + n.x + NODE_W - 4,
                      top: PAD + n.y + NODE_H / 2 - 12,
                      borderColor: c,
                      color: colorOfPerson(person)
                    }}>
                    {n.expanded ? <Minus className='size-3' /> : n.childCount}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Anchored to the right edge of the visible area, so panning the map
          does not carry the legend over the zoom buttons. */}
      <div
        {...EXPORT_IGNORE_PROPS}
        className='sticky right-4 bottom-4 z-20 mt-2 ml-auto flex w-fit flex-wrap items-center justify-end gap-2'>
        <div className='inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-stone-200 bg-white/90 px-3 py-2 text-xs text-stone-600 shadow-sm backdrop-blur'>
          {[
            [
              pastelOfPerson({ gender: 'male', is_in_law: false }).edge,
              t('male')
            ],
            [
              pastelOfPerson({ gender: 'female', is_in_law: false }).edge,
              t('female')
            ],
            [
              pastelOfPerson({ gender: 'female', is_in_law: true }).edge,
              t('inLawDau')
            ],
            [
              pastelOfPerson({ gender: 'male', is_in_law: true }).edge,
              t('inLawRe')
            ]
          ].map(([color, label]) => (
            <span key={label} className='inline-flex items-center gap-1'>
              <span
                className='size-2.5 rounded-full'
                style={{ background: color }}
              />
              {label}
            </span>
          ))}
        </div>
        <div className='inline-flex overflow-hidden rounded-full border border-stone-200 bg-white/90 shadow-sm backdrop-blur'>
          <button
            type='button'
            aria-label={t('zoomOut')}
            title={t('zoomOut')}
            onClick={() =>
              setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))
            }
            className='flex size-10 items-center justify-center text-stone-600 hover:bg-stone-100'>
            <Minus className='size-4' />
          </button>
          <button
            type='button'
            aria-label={t('zoomIn')}
            title={t('zoomIn')}
            onClick={() =>
              setScale((s) => Math.min(1.6, +(s + 0.15).toFixed(2)))
            }
            className='flex size-10 items-center justify-center border-l border-stone-200 text-stone-600 hover:bg-stone-100'>
            <Plus className='size-4' />
          </button>
        </div>
      </div>
    </div>
  )
}
