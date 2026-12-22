import { describe, expect, test } from 'bun:test'

import { windowRootId } from './viewerWindow'

const persons = ['g', 'f', 'm', 'v', 'c', 'gc', 'ggc'].map((id) => ({
  id,
  gender: id === 'm' ? 'female' : 'male'
}))
const child = (a: string, b: string) => ({
  type: 'biological_child',
  person_a: a,
  person_b: b
})
// g -> f -> v -> c -> gc -> ggc ; m is v's mother
const rels = [
  child('g', 'f'),
  child('f', 'v'),
  child('m', 'v'),
  child('v', 'c'),
  child('c', 'gc'),
  child('gc', 'ggc')
]

describe('windowRootId', () => {
  test('three generations below: the root is one above the viewer', () => {
    expect(windowRootId('v', persons, rels)).toBe('f')
  })

  test('fewer generations below moves the root up to keep five', () => {
    expect(windowRootId('c', persons, rels)).toBe('f') // c has 2 below: up 2
    expect(windowRootId('ggc', persons, rels)).toBe('f') // 0 below: up four
  })

  test('a viewer with no ancestors is the root; unknown viewer gives null', () => {
    expect(windowRootId('g', persons, rels)).toBe('g')
    expect(windowRootId('nobody', persons, rels)).toBeNull()
    expect(windowRootId(null, persons, rels)).toBeNull()
  })
})
