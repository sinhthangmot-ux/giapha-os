'use client'

import { useEffect, useMemo, useState } from 'react'

import AddRelationshipForm, {
  PickerPerson
} from '@/components/relationship/AddRelationshipForm'
import RelationshipErrorBanner from '@/components/relationship/RelationshipErrorBanner'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, RelationshipType } from '@/types'
import { PERSON_PICKER_COLUMNS } from '@/utils/personColumns'
import { addRelationshipWithTargetSync } from '@/utils/relationshipMutations'
import {
  RELATIONSHIP_WARNING_KEYS,
  relationshipErrorKey,
  RelationshipValidationError,
  RelationshipWarningError
} from '@/utils/relationshipValidation'
import { searchPersons } from '@/utils/search'
import { preferGender, spouseGender } from '@/utils/spouseFilter'
import { createClient } from '@/utils/supabase/client'
import { fetchAllRows } from '@/utils/supabase/fetchAll'
import { PersonNotUpdatedError } from '@/utils/writeErrors'

interface AddRelationshipSectionProps {
  person: Person
  open: boolean
  /** Which kind of relative the form starts on; remount (key) to change it. */
  initialDirection?: 'parent' | 'child' | 'spouse'
  onClose: () => void
  /** Called after saving; `warning` is set when only part of it succeeded. */
  onSaved: (warning?: string) => void
}

const MAX_SELECTED = { parent: 2, child: Infinity, spouse: 1 } as const

