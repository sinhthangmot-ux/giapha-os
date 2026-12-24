export const NAME_MAX = 100
export const TEXT_MAX = 8000

export interface SiteSettings {
  siteName: string
  sitePlace: string
  aboutClan: string
  aboutHistory: string
  aboutNotables: string
  /** Members may edit the info of their own descendants (admin option). */
  allowDescendantEdit: boolean
}

export interface SiteSettingsRow {
  site_name?: string | null
  site_place?: string | null
  about_clan?: string | null
  about_history?: string | null
  about_notables?: string | null
  allow_descendant_edit?: boolean | null
}

// "Vũ Đại Tộc Làng Phú Mỹ" -> name + place; other names have no place.
export function splitSiteName(full: string): { name: string; place: string } {
  const match = full.match(/^(.+?)\s+(Làng\s.+)$/)
  return match ? { name: match[1], place: match[2] } : { name: full, place: '' }
}

// Saved values win; a missing table/row or empty field falls back to the
// defaults (config), so nothing breaks before the migration is applied.
export function resolveSiteSettings(
  row: SiteSettingsRow | null | undefined,
  defaultFullName: string
): SiteSettings {
  const d = splitSiteName(defaultFullName)
  const name = row?.site_name?.trim()
  return {
    siteName: name || d.name,
    // An explicitly saved name with an empty place means "no place".
    sitePlace: name ? (row?.site_place?.trim() ?? '') : d.place,
    aboutClan: row?.about_clan ?? '',
    aboutHistory: row?.about_history ?? '',
    aboutNotables: row?.about_notables ?? '',
    allowDescendantEdit: row?.allow_descendant_edit === true
  }
}

export type SiteSettingsError = 'nameRequired' | 'tooLong'

// Trims and validates the form values; the limits match the table's CHECKs.
export function validateSiteSettings(
  input: SiteSettings
): { value: SiteSettings } | { error: SiteSettingsError } {
  const value: SiteSettings = {
    siteName: input.siteName.trim(),
    sitePlace: input.sitePlace.trim(),
    aboutClan: input.aboutClan.trim(),
    aboutHistory: input.aboutHistory.trim(),
    aboutNotables: input.aboutNotables.trim(),
    allowDescendantEdit: input.allowDescendantEdit === true
  }
  if (!value.siteName) return { error: 'nameRequired' }
  if (
    value.siteName.length > NAME_MAX ||
    value.sitePlace.length > NAME_MAX ||
    value.aboutClan.length > TEXT_MAX ||
    value.aboutHistory.length > TEXT_MAX ||
    value.aboutNotables.length > TEXT_MAX
  ) {
    return { error: 'tooLong' }
  }
  return { value }
}
