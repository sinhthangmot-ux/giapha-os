import type { Metadata, Viewport } from 'next'
import { Be_Vietnam_Pro, Noto_Serif } from 'next/font/google'

import InstallPrompt from '@/components/InstallPrompt'
import MotionProvider from '@/components/MotionProvider'
import { I18nProvider } from '@/lib/i18n/I18nProvider'
import { getMessages } from '@/lib/i18n/messages'
import { getServerLocale, getServerTranslations } from '@/lib/i18n/server'
import { MANIFEST_THEME_COLOR } from '@/lib/manifest'
import { rootMetadata } from '@/lib/metadata'

import './globals.css'

import { getSiteIdentity } from '@/utils/supabase/siteSettings'

const sans = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-sans-vn'
})
const serif = Noto_Serif({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  variable: '--font-serif-vn'
})

export const viewport: Viewport = {
  // Same stone colour as the web app manifest, for the mobile browser chrome.
  themeColor: MANIFEST_THEME_COLOR,
  // Fill the whole screen on notched phones; pages use env(safe-area-inset-*).
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1
}

export async function generateMetadata(): Promise<Metadata> {
  const [{ t, locale }, { fullName, shortName }] = await Promise.all([
    getServerTranslations(),
    getSiteIdentity()
  ])
  return rootMetadata({
    description: t('landingDescription'),
    locale,
    siteName: fullName,
    shortName
  })
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getServerLocale()

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script
          // Light unless the user chose dark: the device setting is ignored, so nobody
          // gets the dark theme by default. Set before first paint (no flash).
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}`
          }}
        />
      </head>
      <body
        className={`${sans.variable} ${serif.variable} relative font-sans antialiased`}>
        <MotionProvider>
          <I18nProvider initialLocale={locale} messages={getMessages(locale)}>
            {children}
            <InstallPrompt />
          </I18nProvider>
        </MotionProvider>
      </body>
    </html>
  )
}
