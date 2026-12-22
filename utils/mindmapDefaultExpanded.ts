// Default open branches of the mind map: root -> viewer chain plus the
// viewer's descendants. Everything else starts folded.
export function viewerExpandedIds(
  childrenOf: Map<string, { id: string }[]>,
  rootId: string,
  viewerIds: string[]
): Set<string> {
  const open = new Set<string>([rootId])
  const kids = (id: string) => childrenOf.get(id) ?? []
  const seen = new Set<string>()
  // Returns true when `target` is at or below `id`; opens the chain on the way back.
  const find = (id: string, target: string): boolean => {
    if (id === target) return true
    if (seen.has(id)) return false
    seen.add(id)
    const hit = kids(id).some((c) => find(c.id, target))
    if (hit) open.add(id)
    return hit
  }
  // A viewer who is a spouse is not a node: use the first id found in the tree.
  const target = viewerIds.find((v) => (seen.clear(), find(rootId, v)))
  if (!target) return open
  const down = (id: string) => {
    if (!kids(id).length || (open.has(id) && id !== target)) return
    open.add(id)
    kids(id).forEach((c) => down(c.id))
  }
  down(target)
  return open
}
