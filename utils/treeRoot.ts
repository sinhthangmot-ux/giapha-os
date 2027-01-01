import { Person, Relationship } from '@/types'

import { compareBirth } from './compareBirth'

type RootPerson = Pick<Person, 'id' | 'generation' | 'is_in_law' | 'birth_year'>
type RootRelationship = Pick<Relationship, 'type' | 'person_b'>

// Earliest birth year first; people without a birth year go last (stable).
function earliest<T extends RootPerson>(people: T[]): T | undefined {
  let best: T | undefined
  for (const p of people) {
    if (!best || (p.birth_year ?? Infinity) < (best.birth_year ?? Infinity)) {
      best = p
    }
  }
  return best
}

/**
 * Picks the person the tree opens on when no root is chosen: among people
 * who are nobody's child, prefer generation 1 (not married in), then any
 * blood-line person, then anyone; earliest birth year breaks ties.
 */
export function pickDefaultRootId(
  persons: RootPerson[],
  relationships: RootRelationship[]
): string | undefined {
  const childIds = new Set(
    relationships
      .filter(
        (r) => r.type === 'biological_child' || r.type === 'adopted_child'
      )
      .map((r) => r.person_b)
  )
  const roots = persons.filter((p) => !childIds.has(p.id))
  const blood = roots.filter((p) => !p.is_in_law)
  const pick =
    earliest(blood.filter((p) => p.generation === 1)) ??
    earliest(blood) ??
    earliest(roots)
  return pick?.id ?? persons[0]?.id
}

/**
 * The root to show: the chosen one while that person still exists (it may be
 * stale after a merge or delete, from storage or a shared link), otherwise
 * the default; null when neither exists.
 */
export function resolveRootId(
  rootId: string | null | undefined,
  personsMap: ReadonlyMap<string, unknown>,
  defaultRootId: string | null | undefined
): string | null {
  if (rootId && personsMap.has(rootId)) return rootId
  if (defaultRootId && personsMap.has(defaultRootId)) return defaultRootId
  return null
}

export const ROOT_STORAGE_KEY = 'members_rootId'

/**
 * Remembers the root the user picked in the root selector. Only a deliberate
 * pick is saved: a root from a shared `?rootId=` link must not replace it.
 */
export function saveChosenRoot(
  storage: Pick<Storage, 'setItem'> | undefined,
  id: string
) {
  try {
    storage?.setItem(ROOT_STORAGE_KEY, id)
  } catch (e) {
    console.warn('Failed to write to localStorage:', e)
  }
}

/**
 * What to do with the root saved by `saveChosenRoot` when the members page
 * shows the tree: restore it only when neither the URL nor the current state
 * names a root, so a shared `?rootId=` link still wins. Runs on every client
 * navigation, not only on the first render. A saved root that is no longer in
 * the family is forgotten.
 */
export function savedRootAction(
  urlRootId: string | null,
  currentRootId: string | null,
  savedRootId: string | null,
  exists: (id: string) => boolean
): { restore: string } | { forget: true } | null {
  if (urlRootId || currentRootId || !savedRootId) return null
  return exists(savedRootId) ? { restore: savedRootId } : { forget: true }
}

/**
 * Where the Up and Down buttons lead from the current root. Up is the father
 * (or the mother when no father is recorded). Down goes back the way the user
 * came up, else towards the viewer, else to the eldest child who has children.
 */
export function rootSteps(
  currentId: string,
  personsMap: ReadonlyMap<string, Person>,
  relationships: Pick<Relationship, 'type' | 'person_a' | 'person_b'>[],
  trail: string[] = [],
  viewerId?: string | null
): { up: string | null; down: string | null } {
  const parents = new Map<string, Person[]>()
  const children = new Map<string, Person[]>()
  const add = (map: Map<string, Person[]>, key: string, person: Person) => {
    const list = map.get(key)
    if (list) list.push(person)
    else map.set(key, [person])
  }
  for (const r of relationships) {
    if (r.type === 'marriage') continue
    const parent = personsMap.get(r.person_a)
    const child = personsMap.get(r.person_b)
    if (!parent || !child) continue
    add(parents, child.id, parent)
    add(children, parent.id, child)
  }

  const above = parents.get(currentId) ?? []
  const up = above.find((p) => p.gender === 'male') ?? above[0]

  const kids = [...(children.get(currentId) ?? [])].sort(compareBirth)
  const viewerLine = new Set<string>(viewerId ? [viewerId] : [])
  // A Set also visits what is added while looping, and never twice.
  for (const id of viewerLine) {
    for (const p of parents.get(id) ?? []) viewerLine.add(p.id)
  }
  const down =
    kids.find((k) => k.id === trail.at(-1)) ??
    kids.find((k) => viewerLine.has(k.id)) ??
    kids.find((k) => children.has(k.id)) ??
    kids[0]

  return { up: up?.id ?? null, down: down?.id ?? null }
}
