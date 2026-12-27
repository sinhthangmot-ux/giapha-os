'use client'

import { useRouter } from 'next/navigation'

import PersonSelector from '@/components/PersonSelector'
import { useI18n } from '@/lib/i18n/useI18n'
import type { Person } from '@/types'

export default function PetitionPicker({
  persons,
  selectedId
}: {
  persons: Person[]
  selectedId: string | null
}) {
  const { t } = useI18n()
  const router = useRouter()
  return (
    <PersonSelector
      persons={persons}
      selectedId={selectedId}
      label={t('petitionPick')}
      onSelect={(id) => {
        if (id) router.push(`/dashboard/petition?person=${id}`)
      }}
    />
  )
}
