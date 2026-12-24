import { expect, test } from 'bun:test'

import { rotation, suggestDuties, type DinhLite } from './dutyRotation'

const d = (id: string, generation: number | null, birth_year: number | null) =>
  ({ id, full_name: id, generation, birth_year }) as DinhLite

const men = [
  d('c', 2, 1990),
  d('a', 1, 1960),
  d('b', 1, 1950),
  d('n', null, null)
]

test('hides men who already have a duty this cycle; ordered by generation then age', () => {
  const r = rotation(men, [{ person_id: 'a', cycle: 1 }])
  expect(r.cycle).toBe(1)
  expect(r.candidates.map((p) => p.id)).toEqual(['b', 'c', 'n'])
})

test('starts a new cycle with everyone once all have had a turn', () => {
  const duties = men.map((p) => ({ person_id: p.id, cycle: 1 }))
  const r = rotation(men, duties)
  expect(r.cycle).toBe(2)
  expect(r.candidates.map((p) => p.id)).toEqual(['b', 'a', 'c', 'n'])
})

test('a man who joins mid-cycle is offered; nobody joined gives no candidates', () => {
  const r = rotation(
    [...men, d('z', 3, 2010)],
    men.map((p) => ({ person_id: p.id, cycle: 1 }))
  )
  expect(r.cycle).toBe(1)
  expect(r.candidates.map((p) => p.id)).toEqual(['z'])
  expect(rotation([], []).candidates).toEqual([])
})

test('suggests in rotation order, across cycles, never twice for one event', () => {
  const s = suggestDuties(
    men,
    [{ person_id: 'b', cycle: 1 }],
    5,
    new Set(['b'])
  )
  expect(s.map((x) => `${x.person_id}${x.cycle}`)).toEqual(['a1', 'c1', 'n1'])
  expect(suggestDuties(men, [], 2).map((x) => x.person_id)).toEqual(['b', 'a'])
})
