/** The gender a spouse is suggested by default; null when it cannot be told. */
export function spouseGender(gender: string): 'male' | 'female' | null {
  if (gender === 'male') return 'female'
  if (gender === 'female') return 'male'
  return null
}

/**
 * Keeps the people of the wanted gender. If that leaves nobody, the full list
 * is returned instead, so typing a name still finds a same-gender or
 * unspecified-gender spouse; `narrowed` says whether the filter applied.
 */
export function preferGender<T extends { gender: string }>(
  people: T[],
  wanted: 'male' | 'female' | null
): { list: T[]; narrowed: boolean } {
  if (!wanted) return { list: people, narrowed: false }
  const only = people.filter((p) => p.gender === wanted)
  return only.length > 0
    ? { list: only, narrowed: true }
    : { list: people, narrowed: false }
}
