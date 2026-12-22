import type { Metadata } from 'next'

import { getServerTranslations } from '@/lib/i18n/server'
import { getSiteSettings } from '@/utils/supabase/siteSettings'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()

  return { title: t('clanPageTitle') }
}

export default async function ClanPage() {
  const [{ t }, s] = await Promise.all([
    getServerTranslations(),
    getSiteSettings()
  ])
  const sections = [
    { title: t('clanIntro'), text: s.aboutClan },
    { title: t('clanHistory'), text: s.aboutHistory },
    { title: t('clanNotables'), text: s.aboutNotables }
  ]

  return (
    <main className='relative flex w-full flex-1 flex-col overflow-auto bg-stone-50/50 pt-5'>
      <div className='relative z-10 mx-auto w-full max-w-3xl space-y-5 px-4 pb-5 sm:px-4 lg:px-5'>
        <h1 className='title'>
          {s.siteName}
          {s.sitePlace && ` – ${s.sitePlace}`}
        </h1>
        {sections.map(({ title, text }) => (
          <section key={title} className='card-feature'>
            <h2 className='mb-2 font-serif text-xl font-semibold text-stone-800'>
              {title}
            </h2>
            {/* Plain text (React escapes it); line breaks kept by whitespace-pre-line. */}
            <p className='whitespace-pre-line text-stone-700'>
              {text || t('clanEmpty')}
            </p>
          </section>
        ))}
      </div>
    </main>
  )
}
