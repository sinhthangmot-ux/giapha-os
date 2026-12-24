'use server'

import { revalidatePath } from 'next/cache'

import { getServerTranslations } from '@/lib/i18n/server'
import { validateSiteSettings, type SiteSettings } from '@/lib/siteSettings'
import { getIsAdmin, getSupabase } from '@/utils/supabase/queries'

export async function saveSiteSettings(
  input: SiteSettings
): Promise<{ error?: string; success?: boolean }> {
  const [isAdmin, { t }] = await Promise.all([
    getIsAdmin(),
    getServerTranslations()
  ])
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const result = validateSiteSettings(input)
  if ('error' in result) {
    return {
      error: t(
        result.error === 'nameRequired'
          ? 'siteSettingsNameRequired'
          : 'siteSettingsTooLong'
      )
    }
  }
  const v = result.value

  const supabase = await getSupabase()
  const { error } = await supabase.from('site_settings').upsert({
    id: true,
    site_name: v.siteName,
    site_place: v.sitePlace || null,
    about_clan: v.aboutClan || null,
    about_history: v.aboutHistory || null,
    about_notables: v.aboutNotables || null,
    allow_descendant_edit: v.allowDescendantEdit,
    updated_at: new Date().toISOString()
  })
  if (error) {
    console.error('Failed to save site settings:', error)
    return { error: t('siteSettingsSaveError') }
  }

  revalidatePath('/', 'layout')
  return { success: true }
}
