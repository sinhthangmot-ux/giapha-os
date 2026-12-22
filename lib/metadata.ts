import type { Metadata } from 'next'

import config from '@/app/config'
import type { Locale } from '@/lib/i18n/messages'
import { APPLE_TOUCH_ICON, MANIFEST_PATH } from '@/lib/manifest'

const ogImage = (alt: string) => ({
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt
})

/**
 * Title, description, canonical URL and Open Graph / Twitter tags of a public
 * page. `title` omitted = the site name; `path` omitted = no canonical URL
 * (the root layout's defaults).
 */
export function publicPageMetadata({
  title,
  description,
  path,
  locale,
  siteName = config.siteName
}: {
  title?: string
  description: string
  path?: string
  locale: Locale
  /** Saved site name; the env value until an administrator saves one. */
  siteName?: string
}): Metadata {
  const fullTitle = title ? `${title} | ${siteName}` : siteName
  return {
    ...(title ? { title } : {}),
    description,
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: {
      type: 'website',
      siteName,
      title: fullTitle,
      description,
      ...(path ? { url: path } : {}),
      locale: locale === 'en' ? 'en_US' : 'vi_VN',
      images: [ogImage(siteName)]
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [ogImage(siteName).url]
    }
  }
}

/**
 * Metadata shared by every page: the site URL, the default title, the web app
 * manifest and the iOS home-screen icon. Pages merge their own metadata on top.
 */
export function rootMetadata({
  description,
  locale,
  siteName = config.siteName,
  shortName = config.shortName
}: {
  description: string
  locale: Locale
  siteName?: string
  shortName?: string
}): Metadata {
  return {
    metadataBase: new URL(config.siteUrl),
    applicationName: siteName,
    title: { default: siteName, template: `%s | ${siteName}` },
    manifest: MANIFEST_PATH,
    icons: { apple: APPLE_TOUCH_ICON },
    appleWebApp: {
      capable: true,
      title: shortName,
      statusBarStyle: 'default'
    },
    ...publicPageMetadata({ description, locale, siteName })
  }
}
