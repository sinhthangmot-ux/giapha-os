import { describe, expect, test } from 'bun:test'

import { viewerKinshipTerm, withoutHo } from '@/utils/viewerKinshipTerm'

const p = (id: string, gender: 'male' | 'female', generation: number) => ({
  id,
  full_name: id,
  gender,
  birth_year: null,
  birth_order: null,
  generation,
  is_in_law: false
})
const persons = [p('dad', 'male', 1), p('kid', 'male', 2)]
const rels = [{ type: 'biological_child', person_a: 'dad', person_b: 'kid' }]

describe('viewerKinshipTerm', () => {
  test('child calls father', () => {
    expect(viewerKinshipTerm('kid', 'dad', persons, rels)).not.toBe('')
  })
  test('empty for self, no viewer or no data', () => {
    expect(viewerKinshipTerm('kid', 'kid', persons, rels)).toBe('')
    expect(viewerKinshipTerm(null, 'dad', persons, rels)).toBe('')
    expect(viewerKinshipTerm('kid', 'dad', undefined, undefined)).toBe('')
  })
})

describe('withoutHo', () => {
  test.each([
    ['Chú họ', 'Chú'],
    ['Anh/Em họ', 'Anh/Em'],
    ['Anh vợ (họ)', 'Anh vợ'],
    ['Cháu họ', 'Cháu'],
    ['Người trong họ', 'Người trong họ'],
    ['Họ hàng', 'Họ hàng']
  ])('%s -> %s', (term, expected) => {
    expect(withoutHo(term)).toBe(expected)
  })
})
