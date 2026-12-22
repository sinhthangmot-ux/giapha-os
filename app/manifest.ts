import type { MetadataRoute } from 'next'

import { buildWebManifest } from '@/lib/manifest'
import { getSiteIdentity } from '@/utils/supabase/siteSettings'

// Read SITE_NAME / APP_URL at request time: a Docker image is built without them.
export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { fullName, shortName } = await getSiteIdentity()
  return buildWebManifest(fullName, shortName)
}
