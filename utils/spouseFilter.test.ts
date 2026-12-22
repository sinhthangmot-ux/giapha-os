import { describe, expect, test } from 'bun:test'

import { preferGender, spouseGender } from './spouseFilter'

const people = [
  { id: 'm', gender: 'male' },
  { id: 'f', gender: 'female' }
]

describe('spouse suggestions', () => {
  test('a man is offered women first, and the other way round', () => {
    expect(spouseGender('male')).toBe('female')
    expect(spouseGender('female')).toBe('male')
    expect(spouseGender('other')).toBeNull()
  })

  test('keeps the wanted gender, but falls back to everyone when none match', () => {
    expect(preferGender(people, 'female').list.map((p) => p.id)).toEqual(['f'])
    expect(preferGender([people[0]], 'female')).toEqual({
      list: [people[0]],
      narrowed: false
    })
  })
})
