import { expect, test } from 'bun:test'

import { computeDinhStats, shareOf } from './dinhStats'
import type { StatsPerson } from './familyStats'

const p = (o: Partial<StatsPerson>) =>
  ({ id: 'x', full_name: 'X', gender: 'male', ...o }) as StatsPerson

test('only living, born-in sons count; joined ones are grouped by generation', () => {
  const s = computeDinhStats([
    p({ id: '1', joined_clan: true, generation: 2 }),
    p({ id: '2', joined_clan: true, generation: 1 }),
    p({ id: '3', joined_clan: false, full_name: 'Chưa' }),
    p({ id: '4', is_deceased: true, joined_clan: true }),
    p({ id: '5', is_in_law: true, joined_clan: true }),
    p({ id: '6', gender: 'female', joined_clan: true })
  ])
  expect(s.dinh).toBe(3)
  expect(s.joined).toBe(2)
  expect(s.notJoined).toEqual([{ id: '3', name: 'Chưa' }])
  expect(s.byGeneration).toEqual([
    { gen: 1, count: 1 },
    { gen: 2, count: 1 }
  ])
})

test('share rounds down and is 0 without joined members', () => {
  expect(shareOf(1000000, 3)).toBe(333333)
  expect(shareOf(1000000, 0)).toBe(0)
})
