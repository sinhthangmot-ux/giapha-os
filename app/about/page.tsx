import AboutContent from '@/components/AboutContent'
import { getSiteSettings } from '@/utils/supabase/siteSettings'

export default async function AboutPage() {
  const { siteName, sitePlace } = await getSiteSettings()
  return (
    <AboutContent
      siteName={sitePlace ? `${siteName} ${sitePlace}` : siteName}
    />
  )
}
