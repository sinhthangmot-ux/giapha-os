import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import SiteSettingsForm from '@/components/SiteSettingsForm'
import { getServerTranslations } from '@/lib/i18n/server'
import { getProfile } from '@/utils/supabase/queries'
import { getSiteSettings } from '@/utils/supabase/siteSettings'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()

  return { title: t('siteSettings') }
}

export default async function SiteSettingsPage() {
  const [{ t }, profile, settings] = await Promise.all([
    getServerTranslations(),
    getProfile(),
    getSiteSettings()
  ])

  if (profile?.role !== 'admin' || !profile.is_active) {
    redirect('/dashboard')
  }

  return (
    <main className='relative flex w-full flex-1 flex-col overflow-auto bg-stone-50/50 pt-5'>
      <div className='relative z-10 mx-auto w-full max-w-7xl px-4 pb-5 sm:px-4 lg:px-5'>
        <div className='mb-5'>
          <h1 className='title'>{t('siteSettings')}</h1>
          <p className='mt-2 max-w-2xl text-sm text-stone-500'>
            {t('siteSettingsDescription')}
          </p>
        </div>
        <SiteSettingsForm initial={settings} />
      </div>
    </main>
  )
}
