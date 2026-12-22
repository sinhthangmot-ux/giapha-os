// Which person a tree opens on so the viewer sees five generations: one above
// them and three below. If they have fewer than three generations below, the
// window moves up by the shortfall (another ancestor) to still show five.
interface Person {
  id: string
  gender: string
}
interface Link {
  type: string
  person_a: string
  person_b: string
}

const isChildLink = (r: Link) =>
  r.type === 'biological_child' || r.type === 'adopted_child'

export function windowRootId(
  viewerId: string | null | undefined,
  persons: Person[],
  relationships: Link[],
  above = 1,
  below = 3
): string | null {
  if (!viewerId) return null
  const genderOf = new Map(persons.map((p) => [p.id, p.gender]))
  if (!genderOf.has(viewerId)) return null

  const parents = new Map<string, string[]>()
  const children = new Map<string, string[]>()
  const spouses = new Map<string, string[]>()
  for (const r of relationships) {
    if (isChildLink(r)) {
      parents.set(r.person_b, [...(parents.get(r.person_b) ?? []), r.person_a])
      children.set(r.person_a, [
        ...(children.get(r.person_a) ?? []),
        r.person_b
      ])
    } else if (r.type === 'marriage') {
      spouses.set(r.person_a, [...(spouses.get(r.person_a) ?? []), r.person_b])
      spouses.set(r.person_b, [...(spouses.get(r.person_b) ?? []), r.person_a])
    }
  }

  // A married-in person has no parents here: anchor on their spouse's side.
  let anchor = viewerId
  if (!parents.has(anchor)) {
    const sp = (spouses.get(anchor) ?? []).find((s) => parents.has(s))
    if (sp) anchor = sp
  }

  const depthBelow = (id: string, seen: ReadonlySet<string>): number => {
    const next = new Set(seen).add(id)
    let best = 0
    for (const c of children.get(id) ?? []) {
      if (!next.has(c)) best = Math.max(best, 1 + depthBelow(c, next))
    }
    return best
  }
  const depth = Math.min(depthBelow(anchor, new Set()), below)
  const steps = above + (below - depth)

  // Walk up preferring the father, else the first parent.
  let current = anchor
  const seen = new Set([current])
  for (let i = 0; i < steps; i++) {
    const ps = (parents.get(current) ?? []).filter((p) => !seen.has(p))
    if (ps.length === 0) break
    current = ps.find((p) => genderOf.get(p) === 'male') ?? ps[0]
    seen.add(current)
  }
  return current
}
