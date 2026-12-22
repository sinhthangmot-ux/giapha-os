import { describe, expect, test } from 'bun:test'

import { mergeFormData } from './privateDetails'

describe('mergeFormData', () => {
  test("keeps the person's updated_at, not the private row's", () => {
    const merged = mergeFormData(
      { id: 'p1', updated_at: 'person-time' },
      { person_id: 'p1', phone_number: '012', updated_at: 'private-time' }
    )
    expect(merged.updated_at).toBe('person-time')
    expect(merged.phone_number).toBe('012')
  })

  test('works without private data', () => {
    expect(mergeFormData({ id: 'p1' }, null)).toEqual({ id: 'p1' })
  })
})
