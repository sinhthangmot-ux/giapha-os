import { expect, test } from 'bun:test'

import {
  deceasedByGeneration,
  leadCount,
  petitionList,
  printSize,
  splitColumns,
  type PetitionPerson
} from './petitionList'

const p = (
  id: string,
  gender: 'male' | 'female',
  order: number | null = null,
  is_deceased = false
): PetitionPerson => ({
  id,
  full_name: id,
  gender,
  is_deceased,
  birth_order: order,
  birth_year: null,
  birth_month: null,
  birth_day: null
})
let n = 0
const rel = (type: string, person_a: string, person_b: string) => ({
  id: `r${n++}`,
  type,
  person_a,
  person_b
})
const child = (a: string, b: string) => rel('biological_child', a, b)
const wed = (a: string, b: string) => rel('marriage', a, b)

test('lays the living family out as in a handwritten petition', () => {
  const persons = [
    p('Cụ', 'male', null, true),
    p('Vợ', 'female'),
    p('Trai 1', 'male', 1, true),
    p('Dâu', 'female'),
    p('Gái 2', 'female', 2),
    p('Rể', 'male'),
    p('Nội trai', 'male', 1),
    p('Nội gái', 'female', 2),
    p('Cháu rể', 'male'),
    p('Ngoại trai', 'male', 1),
    p('Chắt nội', 'female', 1),
    p('Con của Nội gái', 'female', 1),
    p('Con của Ngoại trai', 'male', 1)
  ]
  const rels = [
    wed('Cụ', 'Vợ'),
    child('Cụ', 'Gái 2'),
    child('Cụ', 'Trai 1'),
    child('Vợ', 'Trai 1'),
    wed('Trai 1', 'Dâu'),
    wed('Rể', 'Gái 2'),
    child('Trai 1', 'Nội gái'),
    child('Trai 1', 'Nội trai'),
    child('Dâu', 'Nội trai'),
    wed('Nội gái', 'Cháu rể'),
    child('Gái 2', 'Ngoại trai'),
    child('Nội trai', 'Chắt nội'),
    child('Nội gái', 'Con của Nội gái'),
    child('Ngoại trai', 'Con của Ngoại trai')
  ]
  const expected = [
    // The dead son is left out; his widow and children stay.
    {
      depth: 1,
      side: null,
      groups: [
        { role: 'wife', names: ['Dâu'] },
        { role: 'female', names: ['Gái 2'] },
        { role: 'husband', names: ['Rể'] }
      ]
    },
    {
      depth: 2,
      side: 'inner',
      groups: [
        { role: 'male', names: ['Nội trai'] },
        { role: 'female', names: ['Nội gái'] },
        { role: 'husband', names: ['Cháu rể'] }
      ]
    },
    {
      depth: 2,
      side: 'outer',
      groups: [{ role: 'male', names: ['Ngoại trai'] }]
    },
    {
      depth: 3,
      side: 'inner',
      groups: [{ role: 'female', names: ['Chắt nội'] }]
    },
    {
      depth: 3,
      side: 'outer',
      groups: [
        // By branch, not sons first.
        { role: 'blood', names: ['Con của Nội gái', 'Con của Ngoại trai'] }
      ]
    }
  ]
  expect(petitionList('Cụ', persons, rels)).toEqual([
    { depth: 0, side: null, groups: [{ role: 'wife', names: ['Vợ'] }] },
    ...expected
  ] as never)
})

test('a son’s child is nội to the grandmother too; cousins who married are listed once', () => {
  const persons = [
    p('Bà', 'female', null, true),
    p('Trai', 'male', 1),
    p('Gái', 'female', 2),
    p('A', 'male', 1),
    p('B', 'female', 1)
  ]
  const rels = [
    child('Bà', 'Trai'),
    child('Bà', 'Gái'),
    child('Trai', 'A'),
    child('Gái', 'B'),
    wed('A', 'B')
  ]
  expect(petitionList('Bà', persons, rels).slice(1)).toEqual([
    { depth: 2, side: 'inner', groups: [{ role: 'male', names: ['A'] }] },
    { depth: 2, side: 'outer', groups: [{ role: 'female', names: ['B'] }] }
  ])
  expect(petitionList('missing', persons, rels)).toEqual([])
})

test('a heading keeps at least three names with it', () => {
  expect(leadCount([1, 1, 3])).toBe(3)
  expect(leadCount([1, 3, 2])).toBe(2)
  expect(leadCount([5, 2])).toBe(1)
  expect(leadCount([1, 1])).toBe(2)
})

test('columns are balanced and the size keeps them on one page', () => {
  expect(splitColumns([4, 4, 4, 10])).toEqual({ split: 3, tallest: 12 })
  expect(splitColumns([5])).toEqual({ split: 1, tallest: 5 })
  expect(printSize(10)).toBe(13)
  expect(printSize(62)).toBe(10)
  expect(printSize(500)).toBe(7)
})

test('the departed are listed by generation, elders first', () => {
  const dead = (id: string, generation: number | null, order: number) => ({
    ...p(id, 'male', order, true),
    generation
  })
  const list = deceasedByGeneration([
    dead('Không rõ', null, 1),
    dead('Em', 9, 2),
    dead('Anh', 9, 1),
    dead('Cụ', 7, 1),
    { ...p('Còn sống', 'male'), generation: 7 }
  ])
  expect(list.map((g) => [g.generation, g.members.map((m) => m.id)])).toEqual([
    [7, ['Cụ']],
    [9, ['Anh', 'Em']],
    [null, ['Không rõ']]
  ])
})
