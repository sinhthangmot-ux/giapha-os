/** Alive or deceased, as the avatar ring shows it. */
interface LifeStatus {
  is_deceased?: boolean | null
  death_year?: number | null
}

export function isDeceasedPerson(p: LifeStatus): boolean {
  return !!p.is_deceased || !!p.death_year
}

/** Ring colour around an avatar: logo green while alive, grey once deceased. */
export function avatarRing(p: LifeStatus): string {
  return isDeceasedPerson(p)
    ? 'ring-[3px] ring-gray-600'
    : 'ring-2 ring-[#3ecf7e]'
}

/** The same colours as a border, for the large avatar of the member profile. */
export function avatarBorder(p: LifeStatus): string {
  return isDeceasedPerson(p) ? 'border-gray-600' : 'border-[#3ecf7e]'
}

/** The same colours as SVG strokes, for the bubble view. */
export function avatarStroke(p: LifeStatus): string {
  return isDeceasedPerson(p) ? '#4b5563' : '#3ecf7e'
}

/** Stroke width of the bubble ring: thicker for the deceased. */
export function avatarStrokeWidth(p: LifeStatus): number {
  return isDeceasedPerson(p) ? 4.5 : 3
}
