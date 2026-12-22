'use client'

import { CalendarDays, GitMerge, Home, Images, Network } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'

// Phone-only tab bar (hidden from md up, where the header menu is enough).
export default function BottomNav() {
  const { t } = useI18n()
  const pathname = usePathname()

  // globals.css pads the body so the last content is not hidden behind the bar
  useEffect(() => {
    document.body.classList.add('has-bottom-nav')
    return () => document.body.classList.remove('has-bottom-nav')
  }, [])

  const tabs = [
    { href: '/dashboard', icon: Home, label: t('navHome'), exact: true },
    { href: '/dashboard/members', icon: Network, label: t('familyTree') },
    { href: '/dashboard/events', icon: CalendarDays, label: t('navEvents') },
    { href: '/dashboard/gallery', icon: Images, label: t('navGallery') },
    { href: '/dashboard/kinship', icon: GitMerge, label: t('navKinship') }
  ]

  return (
    <nav
      aria-label={t('mainNavigation')}
      className='safe-bottom fixed inset-x-0 bottom-0 z-30 transform-gpu border-t border-stone-200 bg-surface/95 backdrop-blur-xl will-change-transform md:hidden print:hidden'>
      <ul className='mx-auto grid max-w-lg grid-cols-5'>
        {tabs.map(({ href, icon: Icon, label, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
                  active ? 'text-leaf' : 'text-stone-500'
                }`}>
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-mint' : ''
                  }`}>
                  <Icon className='size-5' aria-hidden='true' />
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