export default function AddRelationshipSection({
  person,
  open,
  initialDirection = 'parent',
  onClose,
  onSaved
}: AddRelationshipSectionProps) {
  const { t } = useI18n()
  const supabase = createClient()
  const personId = person.id

  const [newRelType, setNewRelType] =
    useState<RelationshipType>('biological_child')
  const [newRelDirection, setNewRelDirection] = useState<
    'parent' | 'child' | 'spouse'
  >(initialDirection)
  const [newRelNote, setNewRelNote] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [allPersons, setAllPersons] = useState<PickerPerson[]>([])
  const [recentMembers, setRecentMembers] = useState<PickerPerson[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selected, setSelected] = useState<PickerPerson[]>([])
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A link that only looks wrong: shown with a button to add it anyway.
  const [pendingWarning, setPendingWarning] = useState<string | null>(null)

  const showError = (message: string) => {
    setError(message)
    setTimeout(() => setError(null), 5000)
  }

  // The name list loads once per opening; typing filters it locally so
  // "nguyen van duc" finds "Nguyễn Văn Đức" (the database has no unaccent).
  useEffect(() => {
    if (!open) return
    let cancelled = false
    const load = async () => {
      setLoadError(null)
      const [all, recent] = await Promise.all([
        fetchAllRows<PickerPerson>((from, to) =>
          supabase
            .from('persons')
            .select(PERSON_PICKER_COLUMNS)
            .neq('id', personId) // Exclude self
            .order('full_name')
            .order('id')
            .range(from, to)
        ),
        supabase
          .from('persons')
          .select(PERSON_PICKER_COLUMNS)
          .neq('id', personId)
          .order('created_at', { ascending: false })
          .limit(10)
      ])
      if (cancelled) return
      const failure = all.error ?? recent.error
      if (failure) {
        setLoadError(failure.message)
        return
      }
      setAllPersons(all.data)
      setRecentMembers((recent.data ?? []) as PickerPerson[])
    }
    load()
    return () => {
      cancelled = true
    }
  }, [open, personId, supabase, reloadKey])

  // Already chosen people are not offered again.
  const chosen = useMemo(() => new Set(selected.map((p) => p.id)), [selected])
  // A spouse is suggested of the other gender first; if the typed name matches
  // nobody of that gender, every match is shown.
  const wantedGender =
    newRelDirection === 'spouse' ? spouseGender(person.gender) : null
  const searchResults = useMemo(
    () =>
      searchTerm.length < 2
        ? []
        : preferGender(
            searchPersons(allPersons, searchTerm).filter(
              (p) => !chosen.has(p.id)
            ),
            wantedGender
          ).list,
    [allPersons, searchTerm, chosen, wantedGender]
  )
  const availableRecent = useMemo(
    () =>
      preferGender(
        recentMembers.filter((p) => !chosen.has(p.id)),
        wantedGender
      ).list,
    [recentMembers, chosen, wantedGender]
  )
  // A person has a father and a mother, so a parent link takes up to two at
  // once; several children can be added together; a spouse is one.
  const maxSelected = MAX_SELECTED[newRelDirection]

  const handleTargetSelect = (p: PickerPerson) => {
    // A single-person direction swaps the choice; a full parent list is kept.
    setSelected((prev) =>
      maxSelected === 1 ? [p] : prev.length >= maxSelected ? prev : [...prev, p]
    )
    setSearchTerm('')
  }

  const handleDirectionChange = (d: 'parent' | 'child' | 'spouse') => {
    setNewRelDirection(d)
    setSelected((prev) => prev.slice(0, MAX_SELECTED[d]))
  }

  const handleSave = async (acceptWarnings = false) => {
    if (selected.length === 0) return
    setProcessing(true)
    setError(null)
    setPendingWarning(null)

    // Saved one by one; the people not saved yet stay selected after a failure.
    const left = [...selected]
    let accept = acceptWarnings
    let targetWarning: string | undefined
    try {
      while (left.length > 0) {
        const { targetUpdateError } = await addRelationshipWithTargetSync(
          supabase,
          {
            personId,
            selectedTargetId: left[0].id,
            direction: newRelDirection,
            relType: newRelType,
            note: newRelNote,
            person,
            // Only the link the user just confirmed skips its warning.
            acceptWarnings: accept
          }
        )
        accept = false
        if (targetUpdateError && !targetWarning) {
          targetWarning = t('relationshipSavedTargetNotUpdated', {
            error:
              targetUpdateError instanceof PersonNotUpdatedError
                ? t('personNotUpdatedShort')
                : targetUpdateError
          })
        }
        left.shift()
      }
      onClose()
      onSaved(targetWarning)
    } catch (err: unknown) {
      setSelected(left)
      if (left.length < selected.length) onSaved() // refresh what was saved
      const who = `${left[0].full_name}: `
      if (err instanceof RelationshipWarningError) {
        setPendingWarning(who + t(RELATIONSHIP_WARNING_KEYS[err.issue]))
        return
      }
      if (err instanceof RelationshipValidationError) {
        showError(who + t(relationshipErrorKey(err.code)))
        return
      }
      const e = err as Error
      showError(who + t('relationshipAddError', { error: e.message }))
    } finally {
      setProcessing(false)
    }
  }

  if (!open) return null

  return (
    <>
      {loadError && (
        <RelationshipErrorBanner
          error={t('relationshipSearchLoadError', { error: loadError })}
          onDismiss={() => setReloadKey((k) => k + 1)}
        />
      )}
      {error && (
        <RelationshipErrorBanner
          error={error}
          onDismiss={() => setError(null)}
        />
      )}
      {pendingWarning && (
        <div className='flex items-center justify-between gap-3'>
          <div className='min-w-0 flex-1'>
            <RelationshipErrorBanner
              tone='warning'
              error={pendingWarning}
              onDismiss={() => setPendingWarning(null)}
            />
          </div>
          <button
            type='button'
            onClick={() => handleSave(true)}
            disabled={processing}
            className='btn mt-4 shrink-0'>
            {t('continueAction')}
          </button>
        </div>
      )}
      <AddRelationshipForm
        newRelNote={newRelNote}
        onNoteChange={setNewRelNote}
        newRelDirection={newRelDirection}
        onDirectionChange={handleDirectionChange}
        newRelType={newRelType}
        onTypeChange={setNewRelType}
        spouseHint={
          wantedGender
            ? t('spouseGenderHint', {
                gender: t(wantedGender === 'female' ? 'female' : 'male')
              })
            : undefined
        }
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        searchResults={searchResults}
        recentMembers={availableRecent}
        selected={selected}
        maxSelected={maxSelected}
        onTargetSelect={handleTargetSelect}
        onTargetRemove={(id) =>
          setSelected((prev) => prev.filter((p) => p.id !== id))
        }
        processing={processing}
        onSave={() => handleSave()}
        onCancel={() => {
          onClose()
          setSelected([])
          setSearchTerm('')
          setNewRelNote('')
        }}
      />
    </>
  )
}
