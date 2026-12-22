'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'

const KEY = 'theme'

const isDark = () => document.documentElement.classList.contains('dark')

// The inline script in app/layout.tsx sets the class before first paint; this
// button only flips it and remembers the choice. Until chosen, the device decides.
// The <html> class is the single source of truth, so read it as a store.
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb)
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  })
  return () => obs.disconnect()
}

export default function ThemeToggle() {
  const { t } = useI18n()
  const dark = useSyncExternalStore(subscribe, isDark, () => false)

  useEffect(() => {
    // Printing (PDF export) is always light: drop the class for the print job.
    let was = false
    const off = () => {
      was = isDark()
      document.documentElement.classList.remove('dark')
    }
    const on = () => {
      if (was) document.documentElement.classList.add('dark')
    }
    window.addEventListener('beforeprint', off)
    window.addEventListener('afterprint', on)
    return () => {
      window.removeEventListener('beforeprint', off)
      window.removeEventListener('afterprint', on)
    }
  }, [])

  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem(KEY, next ? 'dark' : 'light')
  }

  const label = dark ? t('themeLight') : t('themeDark')
  return (
    <button
      type='button'
      onClick={toggle}
      aria-label={label}
      title={label}
      className='inline-flex size-9 items-center justify-center rounded-full border border-stone-200 bg-white/70 text-stone-600 transition-colors hover:text-amber-700'>
      {dark ? (
        <Sun className='size-4' aria-hidden='true' />
      ) : (
        <Moon className='size-4' aria-hidden='true' />
      )}
    </button>
  )
}
