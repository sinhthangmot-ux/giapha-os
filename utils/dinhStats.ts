import type { StatsPerson } from '@/utils/familyStats'

export interface DinhStats {
  /** Living sons of the clan: male, born into it (not a son-in-law). */
  dinh: number
  /** Of those, the ones marked "vào họ". */
  joined: number
  notJoined: { id: string; name: string }[]
  /** Joined đinh per generation, ascending; generation unknown goes last as 0. */
  byGeneration: { gen: number; count: number }[]
}

export function computeDinhStats(persons: StatsPerson[]): DinhStats {
  const living = persons.filter(
    (p) => p.gender === 'male' && !p.is_in_law && !p.is_deceased
  )
  const byGen = new Map<number, number>()
  const notJoined: DinhStats['notJoined'] = []
  let joined = 0
  for (const p of living) {
    if (p.joined_clan) {
      joined++
      const g = p.generation ?? 0
      byGen.set(g, (byGen.get(g) ?? 0) + 1)
    } else notJoined.push({ id: p.id, name: p.full_name })
  }
  return {
    dinh: living.length,
    joined,
    notJoined,
    byGeneration: [...byGen]
      .map(([gen, count]) => ({ gen, count }))
      .sort((a, b) => (a.gen || 1e9) - (b.gen || 1e9))
  }
}

/** Equal share per joined đinh, rounded down to a whole đồng. */
export function shareOf(total: number, joined: number): number {
  return joined > 0 && total > 0 ? Math.floor(total / joined) : 0
}
