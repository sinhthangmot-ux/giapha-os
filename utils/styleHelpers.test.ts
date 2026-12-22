import { describe, expect, test } from 'bun:test'

import { inLawOf } from './styleHelpers'

describe('inLawOf', () => {
  test('a spouse next to a descendant is con dâu or con rể', () => {
    expect(inLawOf('female', 1)).toBe('dau')
    expect(inLawOf('male', 3)).toBe('re')
  })

  test('a person marked is_in_law counts even at the root', () => {
    expect(inLawOf('female', 0, true)).toBe('dau')
  })

  test('the spouse of a root, or an unknown gender, is neither', () => {
    expect(inLawOf('female', 0)).toBeUndefined()
    expect(inLawOf('other', 2)).toBeUndefined()
  })
})
