export type InLaw = 'dau' | 're'

/** A spouse drawn next to a descendant is a daughter- or son-in-law. */
export function inLawOf(
  gender: string,
  level: number,
  flagged = false
): InLaw | undefined {
  if (level < 1 && !flagged) return undefined
  if (gender === 'female') return 'dau'
  if (gender === 'male') return 're'
  return undefined
}

export function getAvatarBg(gender: string, inLaw?: InLaw) {
  if (inLaw === 'dau') return 'bg-linear-to-br from-violet-400 to-violet-600'
  if (inLaw === 're') return 'bg-linear-to-br from-teal-500 to-teal-700'
  if (gender === 'male') return 'bg-linear-to-br from-indigo-500 to-indigo-700'
  if (gender === 'female') return 'bg-linear-to-br from-pink-300 to-pink-500'
  return 'bg-linear-to-br from-stone-400 to-stone-500'
}
