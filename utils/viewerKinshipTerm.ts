import type { PersonNode, RelEdge } from '@/components/kinship/kinshipTypes'
import { computeKinship } from '@/utils/kinshipHelpers'

/** What the viewer calls `personId` ("Bác", "Cháu nội"); '' when there is nothing to show. */
export function viewerKinshipTerm(
  viewerId: string | null | undefined,
  personId: string,
  persons: PersonNode[] | undefined,
  relationships: RelEdge[] | undefined
): string {
  if (!viewerId || viewerId === personId || !persons || !relationships) {
    return ''
  }
  const viewer = persons.find((p) => p.id === viewerId)
  const target = persons.find((p) => p.id === personId)
  if (!viewer || !target) return ''
  return computeKinship(viewer, target, persons, relationships)?.aCallsB ?? ''
}

/**
 * The term without the word "họ" ("Chú họ" -> "Chú", "Anh vợ (họ)" -> "Anh vợ"):
 * everyone shown here is already family. "Người trong họ" stays whole.
 */
export function withoutHo(term: string): string {
  if (term === 'Người trong họ') return term
  return term
    .replace(/\s*\(họ\)/gu, '')
    .replace(/\s+họ(?![\p{L}])/gu, '')
    .trim()
}
