export interface RitualEvent {
  id: string
  name: string
  event_date: string
  location: string | null
  portions: number | null
  pay_portions: number | null
  has_offerings: boolean | null
  recurrence?: string | null
}
export interface RitualDuty {
  event_id: string
  year: number
  person_id: string
  mode: 'cook' | 'pay'
  done: boolean
}
export interface RitualOffering {
  event_id: string
  year: number
  person_id: string | null
  donor_name: string | null
  amount: number
  in_kind: string | null
}

export interface DutyNeeds {
  cook: { have: number; need: number; missing: number }
  pay: { have: number; need: number; missing: number }
}

/** Portions to cook and to pay for: how many are set, assigned and missing. */
export function dutyNeeds(
  event: Pick<RitualEvent, 'portions' | 'pay_portions'>,
  duties: { mode: 'cook' | 'pay' }[]
): DutyNeeds {
  const payNeed = event.pay_portions ?? 0
  const side = (mode: 'cook' | 'pay', need: number) => {
    const have = duties.filter((d) => d.mode === mode).length
    return { have, need, missing: Math.max(0, need - have) }
  }
  return {
    cook: side('cook', (event.portions ?? 0) - payNeed),
    pay: side('pay', payNeed)
  }
}

export interface RitualRow {
  event: RitualEvent
  year: number
  duties: RitualDuty[]
  offerings: RitualOffering[]
  done: number
  needs: DutyNeeds
  offeringTotal: number
}

/**
 * The years a ceremony can be shown for: those that already hold a list, plus
 * the current year for a yearly event (a one-off event only has its own year).
 */
export function ritualYears(
  event: Pick<RitualEvent, 'event_date' | 'recurrence'>,
  dataYears: number[],
  currentYear: number
): number[] {
  const own = Number(event.event_date.slice(0, 4))
  const years = new Set(dataYears)
  if (!event.recurrence || event.recurrence === 'none') years.add(own)
  else years.add(currentYear)
  return [...years].sort((a, b) => b - a)
}

/** One row per ceremony and year, newest first, with the numbers the list shows. */
export function summarizeRituals(
  events: RitualEvent[],
  duties: RitualDuty[],
  offerings: RitualOffering[],
  currentYear: number
): RitualRow[] {
  const rows: RitualRow[] = []
  for (const event of events) {
    const d = duties.filter((x) => x.event_id === event.id)
    const o = offerings.filter((x) => x.event_id === event.id)
    const years = ritualYears(
      event,
      [...d.map((x) => x.year), ...o.map((x) => x.year)],
      currentYear
    )
    for (const year of years) {
      const dy = d.filter((x) => x.year === year)
      const oy = o.filter((x) => x.year === year)
      rows.push({
        event,
        year,
        duties: dy,
        offerings: oy,
        done: dy.filter((x) => x.done).length,
        needs: dutyNeeds(event, dy),
        offeringTotal: oy.reduce((s, x) => s + Number(x.amount), 0)
      })
    }
  }
  return rows.sort(
    (a, b) =>
      b.year - a.year || b.event.event_date.localeCompare(a.event.event_date)
  )
}
