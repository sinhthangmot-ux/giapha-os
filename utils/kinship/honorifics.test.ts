import { describe, expect, test } from 'bun:test'

import { deceasedHonorific } from './honorifics'

describe('deceasedHonorific', () => {
  test.each([
    ['Bố', 'male', 'Hiển khảo'],
    ['Mẹ', 'female', 'Hiển tỷ'],
    ['Ông nội', 'male', 'Nội tổ khảo'],
    ['Bà ngoại', 'female', 'Ngoại tổ tỷ'],
    ['Cụ bà (bà cố) ngoại', 'female', 'Tằng tổ tỷ'],
    ['Kỵ', 'male', 'Cao tằng tổ khảo'],
    ['Tổ đời 12', 'female', 'Thượng cao tổ tỷ'],
    ['Con', 'female', 'Ái nữ'],
    ['Cậu', 'male', '']
  ] as const)('%s (%s) -> %s', (term, gender, expected) => {
    expect(deceasedHonorific(term, gender)).toBe(expected)
  })

  test('gender other lists both forms', () => {
    expect(deceasedHonorific('Bố/Mẹ', 'other')).toBe('')
    expect(deceasedHonorific('Con', 'other')).toBe('Ái tử/Ái nữ')
  })
})
