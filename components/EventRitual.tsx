'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { useUser } from '@/components/UserProvider'
import { useI18n } from '@/lib/i18n/useI18n'
import { rotation, suggestDuties, type DinhLite } from '@/utils/dutyRotation'
import { dutyNeeds } from '@/utils/ritualSummary'

interface Person extends DinhLite {
  gender: string
  is_in_law: boolean
  is_deceased: boolean
  joined_clan: boolean | null
}
interface Duty {
  id: string
  person_id: string
  cycle: number
  mode: 'cook' | 'pay'
  done: boolean
}
interface Offering {
  id: string
  person_id: string | null
  donor_name: string | null
  amount: number
  in_kind: string | null
  note: string | null
}

const fmt = (n: number) => n.toLocaleString('vi-VN')

export default function EventRitual({
  event,
  year,
  years,
  duties,
  offerings,
  allDuties,
  persons
}: {
  event: {
    id: string
    name: string
    event_date: string
    location: string | null
    portions: number | null
    pay_portions: number | null
    has_offerings: boolean | null
  }
  year: number
  years: number[]
  duties: Duty[]
  offerings: Offering[]
  allDuties: { person_id: string; cycle: number }[]
  persons: Person[]
}) {
  const { t } = useI18n()
  const router = useRouter()
  const { canManageClan, supabase } = useUser()
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState('')
  const [donor, setDonor] = useState('')
  const [amount, setAmount] = useState('')
  const [inKind, setInKind] = useState('')
  const [note, setNote] = useState('')

  const name = (id: string) => persons.find((p) => p.id === id)?.full_name ?? ''
  const dinh = persons.filter(
    (p) =>
      p.gender === 'male' && !p.is_in_law && !p.is_deceased && p.joined_clan
  )
  const portions = event.portions ?? 0
  const onEvent = new Set(duties.map((d) => d.person_id))
  const { cycle, candidates } = rotation(dinh, allDuties)
  const open = candidates.filter((p) => !onEvent.has(p.id))
  const { cook, pay } = dutyNeeds(event, duties)
  const missing = cook.missing + pay.missing
  // The nth man added: cooked portions are filled first, then the paid ones.
  const modeFor = (n: number) =>
    n >= cook.missing && n < missing ? 'pay' : 'cook'

  const run = async (
    job: PromiseLike<{ error: { message: string } | null }>
  ) => {
    const { error: e } = await job
    if (e) setError(e.message)
    else {
      setError(null)
      router.refresh()
    }
  }

  const addDuty = (personId: string, c: number) =>
    run(
      supabase.from('event_duties').insert({
        event_id: event.id,
        year,
        person_id: personId,
        cycle: c,
        mode: modeFor(0)
      })
    )

  const suggest = () => {
    const rows = suggestDuties(dinh, allDuties, missing, new Set(onEvent)).map(
      (d, i) => ({ event_id: event.id, year, ...d, mode: modeFor(i) })
    )
    if (rows.length > 0) run(supabase.from('event_duties').insert(rows))
  }

  const addOffering = () => {
    const typed = donor.trim()
    const matches = persons.filter((p) => p.full_name === typed)
    const value = Number(amount.replace(/\D/g, '')) || 0
    if (!typed && !inKind.trim() && value === 0) return
    run(
      supabase.from('event_offerings').insert({
        event_id: event.id,
        year,
        person_id: matches.length === 1 ? matches[0].id : null,
        donor_name: typed || null,
        amount: value,
        in_kind: inKind.trim() || null,
        note: note.trim() || null
      })
    ).then(() => {
      setDonor('')
      setAmount('')
      setInKind('')
      setNote('')
    })
  }

  const totalAmount = offerings.reduce((s, o) => s + Number(o.amount), 0)

  return (
    <div className='space-y-4 pt-2'>
      <div>
        <h1 className='title'>
          {event.name} {year}
        </h1>
        {years.length > 1 && (
          <div className='mt-2 flex flex-wrap gap-2'>
            {years.map((y) => (
              <Link
                key={y}
                href={`/dashboard/events/${event.id}?year=${y}`}
                className={`rounded-lg px-3 py-1 text-sm font-medium ${y === year ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-700 hover:bg-amber-100'}`}>
                {y}
              </Link>
            ))}
          </div>
        )}
        <p className='text-sm text-stone-500'>
          {event.event_date}
          {event.location ? ` · ${event.location}` : ''}
        </p>
      </div>
      {error && <p className='text-sm text-rose-700'>{error}</p>}

      {portions > 0 && (
        <section className='card-feature space-y-3'>
          <h2 className='text-lg font-semibold text-stone-800'>
            {t('dutyTitle')} ({duties.length}/{portions})
          </h2>
          <p className='text-sm font-medium text-stone-700'>
            {t('dutyCook')} {cook.have}/{cook.need} · {t('dutyPay')} {pay.have}/
            {pay.need}
          </p>
          <p className='text-sm text-stone-500'>
            {t('dutyHint', { count: dinh.length })}
          </p>
          <ul className='divide-y divide-stone-100'>
            {duties.map((d) => (
              <li key={d.id} className='flex flex-wrap items-center gap-2 py-2'>
                <span className='min-w-0 flex-1 font-medium'>
                  {name(d.person_id)}
                  <span className='ml-2 text-xs text-stone-400'>
                    {t('dutyCycle', { cycle: d.cycle })}
                  </span>
                </span>
                {canManageClan ? (
                  <>
                    <select
                      value={d.mode}
                      onChange={(e) =>
                        run(
                          supabase
                            .from('event_duties')
                            .update({ mode: e.target.value })
                            .eq('id', d.id)
                        )
                      }
                      className='rounded-md border border-stone-200 px-2 py-1 text-sm'>
                      <option value='cook'>{t('dutyCook')}</option>
                      <option value='pay'>{t('dutyPay')}</option>
                    </select>
                    <label className='flex items-center gap-1 text-sm'>
                      <input
                        type='checkbox'
                        checked={d.done}
                        onChange={(e) =>
                          run(
                            supabase
                              .from('event_duties')
                              .update({ done: e.target.checked })
                              .eq('id', d.id)
                          )
                        }
                      />
                      {t('dutyDone')}
                    </label>
                    <button
                      type='button'
                      className='text-sm text-rose-700'
                      onClick={() =>
                        run(
                          supabase.from('event_duties').delete().eq('id', d.id)
                        )
                      }>
                      {t('delete')}
                    </button>
                  </>
                ) : (
                  <span className='text-sm text-stone-600'>
                    {d.mode === 'cook' ? t('dutyCook') : t('dutyPay')}
                    {d.done ? ' ✓' : ''}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {missing > 0 && (
            <p className='text-sm font-medium text-amber-700'>
              {t('dutyMissing', { cook: cook.missing, pay: pay.missing })}
            </p>
          )}
          {canManageClan && (
            <div className='flex flex-wrap items-center gap-2'>
              <select
                value={pick}
                onChange={(e) => setPick(e.target.value)}
                className='min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-base'>
                <option value=''>
                  {t('dutyPick', { cycle, count: open.length })}
                </option>
                {open.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.generation
                      ? ` · ${t('generationLabel', { generation: p.generation })}`
                      : ''}
                    {p.birth_year ? ` · ${p.birth_year}` : ''}
                  </option>
                ))}
              </select>
              <button
                type='button'
                disabled={!pick}
                className='btn-primary'
                onClick={() => {
                  addDuty(pick, cycle)
                  setPick('')
                }}>
                {t('dutyAdd')}
              </button>
              {missing > 0 && (
                <button type='button' className='btn-amber' onClick={suggest}>
                  {t('dutySuggest', { count: missing })}
                </button>
              )}
            </div>
          )}
          <p className='text-xs text-stone-500'>
            {t('dutyLeftover', { count: dinh.length })}
          </p>
        </section>
      )}

      {event.has_offerings && (
        <section className='card-feature space-y-3'>
          <h2 className='text-lg font-semibold text-stone-800'>
            {t('offeringTitle')}
          </h2>
          <p className='text-sm text-stone-600'>
            {t('offeringTotal')}: <b>{fmt(totalAmount)} đ</b> ·{' '}
            {offerings.length}
          </p>
          <ul className='divide-y divide-stone-100'>
            {offerings.map((o) => (
              <li key={o.id} className='flex flex-wrap items-center gap-2 py-2'>
                <span className='min-w-0 flex-1'>
                  <b>{o.person_id ? name(o.person_id) : o.donor_name}</b>
                  {o.amount > 0 && ` · ${fmt(Number(o.amount))} đ`}
                  {o.in_kind && ` · ${o.in_kind}`}
                  {o.note && (
                    <span className='block text-sm text-stone-500'>
                      {o.note}
                    </span>
                  )}
                </span>
                {canManageClan && (
                  <button
                    type='button'
                    className='text-sm text-rose-700'
                    onClick={() =>
                      run(
                        supabase.from('event_offerings').delete().eq('id', o.id)
                      )
                    }>
                    {t('delete')}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canManageClan && (
            <div className='space-y-2'>
              <input
                list='offering-donors'
                value={donor}
                onChange={(e) => setDonor(e.target.value)}
                placeholder={t('offeringDonor')}
                className='w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base'
              />
              <datalist id='offering-donors'>
                {persons.map((p) => (
                  <option key={p.id} value={p.full_name} />
                ))}
              </datalist>
              <div className='flex flex-wrap gap-2'>
                <input
                  inputMode='numeric'
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={t('offeringAmount')}
                  className='w-40 rounded-xl border border-stone-200 bg-white px-3 py-2 text-base'
                />
                <input
                  value={inKind}
                  onChange={(e) => setInKind(e.target.value)}
                  placeholder={t('offeringInKind')}
                  className='min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-base'
                />
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('offeringNote')}
                className='w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base'
              />
              <button
                type='button'
                className='btn-primary'
                onClick={addOffering}>
                {t('offeringAdd')}
              </button>
            </div>
          )}
        </section>
      )}

      {portions === 0 && !event.has_offerings && (
        <p className='text-sm text-stone-500'>{t('ritualEmpty')}</p>
      )}
    </div>
  )
}
