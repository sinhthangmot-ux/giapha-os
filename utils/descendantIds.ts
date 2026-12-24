interface RelLite {
  type: string
  person_a: string
  person_b: string
}

/**
 * Everyone below `rootId` through child links (own or adopted), at any depth.
 * The same set the database function can_edit_descendant() walks.
 */
export function descendantIds(
  rootId: string,
  relationships: RelLite[]
): Set<string> {
  const childrenOf = new Map<string, string[]>()
  for (const r of relationships) {
    if (r.type !== 'biological_child' && r.type !== 'adopted_child') continue
    const list = childrenOf.get(r.person_a)
    if (list) list.push(r.person_b)
    else childrenOf.set(r.person_a, [r.person_b])
  }
  const found = new Set<string>()
  const queue = [rootId]
  while (queue.length > 0) {
    for (const child of childrenOf.get(queue.pop()!) ?? []) {
      if (child !== rootId && !found.has(child)) {
        found.add(child)
        queue.push(child)
      }
    }
  }
  return found
}
