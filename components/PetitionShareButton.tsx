'use client'

import { Loader2, Share2 } from 'lucide-react'
import { useRef, useState } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'

/** Marks an element that is sent as one picture. */
const PAGE = '[data-share-page]'

/**
 * Sends the lists as pictures: the phone's share sheet (Zalo, Messenger, …)
 * where it takes files, otherwise a download to attach by hand. Pictures, not
 * a link, because the page itself needs a login.
 */
export default function PetitionShareButton({ title }: { title: string }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  // Kept for a second tap, for when making them outlasted the first one.
  const ready = useRef<File[] | null>(null)

  const capture = async () => {
    const { toBlob } = await import('html-to-image')
    const root = document.documentElement
    const wasDark = root.classList.contains('dark')
    root.classList.remove('dark')
    try {
      const files: File[] = []
      for (const el of document.querySelectorAll<HTMLElement>(PAGE)) {
        // A copy off screen, wide enough for two columns on any phone.
        const frame = document.createElement('div')
        frame.dataset.capture = ''
        frame.setAttribute('aria-hidden', 'true')
        frame.style.cssText = 'position:fixed;top:0;left:-10000px;width:720px'
        const copy = el.cloneNode(true) as HTMLElement
        frame.append(copy)
        document.body.append(frame)
        const blob = await toBlob(copy, {
          backgroundColor: '#ffffff',
          pixelRatio: 2,
          style: { margin: '0', transform: 'none' }
        }).finally(() => frame.remove())
        if (!blob) throw new Error('No image')
        const name = `danh-sach-ghi-so-${files.length + 1}.png`
        files.push(new File([blob], name, { type: 'image/png' }))
      }
      return files
    } finally {
      if (wasDark) root.classList.add('dark')
    }
  }

  const handleShare = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const files = ready.current ?? (await capture())
      ready.current = null
      // Computers have no Zalo or Messenger in their share sheet.
      const phone = window.matchMedia('(pointer: coarse)').matches
      if (phone && navigator.canShare?.({ files })) {
        try {
          await navigator.share({ files, title })
        } catch (error) {
          const name = error instanceof Error ? error.name : ''
          if (name === 'NotAllowedError') {
            ready.current = files
            setMessage(t('petitionShareAgain'))
          } else if (name !== 'AbortError') throw error
        }
        return
      }
      for (const file of files) {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 10000)
      }
      setMessage(t('petitionShareSaved'))
    } catch (error) {
      console.error('Share failed:', error)
      setMessage(t('petitionShareFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type='button'
        onClick={handleShare}
        disabled={busy}
        className='btn flex flex-1 items-center justify-center gap-2 sm:flex-none'>
        {busy ? (
          <Loader2 className='size-4 animate-spin' aria-hidden='true' />
        ) : (
          <Share2 className='size-4' aria-hidden='true' />
        )}
        {t('petitionShare')}
      </button>
      <p role='status' className='w-full text-sm text-stone-600 empty:hidden'>
        {message}
      </p>
    </>
  )
}
