interface PersonLite {
  id: string
  gender: string
}
interface RelLite {
  type: string
  person_a: string
  person_b: string
}

/**
 * Descendants shown in a member's profile: children (own or adopted), then
 * every generation below a son (the male line, cháu nội), but only one level
 * below a daughter (cháu ngoại). Spouses and step relatives are not counted.
 */
export function countDescendants(
  personId: string,
  persons: PersonLite[],
  relationships: RelLite[]
): number {
  const genderOf = new Map(persons.map((p) => [p.id, p.gender]))
  const childrenOf = new Map<string, string[]>()
  for (const r of relationships) {
    if (r.type !== 'biological_child' && r.type !== 'adopted_child') continue
    const list = childrenOf.get(r.person_a)
    if (list) list.push(r.person_b)
    else childrenOf.set(r.person_a, [r.person_b])
  }

  const seen = new Set<string>([personId])
  const walk = (id: string): number => {
    let total = 0
    for (const child of childrenOf.get(id) ?? []) {
      if (seen.has(child)) continue
      seen.add(child)
      total += 1
      if (genderOf.get(child) === 'male') {
        total += walk(child)
      } else {
        // Daughter: her own children count, theirs do not.
        for (const grand of childrenOf.get(child) ?? []) {
          if (!seen.has(grand)) {
            seen.add(grand)
            total += 1
          }
        }
      }
    }
    return total
  }
  return walk(personId)
}
