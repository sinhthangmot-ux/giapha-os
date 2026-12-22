import { describe, expect, test } from 'bun:test'

import { kinshipPath } from './kinshipPath'

const child = (a: string, b: string) => ({
  type: 'biological_child',
  person_a: a,
  person_b: b
})
const rels = [
  child('g', 'f'),
  child('g', 'u'),
  child('f', 'a'),
  child('u', 'b'),
  { type: 'marriage', person_a: 'b', person_b: 'w' }
]

describe('kinshipPath', () => {
  test('cousins meet at the grandparent, one generation per step', () => {
    const p = kinshipPath('a', 'b', rels)!
    expect(p.ids).toEqual(['a', 'f', 'g', 'u', 'b'])
    expect(p.levels).toEqual([0, -1, -2, -1, 0])
  })

  test('a spouse is a sideways step', () => {
    const p = kinshipPath('a', 'w', rels)!
    expect(p.steps.at(-1)).toBe('spouse')
    expect(p.levels.at(-1)).toBe(0)
  })

  test('no link, or the same person, gives null', () => {
    expect(kinshipPath('a', 'x', rels)).toBeNull()
    expect(kinshipPath('a', 'a', rels)).toBeNull()
  })
})
