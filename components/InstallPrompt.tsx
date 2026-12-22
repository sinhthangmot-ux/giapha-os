'use client'

import { Download, Share, X } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
}

const DISMISS_KEY = 'install-prompt-dismissed'

// "Add to Home Screen" hint. Android/Chrome gets a real install button;
// iOS Safari has no install API, so it gets the two-tap instructions.
const noSubscribe = () => () => {}

function canOffer(): boolean {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return !standalone && !localStorage.getItem(DISMISS_KEY)
}

// iOS 16.4+ Safari and Chrome both add to the home screen from the Share menu
function isIos(): boolean {
  const ua = navigator.userAgent
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  )
}

function isAndroid(): boolean {
  return /android/i.test(navigator.userAgent)
}

export default function InstallPrompt() {
  const { t } = useI18n()
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(false)
  const offer = useSyncExternalStore(noSubscribe, canOffer, () => false)
  const ios = useSyncExternalStore(noSubscribe, isIos, () => false)
  const android = useSyncExternalStore(noSubscribe, isAndroid, () => false)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallEvent)
    }
    // Chrome only fires beforeinstallprompt when a service worker with a fetch handler is registered
    navigator.serviceWorker?.register('/sw.js').catch(() => {})
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (!offer || hidden || (!event && !ios && !android)) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setHidden(true)
  }

  return (
    <div
      role='dialog'
      aria-label={t('installTitle')}
      className='install-prompt safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3 print:hidden'>
      <div className='mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-surface p-4 shadow-soft-hover'>
        <div className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-leaf text-white'>
          {ios ? (
            <Share className='size-5' aria-hidden='true' />
          ) : (
            <Download className='size-5' aria-hidden='true' />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <p className='font-serif text-base font-semibold text-stone-900'>
            {t('installTitle')}
          </p>
          <p className='mt-1 text-sm text-stone-600'>
            {ios
              ? t('installIosSteps')
              : event
                ? t('installDescription')
                : t('installAndroidSteps')}
          </p>
          {event && (
            <button
              type='button'
              onClick={async () => {
                await event.prompt()
                dismiss()
              }}
              className='mt-3 min-h-11 rounded-xl bg-amber-700 px-5 text-sm font-medium text-white'>
              {t('installButton')}
            </button>
          )}
        </div>
        <button
          type='button'
          onClick={dismiss}
          aria-label={t('installDismiss')}
          title={t('installDismiss')}
          className='flex size-11 shrink-0 items-center justify-center rounded-full text-stone-500'>
          <X className='size-5' aria-hidden='true' />
        </button>
      </div>
    </div>
  )
}
