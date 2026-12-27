'use client'

import { useMemo } from 'react'

import FitName from '@/components/FitName'
import { PersonNode } from '@/components/kinship/kinshipTypes'
import { useI18n } from '@/lib/i18n/useI18n'
import { kinshipPath } from '@/utils/kinshipPath'
import { pastelOfPerson } from '@/utils/personColor'

const W = 124
const H = 44
const GAP_X = 20
const GAP_Y = 36
const PAD = 12

// The shortest family tree joining the two people: the chain of links drawn
// with older generations higher up, so cousins show as a "Λ" under their
// shared grandparent. Spouses sit on the same row with a ⚭ link.
export default function KinshipPathTree({
  personA,
  personB,
  persons,
  relationships
}: {
  personA: PersonNode
  personB: PersonNode
  persons: PersonNode[]
  relationships: { type: string; person_a: string; person_b: string }[]
}) {
  const { t } = useI18n()
  const path = useMemo(
    () => kinshipPath(personA.id, personB.id, relationships),
    [personA.id, personB.id, relationships]
  )
  if (!path) return null

  const byId = new Map(persons.map((p) => [p.id, p]))
  const top = Math.min(...path.levels)
  const rows = Math.max(...path.levels) - top
  const width = path.ids.length * (W + GAP_X) - GAP_X + PAD * 2
  const height = (rows + 1) * (H + GAP_Y) - GAP_Y + PAD * 2
  const pos = path.ids.map((_, i) => ({
    x: PAD + i * (W + GAP_X),
    y: PAD + (path.levels[i] - top) * (H + GAP_Y)
  }))

  return (
    <section className='mt-4 rounded-2xl border border-stone-200 bg-white/70 p-4'>
      <h3 className='mb-2 text-base font-semibold'>{t('kinshipPathTitle')}</h3>
      <div className='overflow-x-auto'>
        <div className='relative' style={{ width, height }}>
          <svg
            width={width}
            height={height}
            className='pointer-events-none absolute inset-0'
            aria-hidden='true'>
            {path.ids.slice(1).map((id, k) => {
              const i = k + 1
              const a = pos[i - 1]
              const b = pos[i]
              const spouse = path.steps[i] === 'spouse'
              const x1 = a.x + W
              const x2 = b.x
              const y1 = a.y + H / 2
              const y2 = b.y + H / 2
              const mid = (x1 + x2) / 2
              return (
                <path
                  key={id}
                  d={`M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`}
                  fill='none'
                  stroke={pastelOfPerson(byId.get(id)).edge}
                  strokeWidth={2.5}
                  strokeDasharray={spouse ? '5 4' : undefined}
                  strokeLinecap='round'
                />
              )
            })}
          </svg>
          {path.ids.map((id, i) => {
            const p = byId.get(id)
            if (!p) return null
            const { fill, edge } = pastelOfPerson(p)
            return (
              <div
                key={id}
                className='absolute flex flex-col justify-center rounded-xl border-2 px-2 text-left'
                style={{
                  left: pos[i].x,
                  top: pos[i].y,
                  width: W,
                  height: H,
                  borderColor: edge,
                  background: fill,
                  color: '#292524'
                }}>
                <span className='truncate text-sm leading-tight font-semibold'>
                  <FitName
                    prefix={path.steps[i] === 'spouse' ? '⚭ ' : ''}
                    name={p.full_name}
                  />
                </span>
                <span className='truncate text-xs leading-tight opacity-70'>
                  {p.birth_year ?? ''}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
