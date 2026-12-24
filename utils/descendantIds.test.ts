import { expect, test } from 'bun:test'

import { descendantIds } from './descendantIds'

const c = (a: string, b: string, type = 'biological_child') => ({
  type,
  person_a: a,
  person_b: b
})

test('all depths through child links; spouses, parents and loops are out', () => {
  const rels = [
    c('A', 'B'),
    c('B', 'C'),
    c('C', 'D', 'adopted_child'),
    { type: 'marriage', person_a: 'B', person_b: 'W' },
    c('D', 'A') // a loop in bad data
  ]
  expect([...descendantIds('A', rels)].sort()).toEqual(['B', 'C', 'D'])
  expect([...descendantIds('C', rels)].sort()).toEqual(['A', 'B', 'D'])
})
