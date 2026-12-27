import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import ProfileForm from '@/components/ProfileForm'
import { getServerTranslations } from '@/lib/i18n/server'
import { getProfile, getSupabase } from '@/utils/supabase/queries'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return { title: t('myProfile') }
}

export default async function ProfilePage() {
  const [{ t }, profile] = await Promise.all([
    getServerTranslations(),
    getProfile()
  ])
  if (!profile) redirect('/login')

  const supabase = await getSupabase()
  const { data: persons } = await supabase
    .from('persons')
    .select('id, full_name, birth_year')
    .order('full_name')

  return (
    <main className='relative flex w-full flex-1 flex-col overflow-auto bg-stone-50/50 pt-5'>
      <div className='mx-auto w-full max-w-xl px-4 pb-5 sm:px-4'>
        <h1 className='title'>{t('myProfile')}</h1>
        <p className='mt-2 mb-4 text-sm text-stone-500'>
          {t('myProfileDescription')}
        </p>
        <ProfileForm
          initialName={profile.display_name ?? ''}
          initialPersonId={
            profile.requested_person_id ?? profile.person_id ?? null
          }
          approvedPersonId={profile.person_id ?? null}
          isAdmin={profile.role === 'admin'}
          persons={persons ?? []}
        />
      </div>
    </main>
  )
}
