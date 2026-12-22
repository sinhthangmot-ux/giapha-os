import { getServerTranslations } from '@/lib/i18n/server'
import { publicPageMetadata } from '@/lib/metadata'
import { getSiteIdentity } from '@/utils/supabase/siteSettings'

export async function generateMetadata() {
  const [{ t, locale }, { fullName }] = await Promise.all([
    getServerTranslations(),
    getSiteIdentity()
  ])
  return publicPageMetadata({
    title: t('login'),
    description: t('loginDescription'),
    path: '/login',
    locale,
    siteName: fullName
  })
}

export default function LoginLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return children
}
