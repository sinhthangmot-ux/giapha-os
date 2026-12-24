import { expect, test } from 'bun:test'

import { countDescendants } from './descendantCount'

const p = (id: string, gender: string) => ({ id, gender })
const child = (a: string, b: string, type = 'biological_child') => ({
  type,
  person_a: a,
  person_b: b
})

test('whole male line, one level of the female line, no spouses', () => {
  const persons = [
    p('G', 'male'),
    p('S', 'male'), // son
    p('SS', 'male'), // son's son
    p('SSS', 'male'), // great-grandson, male line: counted
    p('SD', 'female'), // son's daughter
    p('SDC', 'male'), // her child: counted (one level)
    p('SDCC', 'male'), // her child's child: not counted
    p('D', 'female'), // daughter
    p('DC', 'male'), // daughter's child: counted
    p('DCC', 'male'), // not counted
    p('W', 'female') // son's wife
  ]
  const rels = [
    child('G', 'S'),
    child('S', 'SS'),
    child('SS', 'SSS'),
    child('S', 'SD'),
    child('SD', 'SDC'),
    child('SDC', 'SDCC'),
    child('G', 'D', 'adopted_child'),
    child('D', 'DC'),
    child('DC', 'DCC'),
    { type: 'marriage', person_a: 'S', person_b: 'W' }
  ]
  // S, SS, SSS, SD, SDC, D, DC
  expect(countDescendants('G', persons, rels)).toBe(7)
})
