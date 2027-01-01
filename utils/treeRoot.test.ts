import { describe, expect, it } from 'bun:test'

import type { Person } from '@/types'
import {
  pickDefaultRootId,
  resolveRootId,
  ROOT_STORAGE_KEY,
  rootSteps,
  saveChosenRoot,
  savedRootAction
} from '@/utils/treeRoot'

const person = (
  id: string,
  extra: Partial<{
    generation: number | null
    is_in_law: boolean
    birth_year: number | null
  }> = {}
) => ({
  id,
  generation: null,
  is_in_law: false,
  birth_year: null,
  ...extra
})

const child = (a: string, b: string) => ({
  type: 'biological_child' as const,
  person_b: b,
  person_a: a
})

describe('pickDefaultRootId', () => {
  it('prefers the ancestor over an in-law born earlier', () => {
    const persons = [
      person('bride', { is_in_law: true, birth_year: 1900 }),
      person('root', { generation: 1, birth_year: 1920 }),
      person('kid', { generation: 2, birth_year: 1950 })
    ]
    expect(pickDefaultRootId(persons, [child('root', 'kid')])).toBe('root')
  })

  it('keeps generation 1 without a birth year ahead of older non-gen-1', () => {
    const persons = [
      person('old', { birth_year: 1800 }),
      person('g1', { generation: 1 })
    ]
    expect(pickDefaultRootId(persons, [])).toBe('g1')
  })

  it('falls back to the earliest born blood root when no generation 1', () => {
    const persons = [
      person('a', { birth_year: 1950 }),
      person('b', { birth_year: 1930 }),
      person('c', { is_in_law: true, birth_year: 1900 })
    ]
    expect(pickDefaultRootId(persons, [])).toBe('b')
  })

  it('uses an in-law root only when nobody else is a root', () => {
    const persons = [person('in', { is_in_law: true }), person('kid')]
    expect(pickDefaultRootId(persons, [child('in', 'kid')])).toBe('in')
  })

  it('returns the first person when the graph is all cycles', () => {
    const persons = [person('a'), person('b')]
    const rels = [child('a', 'b'), child('b', 'a')]
    expect(pickDefaultRootId(persons, rels)).toBe('a')
  })

  it('returns undefined for no people', () => {
    expect(pickDefaultRootId([], [])).toBeUndefined()
  })
})

describe('resolveRootId', () => {
  const map = new Map([
    ['a', {}],
    ['b', {}]
  ])

  it('keeps a chosen id that still exists', () => {
    expect(resolveRootId('b', map, 'a')).toBe('b')
  })

  it('falls back to the default for an unknown id', () => {
    expect(resolveRootId('gone', map, 'a')).toBe('a')
  })

  it('uses the default when nothing is chosen', () => {
    expect(resolveRootId(null, map, 'a')).toBe('a')
    expect(resolveRootId(undefined, map, 'a')).toBe('a')
  })

  it('returns null for an empty map', () => {
    expect(resolveRootId('a', new Map(), 'a')).toBeNull()
  })
})

describe('resolveRootId', () => {
  const map = new Map([
    ['a', {}],
    ['b', {}]
  ])

  it('keeps a chosen id that still exists', () => {
    expect(resolveRootId('b', map, 'a')).toBe('b')
  })

  it('falls back to the default for an unknown id', () => {
    expect(resolveRootId('gone', map, 'a')).toBe('a')
  })

  it('uses the default when nothing is chosen', () => {
    expect(resolveRootId(null, map, 'a')).toBe('a')
    expect(resolveRootId(undefined, map, 'a')).toBe('a')
  })

  it('returns null for an empty map', () => {
    expect(resolveRootId('a', new Map(), 'a')).toBeNull()
  })
})

describe('saveChosenRoot', () => {
  it('stores the picked root', () => {
    const saved = new Map<string, string>()
    saveChosenRoot({ setItem: (k, v) => void saved.set(k, v) }, 'p1')
    expect(saved.get(ROOT_STORAGE_KEY)).toBe('p1')
  })

  it('ignores a storage that throws or is missing', () => {
    const warn = console.warn
    console.warn = () => {}
    try {
      expect(() =>
        saveChosenRoot(
          {
            setItem: () => {
              throw new Error('quota')
            }
          },
          'p1'
        )
      ).not.toThrow()
      expect(() => saveChosenRoot(undefined, 'p1')).not.toThrow()
    } finally {
      console.warn = warn
    }
  })
})

describe('savedRootAction', () => {
  const exists = (id: string) => id === 'p1'

  it('restores the saved root when neither the URL nor the state names one', () => {
    expect(savedRootAction(null, null, 'p1', exists)).toEqual({ restore: 'p1' })
  })

  it('keeps the root of a shared link or the one already shown', () => {
    expect(savedRootAction('p2', null, 'p1', exists)).toBeNull()
    expect(savedRootAction(null, 'p2', 'p1', exists)).toBeNull()
  })

  it('restores again after a client navigation drops ?rootId=', () => {
    // First visit from a link: the link wins.
    expect(savedRootAction('p2', 'p2', 'p1', exists)).toBeNull()
    // Same mounted page, now at /members without rootId: state was reset to null.
    expect(savedRootAction(null, null, 'p1', exists)).toEqual({ restore: 'p1' })
  })

  it('forgets a saved root that left the family and does nothing without one', () => {
    expect(savedRootAction(null, null, 'gone', exists)).toEqual({
      forget: true
    })
    expect(savedRootAction(null, null, null, exists)).toBeNull()
  })
})

describe('rootSteps', () => {
  const people = new Map(
    [
      ['father', 'male', 1],
      ['mother', 'female', null],
      ['eldest', 'male', 1],
      ['second', 'male', 2],
      ['third', 'male', 3],
      ['grandkid2', 'male', 1],
      ['grandkid3', 'male', 1]
    ].map(([id, gender, birth_order]) => [
      id as string,
      { id, gender, birth_order } as Person
    ])
  )
  const rels = [
    child('mother', 'eldest'),
    child('father', 'eldest'),
    child('father', 'third'),
    child('father', 'second'),
    child('second', 'grandkid2'),
    child('third', 'grandkid3')
  ]

  it('goes up to the father and stops at the top', () => {
    expect(rootSteps('eldest', people, rels).up).toBe('father')
    expect(rootSteps('father', people, rels).up).toBeNull()
  })

  it('goes down to the eldest child who has children', () => {
    expect(rootSteps('father', people, rels).down).toBe('second')
    expect(rootSteps('grandkid2', people, rels).down).toBeNull()
  })

  it('goes down towards the viewer, but first back the way it came', () => {
    expect(rootSteps('father', people, rels, [], 'grandkid3').down).toBe(
      'third'
    )
    expect(
      rootSteps('father', people, rels, ['eldest'], 'grandkid3').down
    ).toBe('eldest')
  })

  it('ends when the data holds a loop', () => {
    const loop = [...rels, child('grandkid3', 'father')]
    expect(rootSteps('father', people, loop, [], 'grandkid3').down).toBe(
      'third'
    )
  })
})
