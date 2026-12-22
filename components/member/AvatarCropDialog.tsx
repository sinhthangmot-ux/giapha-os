'use client'

import { useState } from 'react'
import Cropper from 'react-easy-crop'

import { useModalA11y } from '@/hooks/useModalA11y'
import { useI18n } from '@/lib/i18n/useI18n'
import { CropArea } from '@/utils/cropImage'

/** Lets the user move and zoom a photo inside a round frame before upload. */
export default function AvatarCropDialog({
  src,
  onCancel,
  onConfirm
}: {
  src: string
  onCancel: () => void
  onConfirm: (area: CropArea) => void
}) {
  const { t } = useI18n()
  const dialogRef = useModalA11y(onCancel)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<CropArea | null>(null)

  return (
    <dialog
      ref={dialogRef}
      aria-label={t('cropTitle')}
      className='items-center justify-center p-4 outline-none open:flex'>
      <div
        className='absolute inset-0 cursor-pointer bg-stone-900/40 backdrop-blur-sm'
        onClick={onCancel}
      />
      <div className='relative z-10 w-full max-w-md rounded-2xl border border-stone-200/60 bg-white p-5'>
        <h3 className='text-lg font-semibold text-stone-800'>
          {t('cropTitle')}
        </h3>
        <div className='relative mt-4 h-72 overflow-hidden rounded-xl bg-stone-900'>
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape='round'
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>
        <label className='mt-4 block text-sm font-medium text-stone-600'>
          {t('cropZoom')}
          <input
            type='range'
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className='mt-1 block w-full accent-leaf'
          />
        </label>
        <p className='mt-2 text-sm text-stone-500'>{t('cropHint')}</p>
        <div className='mt-5 flex justify-end gap-3'>
          <button type='button' onClick={onCancel} className='btn'>
            {t('cancel')}
          </button>
          <button
            type='button'
            disabled={!area}
            onClick={() => area && onConfirm(area)}
            className='btn-primary'
            data-autofocus>
            {t('cropUse')}
          </button>
        </div>
      </div>
    </dialog>
  )
}
