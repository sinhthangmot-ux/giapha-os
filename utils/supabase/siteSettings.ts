import { cache } from 'react'

import config from '@/app/config'
import {
  resolveSiteSettings,
  type SiteSettings,
  type SiteSettingsRow
} from '@/lib/siteSettings'
import { getSupabase } from '@/utils/supabase/queries'

// Never throws: a missing table (migration not applied), RLS or a network
// error all return the config defaults so no page breaks.
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const supabase = await getSupabase()
    // Two reads: the name and place are public; the clan texts are readable
    // by signed-in members only (a visitor's second read fails and stays empty).
    const [names, about] = await Promise.all([
      supabase
        .from('site_settings')
        .select('site_name, site_place')
        .maybeSingle(),
      supabase
        .from('site_settings')
        .select(
          'about_clan, about_history, about_notables, allow_descendant_edit'
        )
        .maybeSingle()
    ])
    const row = {
      ...(names.error ? {} : names.data),
      ...(about.error ? {} : about.data)
    } as SiteSettingsRow
    return resolveSiteSettings(
      names.error && about.error ? null : row,
      config.siteName
    )
  } catch {
    return resolveSiteSettings(null, config.siteName)
  }
})

// Full name ("Vũ Đại Tộc Làng Phú Mỹ") and the short label for the home screen.
// While nothing is saved the env-based short name is kept.
export async function getSiteIdentity(): Promise<{
  fullName: string
  shortName: string
}> {
  const { siteName, sitePlace } = await getSiteSettings()
  const fullName = `${siteName} ${sitePlace}`.trim()
  return {
    fullName,
    shortName: fullName === config.siteName ? config.shortName : siteName
  }
}
