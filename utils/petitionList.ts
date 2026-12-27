import type { Gender } from '@/types'

import { compareBirth } from './compareBirth'
import { compareSpouses } from './treeHelpers'

export interface PetitionPerson {
  id: string
  full_name: string
  gender: Gender
  is_deceased: boolean
  birth_order: number | null
  birth_year: number | null
  birth_month: number | null
  birth_day: number | null
}

interface RelRow {
  id: string
  type: string
  person_a: string
  person_b: string
  created_at?: string | null
}

/**
 * Son/daughter of the family, either of them by seniority alone (blood), or
 * someone who married in (wife/husband).
 */
export type PetitionRole = 'blood' | 'male' | 'female' | 'wife' | 'husband'

export interface PetitionSection {
  /** 0 = the person's own spouse, 1 = children, 2 = grandchildren, … */
  depth: number
  /** From grandchildren down: only sons in between (nội), or not (ngoại). */
  side: 'inner' | 'outer' | null
  groups: { role: PetitionRole; names: string[] }[]
}

const ROLES: PetitionRole[] = ['male', 'wife', 'female', 'husband']
const DEEP_ROLES: PetitionRole[] = [
  'blood',
  'male',
  'female',
  'husband',
  'wife'
]

/**
 * The living family of one person, laid out the way it is written into a
 * petition (sớ): spouse, children with their spouses, then every generation
 * below split into nội and ngoại. The dead are left out, but their own
 * children and living spouses are kept.
 */
export function petitionList<P extends PetitionPerson>(
  rootId: string,
  persons: P[],
  relationships: RelRow[]
): PetitionSection[] {
  const byId = new Map(persons.map((p) => [p.id, p]))
  const childrenOf = new Map<string, P[]>()
  const spousesOf = new Map<
    string,
    { person: P; createdAt: string; relId: string }[]
  >()
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key)
    if (list) list.push(value)
    else map.set(key, [value])
  }
  for (const r of relationships) {
    const a = byId.get(r.person_a)
    const b = byId.get(r.person_b)
    if (!a || !b) continue
    if (r.type === 'marriage') {
      const row = { createdAt: r.created_at ?? '', relId: r.id }
      push(spousesOf, a.id, { person: b, ...row })
      push(spousesOf, b.id, { person: a, ...row })
    } else push(childrenOf, a.id, b)
  }

  // Everyone below the root first, so a descendant who married another
  // descendant is listed once, by blood and not as an in-law.
  const seen = new Set([rootId])
  const levels: { person: P; inner: boolean }[][] = []
  const root = byId.get(rootId)
  let level = root ? [{ person: root, inner: true }] : []
  while (level.length > 0) {
    levels.push(level)
    const next: typeof level = []
    for (const { person, inner } of level) {
      const kids = [...(childrenOf.get(person.id) ?? [])].sort(compareBirth)
      for (const kid of kids) {
        if (seen.has(kid.id)) continue
        seen.add(kid.id)
        // The root's own gender does not matter: a son's child is nội to both
        // grandparents.
        next.push({
          person: kid,
          inner: levels.length === 1 || (inner && person.gender === 'male')
        })
      }
    }
    level = next
  }

  const sections: PetitionSection[] = []
  levels.forEach((members, depth) => {
    for (const side of depth < 2 ? [null] : (['inner', 'outer'] as const)) {
      const names: Record<PetitionRole, string[]> = {
        blood: [],
        male: [],
        female: [],
        wife: [],
        husband: []
      }
      // Ngoại great-grandchildren and below: one list in branch order (the
      // elder parent's children first), sons and daughters together.
      const bySeniority = depth > 2 && side === 'outer'
      for (const { person, inner } of members) {
        if (side && inner !== (side === 'inner')) continue
        if (depth > 0 && !person.is_deceased)
          names[
            bySeniority
              ? 'blood'
              : person.gender === 'female'
                ? 'female'
                : 'male'
          ].push(person.full_name)
        for (const s of [...(spousesOf.get(person.id) ?? [])].sort(
          compareSpouses
        )) {
          if (seen.has(s.person.id)) continue
          seen.add(s.person.id)
          if (!s.person.is_deceased)
            names[person.gender === 'female' ? 'husband' : 'wife'].push(
              s.person.full_name
            )
        }
      }
      const groups = (depth < 2 ? ROLES : DEEP_ROLES)
        .filter((role) => names[role].length > 0)
        .map((role) => ({ role, names: names[role] }))
      if (groups.length > 0) sections.push({ depth, side, groups })
    }
  })
  return sections
}

/** Everyone who has died, one group per generation, the elders first. */
export function deceasedByGeneration<
  P extends PetitionPerson & { generation: number | null }
>(persons: P[]): { generation: number | null; members: P[] }[] {
  const map = new Map<number | null, P[]>()
  for (const p of persons.filter((p) => p.is_deceased).sort(compareBirth))
    map.set(p.generation, [...(map.get(p.generation) ?? []), p])
  return [...map]
    .map(([generation, members]) => ({ generation, members }))
    .sort((a, b) => (a.generation ?? Infinity) - (b.generation ?? Infinity))
}

/** Lines that must stay with a heading, or the whole block moves on. */
const MIN_LINES = 3

/** How many leading groups it takes to put MIN_LINES names under a heading. */
export function leadCount(sizes: number[]): number {
  let lines = 0
  const i = sizes.findIndex((n) => (lines += n) >= MIN_LINES)
  return i < 0 ? sizes.length : i + 1
}

/**
 * Where to start the second column so the taller one is as short as possible.
 */
export function splitColumns(heights: number[]): {
  split: number
  tallest: number
} {
  const total = heights.reduce((a, b) => a + b, 0)
  let best = { split: heights.length, tallest: total }
  let left = 0
  heights.forEach((h, i) => {
    left += h
    const tallest = Math.max(left, total - left)
    if (tallest < best.tallest) best = { split: i + 1, tallest }
  })
  return best
}

/**
 * Print size in points that puts a column of `tallest` em on one A4 page.
 * shortcut: below 7pt it is unreadable, so a huge family takes more pages.
 */
export function printSize(tallest: number): number {
  const usable = 620 // A4 less margins, the heading and some slack, in points
  return Math.round(Math.min(13, Math.max(7, usable / tallest)) * 10) / 10
}
