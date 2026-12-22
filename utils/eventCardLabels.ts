import type { TranslationKey, TranslationValues } from '@/lib/i18n/messages'
import { FamilyEvent, formatLunarDateLabel } from '@/utils/eventHelpers'
import { solarToLunar } from '@/utils/lunarCalendar'

const SPECIAL_DAY_OFFSETS = new Set([-1, 0, 1])

export function daysUntilLabel(
  days: number,
  t: (key: TranslationKey, values?: TranslationValues) => string
): string {
  if (SPECIAL_DAY_OFFSETS.has(days)) {
    return t(days === -1 ? 'yesterday' : days === 0 ? 'today' : 'tomorrow')
  }
  if (days < 0) {
    const abs = Math.abs(days)
    if (abs <= 30) return t('daysAgo', { count: abs })
    if (abs <= 60) return t('weeksAgo', { count: Math.ceil(abs / 7) })
    return t('monthsAgo', { count: Math.ceil(abs / 30) })
  }
  if (days <= 30) return t('daysFromNow', { count: days })
  if (days <= 60) return t('weeksFromNow', { count: Math.ceil(days / 7) })
  return t('monthsFromNow', { count: Math.ceil(days / 30) })
}

type Translate = (key: TranslationKey, values?: TranslationValues) => string

/**
 * What the event is, in words: "Sinh nhật …", "Giỗ …". A custom event keeps
 * its own name. The icon alone does not tell a birthday from a death
 * anniversary (nor does a screen reader).
 */
export function eventTitle(event: FamilyEvent, t: Translate): string {
  if (event.type === 'birthday') {
    return t('eventBirthdayTitle', { name: event.personName })
  }
  if (event.type === 'death_anniversary') {
    return t('eventDeathTitle', { name: event.personName })
  }
  return event.personName
}

/** Which calendar leads and which one is the small note, by event type. */
export function eventDateCalendars(type: FamilyEvent['type']): {
  primary: 'solar' | 'lunar'
  note: 'solar' | 'lunar' | null
} {
  if (type === 'death_anniversary') return { primary: 'lunar', note: 'solar' }
  if (type === 'birthday') return { primary: 'solar', note: null }
  return { primary: 'solar', note: 'lunar' }
}

type LunarLabel = NonNullable<FamilyEvent['lunarLabel']>

const WEEKDAY_KEYS = [
  'weekdaySunday',
  'weekdayMonday',
  'weekdayTuesday',
  'weekdayWednesday',
  'weekdayThursday',
  'weekdayFriday',
  'weekdaySaturday'
] as const

function lunarOf(event: FamilyEvent): LunarLabel | null {
  if (event.lunarLabel) return event.lunarLabel
  const d = event.nextOccurrence
  const l = solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate())
  return l ? { day: l.day, month: l.month, leap: l.leap } : null
}

function solarDateText(event: FamilyEvent, t: Translate, withWeekday: boolean) {
  const d = event.nextOccurrence
  const day = d.getDate().toString().padStart(2, '0')
  const month = (d.getMonth() + 1).toString().padStart(2, '0')
  const year = d.getFullYear()
  const withYear = event.type !== 'birthday'
  if (!withWeekday) return `${day}/${month}${withYear ? `/${year}` : ''}`
  return t(withYear ? 'calendarDateWithYear' : 'calendarDate', {
    weekday: t(WEEKDAY_KEYS[d.getDay()]),
    day,
    month,
    year
  })
}

function lunarText(lunar: LunarLabel, t: Translate) {
  return formatLunarDateLabel({ eventDateLabel: '', lunarLabel: lunar }, t)
}

export function formatEventDateLabel(event: FamilyEvent, t: Translate): string {
  const lunar = lunarOf(event)
  let label =
    eventDateCalendars(event.type).primary === 'lunar' && lunar
      ? t('calendarDateLunar', {
          weekday: t(WEEKDAY_KEYS[event.nextOccurrence.getDay()]),
          date: lunarText(lunar, t)
        })
      : solarDateText(event, t, true)
  if (event.approximate) label += t('approximateDateSuffix')
  if (event.recurrence && event.recurrence !== 'none') {
    label += t('recurringYearlySuffix')
  }
  return label
}

/** The other calendar, shown smaller next to the main date; null for birthdays. */
export function formatEventDateNote(
  event: FamilyEvent,
  t: Translate
): string | null {
  const lunar = lunarOf(event)
  const { primary, note } = eventDateCalendars(event.type)
  if (!note || (primary === 'lunar' && !lunar)) return null
  if (note === 'solar') {
    return t('solarDateNote', { date: solarDateText(event, t, false) })
  }
  return lunar ? t('lunarDateNote', { date: lunarText(lunar, t) }) : null
}

export function getEventYearsInfo(
  event: FamilyEvent,
  isBirthday: boolean,
  t: Translate
): string | null {
  if (!event.originYear) return null
  // Count to the year of the occurrence shown, not to the current year: an
  // event in early January is the next year's. Anniversaries use the lunar
  // year (a 12th-month anniversary in January still belongs to the old year).
  const d = event.nextOccurrence
  const isAnniversary = event.type === 'death_anniversary'
  const year = isAnniversary
    ? solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate())?.year
    : d.getFullYear()
  if (!year) return null
  const diff = year - event.originYear
  if (diff <= 0) return null
  if (isBirthday) return t('yearsOld', { count: diff })
  if (event.type === 'death_anniversary')
    return t('yearsSince', { count: diff })
  return null
}
