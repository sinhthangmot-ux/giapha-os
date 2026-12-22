'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { useModalA11y } from '@/hooks/useModalA11y'
import { useI18n } from '@/lib/i18n/useI18n'
import { buildKinshipQrUrl, parseKinshipQr } from '@/utils/kinshipQr'

function Shell({
  title,
  onClose,
  children
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  const { t } = useI18n()
  const dialogRef = useModalA11y(onClose)
  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className='items-center justify-center p-4 outline-none open:flex'>
      <div
        className='absolute inset-0 cursor-pointer bg-stone-900/40 backdrop-blur-sm'
        onClick={onClose}
      />
      <div className='relative z-10 w-full max-w-sm rounded-2xl border border-stone-200/60 bg-white p-4 text-center'>
        <h3 className='text-lg font-semibold text-stone-800'>{title}</h3>
        {children}
        <button
          type='button'
          onClick={onClose}
          className='btn-primary mt-5 w-full'
          data-autofocus>
          {t('close')}
        </button>
      </div>
    </dialog>
  )
}

/** Shows my QR code for the person across from me to scan. */
export function MyQrDialog({
  personId,
  name,
  onClose
}: {
  personId: string | null
  name: string
  onClose: () => void
}) {
  const { t } = useI18n()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!personId) return
    let cancelled = false
    import('qrcode').then(async ({ default: QRCode }) => {
      const url = await QRCode.toDataURL(
        buildKinshipQrUrl(window.location.origin, personId),
        { margin: 2, width: 288 }
      )
      if (!cancelled) setSrc(url)
    })
    return () => {
      cancelled = true
    }
  }, [personId])

  return (
    <Shell title={t('kinshipQrMine')} onClose={onClose}>
      {personId ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL */}
          {src && <img src={src} alt={name} className='mx-auto mt-4 size-72' />}
          <p className='mt-2 font-medium text-stone-800'>{name}</p>
          <p className='mt-1 text-sm text-stone-500'>
            {t('kinshipQrMineHint')}
          </p>
        </>
      ) : (
        <p className='mt-4 text-sm text-stone-600'>
          {t('kinshipQrNeedProfile')}{' '}
          <Link href='/dashboard/profile' className='text-leaf underline'>
            {t('myProfile')}
          </Link>
        </p>
      )}
    </Shell>
  )
}

const SCAN_EVERY_MS = 150
const SCAN_WIDTH = 480

/** Reads the QR code of the person across from me with the camera. */
export function ScanQrDialog({
  onScanned,
  onClose
}: {
  onScanned: (personId: string) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: number | undefined
    let stopped = false
    const canvas = document.createElement('canvas')

    const scan = async (video: HTMLVideoElement) => {
      const { default: jsQR } = await import('jsqr')
      const tick = () => {
        if (stopped) return
        if (video.videoWidth > 0) {
          const w = Math.min(SCAN_WIDTH, video.videoWidth)
          const h = Math.round((video.videoHeight * w) / video.videoWidth)
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          ctx?.drawImage(video, 0, 0, w, h)
          const img = ctx?.getImageData(0, 0, w, h)
          const code = img && jsQR(img.data, w, h)
          if (code) {
            const id = parseKinshipQr(code.data, window.location.origin)
            if (id) {
              onScanned(id)
              return
            }
            setError(t('kinshipQrInvalid'))
          }
        }
        timer = window.setTimeout(tick, SCAN_EVERY_MS)
      }
      tick()
    }

    // no mediaDevices (plain http, old browser): reject into the same message
    ;(navigator.mediaDevices
      ? navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        })
      : Promise.reject(new Error('no camera'))
    )
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((track) => track.stop())
        stream = s
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        await video.play()
        scan(video)
      })
      .catch(() => setError(t('kinshipQrCameraError')))

    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [onScanned, t])

  return (
    <Shell title={t('kinshipQrScan')} onClose={onClose}>
      <video
        ref={videoRef}
        playsInline
        muted
        className='mt-4 aspect-square w-full rounded-xl bg-stone-900 object-cover'
      />
      <p className='mt-3 text-sm text-stone-500'>{t('kinshipQrScanHint')}</p>
      {error && (
        <p role='alert' className='mt-2 text-sm text-red-600'>
          {error}
        </p>
      )}
    </Shell>
  )
}
