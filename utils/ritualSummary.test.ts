import { expect, test } from 'bun:test'

import { dutyNeeds, ritualYears, summarizeRituals } from './ritualSummary'

const ev = (
  id: string,
  event_date: string,
  portions: number,
  recurrence = 'none'
) => ({
  id,
  name: id,
  event_date,
  location: null,
  portions,
  pay_portions: 1,
  has_offerings: true,
  recurrence
})
const duty = (
  event_id: string,
  year: number,
  person_id: string,
  mode: 'cook' | 'pay' = 'cook',
  done = false
) => ({
  event_id,
  year,
  person_id,
  mode,
  done
})

test('a yearly event keeps a separate list per year, newest first', () => {
  const rows = summarizeRituals(
    [ev('gio', '2020-03-10', 2, 'yearly_lunar')],
    [
      duty('gio', 2025, 'a', 'cook', true),
      duty('gio', 2026, 'a'),
      duty('gio', 2026, 'b', 'pay')
    ],
    [
      {
        event_id: 'gio',
        year: 2026,
        person_id: null,
        donor_name: 'X',
        amount: 500000,
        in_kind: null
      },
      {
        event_id: 'gio',
        year: 2025,
        person_id: 'a',
        donor_name: null,
        amount: 250000,
        in_kind: null
      }
    ],
    2026
  )
  expect(rows.map((r) => r.year)).toEqual([2026, 2025])
  expect(rows[0]).toMatchObject({
    needs: { cook: { have: 1, missing: 0 }, pay: { have: 1, missing: 0 } },
    offeringTotal: 500000
  })
  expect(rows[1]).toMatchObject({
    done: 1,
    needs: { cook: { have: 1, missing: 0 }, pay: { have: 0, missing: 1 } },
    offeringTotal: 250000
  })
})

test('a yearly event with no list yet still shows the current year; a one-off only its own', () => {
  expect(
    ritualYears(ev('a', '2020-03-10', 1, 'yearly_solar'), [], 2026)
  ).toEqual([2026])
  expect(ritualYears(ev('b', '2024-03-10', 1), [], 2026)).toEqual([2024])
})

test('extra cooks do not hide a missing paid portion', () => {
  expect(
    dutyNeeds({ portions: 5, pay_portions: 2 }, [
      ...Array(4).fill({ mode: 'cook' }),
      { mode: 'pay' }
    ])
  ).toEqual({
    cook: { have: 4, need: 3, missing: 0 },
    pay: { have: 1, need: 2, missing: 1 }
  })
})
