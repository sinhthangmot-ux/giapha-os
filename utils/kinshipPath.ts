// Shortest chain of family links between two people, for drawing "how are
// these two connected". Each step goes to a parent, a child or a spouse.
interface Edge {
  type: string
  person_a: string
  person_b: string
}

export type PathStep = 'up' | 'down' | 'spouse'

export interface KinshipPath {
  ids: string[]
  /** How the path got to ids[i] from ids[i - 1]; [0] is 'start'. */
  steps: ('start' | PathStep)[]
  /** Generation offset of each person (0 for the first, -1 per step up). */
  levels: number[]
}

export function kinshipPath(
  fromId: string,
  toId: string,
  relationships: Edge[]
): KinshipPath | null {
  if (fromId === toId) return null
  const next = new Map<string, { id: string; step: PathStep }[]>()
  const add = (a: string, id: string, step: PathStep) =>
    next.set(a, [...(next.get(a) ?? []), { id, step }])
  for (const r of relationships) {
    if (r.type === 'marriage') {
      add(r.person_a, r.person_b, 'spouse')
      add(r.person_b, r.person_a, 'spouse')
    } else if (r.type === 'biological_child' || r.type === 'adopted_child') {
      add(r.person_a, r.person_b, 'down') // a is the parent of b
      add(r.person_b, r.person_a, 'up')
    }
  }

  const from = new Map<string, { prev: string; step: PathStep }>()
  const queue = [fromId]
  const seen = new Set([fromId])
  while (queue.length > 0 && !seen.has(toId)) {
    const cur = queue.shift()!
    for (const { id, step } of next.get(cur) ?? []) {
      if (seen.has(id)) continue
      seen.add(id)
      from.set(id, { prev: cur, step })
      queue.push(id)
    }
  }
  if (!seen.has(toId)) return null

  const ids: string[] = [toId]
  const steps: PathStep[] = []
  for (let cur = toId; cur !== fromId;) {
    const { prev, step } = from.get(cur)!
    steps.unshift(step)
    ids.unshift(prev)
    cur = prev
  }
  const levels = [0]
  steps.forEach((s, i) =>
    levels.push(levels[i] + (s === 'up' ? -1 : s === 'down' ? 1 : 0))
  )
  return { ids, steps: ['start', ...steps], levels }
}
