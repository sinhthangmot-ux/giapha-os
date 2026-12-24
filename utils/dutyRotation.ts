export interface DinhLite {
  id: string
  full_name: string
  generation: number | null
  birth_year: number | null
}

export interface DutyLite {
  person_id: string
  cycle: number
}

const last = (n: number | null) => n ?? Number.MAX_SAFE_INTEGER

/**
 * Who may still be given a duty. A cycle is one round through all joined men:
 * those who already have a duty in the current cycle are hidden, and once
 * everyone has had a turn a new cycle starts with all of them again. Ordered
 * by generation, then birth year, then name.
 */
export function rotation(
  dinh: DinhLite[],
  duties: DutyLite[]
): { cycle: number; candidates: DinhLite[] } {
  let cycle = Math.max(1, ...duties.map((d) => d.cycle))
  const taken = (c: number) =>
    new Set(duties.filter((d) => d.cycle === c).map((d) => d.person_id))
  let candidates = dinh.filter((p) => !taken(cycle).has(p.id))
  if (candidates.length === 0 && dinh.length > 0) {
    cycle += 1
    candidates = dinh
  }
  return {
    cycle,
    candidates: [...candidates].sort(
      (a, b) =>
        last(a.generation) - last(b.generation) ||
        last(a.birth_year) - last(b.birth_year) ||
        a.full_name.localeCompare(b.full_name, 'vi')
    )
  }
}

/**
 * The next `count` men for an event, following the rotation (and starting a
 * new cycle when the current one runs out). Fewer come back when there are
 * fewer joined men than `count`: a man is never picked twice for one event.
 */
export function suggestDuties(
  dinh: DinhLite[],
  duties: DutyLite[],
  count: number,
  alreadyOnEvent: Set<string> = new Set()
): DutyLite[] {
  const all = [...duties]
  const picked: DutyLite[] = []
  for (
    let guard = 0;
    picked.length < count && guard < dinh.length * 2;
    guard++
  ) {
    const { cycle, candidates } = rotation(dinh, all)
    const next = candidates.find((p) => !alreadyOnEvent.has(p.id))
    if (!next) break
    const duty = { person_id: next.id, cycle }
    all.push(duty)
    picked.push(duty)
    alreadyOnEvent.add(next.id)
  }
  return picked
}
