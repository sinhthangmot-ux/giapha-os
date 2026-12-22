'use client'

import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'

import { useModalA11y } from '@/hooks/useModalA11y'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, RelationshipType } from '@/types'
import { addRelationshipWithTargetSync } from '@/utils/relationshipMutations'
import {
  RELATIONSHIP_WARNING_KEYS,
  relationshipErrorKey,
  RelationshipValidationError,
  RelationshipWarningError
} from '@/utils/relationshipValidation'
import { createClient } from '@/utils/supabase/client'

type Direction = 'parent' | 'child' | 'spouse'

// `source` is the card that was dragged, `target` the card it was dropped on.
// The mutation reads "person" as the one the link is added to (the target) and
// "direction" as what the other card is to it: 'parent' = source is its parent.
const OPTIONS: {
  direction: Direction
  labelKey: 'dropIsParent' | 'dropIsChild' | 'dropIsSpouse'
}[] = [
  { direction: 'parent', labelKey: 'dropIsParent' },
  { direction: 'child', labelKey: 'dropIsChild' },
  { direction: 'spouse', labelKey: 'dropIsSpouse' }
]

export default function DropRelationDialog({
  source,
  target,
  onClose
}: {
  source: Person
  target: Person
  onClose: () => void
}) {
  const { t } = useI18n()
  const router = useRouter()
  const titleId = useId()
  const dialogRef = useModalA11y(onClose)
  const [direction, setDirection] = useState<Direction>('parent')
  const [relType, setRelType] = useState<RelationshipType>('biological_child')
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A link that only looks wrong: saved only after the user continues.
  const [warning, setWarning] = useState<string | null>(null)

  const save = async (acceptWarnings = false) => {
    setProcessing(true)
    setError(null)
    setWarning(null)
    try {
      // A failed auto-fill of the dragged person's generation is ignored: the
      // link itself is saved and the person can be edited by hand.
      await addRelationshipWithTargetSync(createClient(), {
        personId: target.id,
        selectedTargetId: source.id,
        direction,
        relType,
        note: '',
        person: target,
        acceptWarnings
      })
      router.refresh()
      onClose()
    } catch (err: unknown) {
      if (err instanceof RelationshipWarningError) {
        setWarning(t(RELATIONSHIP_WARNING_KEYS[err.issue]))
      } else if (err instanceof RelationshipValidationError) {
        setError(t(relationshipErrorKey(err.code)))
      } else {
        setError(t('relationshipAddError', { error: (err as Error).message }))
      }
    } finally {
      setProcessing(false)
    }
  }

  const names = { source: source.full_name, target: target.full_name }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className='items-center justify-center p-4 outline-none open:flex'>
      <div
        className='absolute inset-0 cursor-pointer bg-stone-900/40 backdrop-blur-sm'
        onClick={onClose}
      />
      <div className='relative z-10 w-full max-w-md rounded-2xl border border-stone-200/60 bg-white p-4'>
        <h3 id={titleId} className='text-lg font-semibold text-stone-800'>
          {t('dropTitle')}
        </h3>
        <fieldset className='mt-4 space-y-2'>
          <legend className='sr-only'>{t('dropTitle')}</legend>
          {OPTIONS.map(({ direction: d, labelKey }) => (
            <label
              key={d}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${direction === d ? 'border-leaf bg-mint' : 'border-stone-200'}`}>
              <input
                type='radio'
                name='drop-direction'
                value={d}
                checked={direction === d}
                onChange={() => setDirection(d)}
                className='accent-leaf'
              />
              {t(labelKey, names)}
            </label>
          ))}
        </fieldset>
        {direction !== 'spouse' && (
          <select
            aria-label={t('relationshipDetails')}
            value={relType}
            onChange={(e) => setRelType(e.target.value as RelationshipType)}
            className='mt-3 block w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm'>
            <option value='biological_child'>{t('biologicalChild')}</option>
            <option value='adopted_child'>{t('adoptedChild')}</option>
          </select>
        )}
        {error && (
          <p role='alert' className='mt-3 text-sm text-red-600'>
            {error}
          </p>
        )}
        {warning && (
          <p role='alert' className='mt-3 text-sm text-amber-700'>
            {warning}
          </p>
        )}
        <div className='mt-4 flex justify-end gap-3'>
          <button type='button' onClick={onClose} className='btn'>
            {t('cancel')}
          </button>
          {warning ? (
            <button
              type='button'
              onClick={() => save(true)}
              disabled={processing}
              className='btn-primary'>
              {t('continueAction')}
            </button>
          ) : (
            <button
              type='button'
              onClick={() => save()}
              disabled={processing}
              className='btn-primary'
              data-autofocus>
              {processing ? t('saving') : t('save')}
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
