import { inLawOf } from '@/utils/styleHelpers'

// One colour per kind of person, shared by the mind map and the kinship path:
// sons indigo, daughters pink, con dâu violet, con rể teal.
export const SON = '#2563eb'
export const DAUGHTER = '#db2777'
export const DAU = '#7c3aed'
export const RE = '#0d9488'
export const OTHER = '#78716c'

export function colorOfPerson(
  p: { gender: string; is_in_law: boolean } | undefined
): string {
  if (!p) return OTHER
  const inLaw = inLawOf(p.gender, 0, p.is_in_law)
  if (inLaw === 'dau') return DAU
  if (inLaw === 're') return RE
  return p.gender === 'male' ? SON : p.gender === 'female' ? DAUGHTER : OTHER
}

// Soft versions of the same four colours for filled boxes (mind map, tree):
// [fill, edge]. Text on them stays dark.
const PASTEL = {
  son: ['#bfdbfe', '#60a5fa'],
  daughter: ['#fbcfe8', '#f472b6'],
  dau: ['#ddd6fe', '#a78bfa'],
  re: ['#99f6e4', '#2dd4bf'],
  other: ['#e7e5e4', '#a8a29e']
} as const

export function pastelOfPerson(
  p: { gender: string; is_in_law: boolean } | undefined
): { fill: string; edge: string } {
  const deep = colorOfPerson(p)
  const key =
    deep === DAU
      ? 'dau'
      : deep === RE
        ? 're'
        : deep === SON
          ? 'son'
          : deep === DAUGHTER
            ? 'daughter'
            : 'other'
  const [fill, edge] = PASTEL[key]
  return { fill, edge }
}
