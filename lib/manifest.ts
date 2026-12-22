import type { MetadataRoute } from 'next'

import config from '@/app/config'
import { messages } from '@/lib/i18n/messages'

// app/manifest.ts is a metadata route, served at this fixed URL.
export const MANIFEST_PATH = '/manifest.webmanifest'

// Design tokens (DESIGN.md): primary deep stone for the browser chrome, neutral
// limestone for the splash background.
export const MANIFEST_THEME_COLOR = '#9b2a1c'
export const MANIFEST_BACKGROUND_COLOR = '#fbf6ea'
export const APPLE_TOUCH_ICON = '/apple-touch-icon.png'

export const MANIFEST_ICONS: MetadataRoute.Manifest['icons'] = [
  {
    src: '/android-chrome-192x192.png',
    sizes: '192x192',
    type: 'image/png',
    purpose: 'any'
  },
  {
    src: '/android-chrome-512x512.png',
    sizes: '512x512',
    type: 'image/png',
    purpose: 'any'
  },
  {
    src: '/icon-maskable-512.png',
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable'
  }
]

/**
 * Web app manifest: lets a phone install the app on its home screen with the
 * family's site name instead of a blank label. No service worker, so the app
 * still needs a connection. Installed from the browser menu ("Add to Home Screen"), not an app store.
 */
export function buildWebManifest(
  siteName: string = config.siteName,
  shortName: string = config.shortName
): MetadataRoute.Manifest {
  return {
    id: '/',
    name: siteName,
    short_name: shortName,
    description: messages.vi.landingDescription,
    lang: 'vi',
    dir: 'ltr',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: MANIFEST_BACKGROUND_COLOR,
    theme_color: MANIFEST_THEME_COLOR,
    icons: MANIFEST_ICONS,
    shortcuts: [
      { name: 'Cây gia phả', url: '/dashboard/members' },
      { name: 'Sự kiện', url: '/dashboard/events' },
      { name: 'Ảnh', url: '/dashboard/gallery' }
    ]
  }
}
