import type { TranslationKey } from '@/lib/i18n/messages'
import {
  leadCount,
  printSize,
  splitColumns,
  type PetitionRole,
  type PetitionSection
} from '@/utils/petitionList'

// 'blood' only appears from great-grandchildren down, without a label.
type LabelledRole = Exclude<PetitionRole, 'blood'>

const CHILD_LABELS: Record<LabelledRole, TranslationKey> = {
  male: 'petitionSons',
  wife: 'petitionDaughtersInLaw',
  female: 'petitionDaughters',
  husband: 'petitionSonsInLaw'
}
const GRANDCHILD_NOTES: Record<LabelledRole, TranslationKey> = {
  male: 'petitionGrandson',
  female: 'petitionGranddaughter',
  wife: 'petitionGrandDaughterInLaw',
  husband: 'petitionGrandSonInLaw'
}

/** The names, laid out like the handwritten list copied into a petition. */
export default function PetitionSheet({
  sections,
  t
}: {
  sections: PetitionSection[]
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}) {
  // One block per heading: spouse and children have one for each role.
  const blocks = sections.flatMap<SheetBlock>(({ depth, side, groups }) => {
    if (depth < 2)
      return groups.map((g) => ({
        title:
          depth === 0
            ? t(g.role === 'wife' ? 'petitionWife' : 'petitionHusband')
            : t(CHILD_LABELS[g.role as LabelledRole]),
        groups: [{ note: null, names: g.names }]
      }))
    const inner = side === 'inner'
    const title =
      depth === 2
        ? t(inner ? 'petitionInner2' : 'petitionOuter2')
        : depth === 3
          ? t(inner ? 'petitionInner3' : 'petitionOuter3')
          : depth === 4
            ? t(inner ? 'petitionInner4' : 'petitionOuter4')
            : t(inner ? 'petitionInnerDeep' : 'petitionOuterDeep', { n: depth })
    return [
      {
        title,
        groups: groups.map((g) => ({
          note:
            depth === 2
              ? t(GRANDCHILD_NOTES[g.role as LabelledRole])
              : g.role === 'wife'
                ? t('petitionInLawWife')
                : g.role === 'husband'
                  ? t('petitionInLawHusband')
                  : null,
          names: g.names
        }))
      }
    ]
  })

  return <SheetColumns blocks={blocks} />
}

interface SheetBlock {
  title: string
  groups: { note: string | null; names: string[] }[]
}

/** Headings with their names in two columns, sized to print on one page. */
export function SheetColumns({ blocks }: { blocks: SheetBlock[] }) {
  // Pieces that are never cut: a heading with its first names, then each
  // remaining group. Real columns, because Safari ignores CSS columns in print.
  const pieces = blocks.flatMap((b) => {
    const lead = leadCount(b.groups.map((g) => g.names.length))
    const rest = b.groups.slice(lead).map((g) => ({ title: '', groups: [g] }))
    return [{ title: b.title, groups: b.groups.slice(0, lead) }, ...rest]
  })
  const heights = pieces.map(
    (p) =>
      (p.title ? 2.5 : 0) +
      p.groups.reduce((sum, g) => sum + 0.2 + 1.5 * g.names.length, 0)
  )
  const { split, tallest } = splitColumns(heights)

  return (
    <div
      className='flex flex-col gap-x-10 text-lg leading-normal text-stone-900 in-data-capture:flex-row sm:flex-row print:flex-row print:gap-x-6 print:text-(length:--sheet-size)'
      style={
        {
          '--sheet-size': `${printSize(tallest)}pt`
        } as React.CSSProperties
      }>
      {[pieces.slice(0, split), pieces.slice(split)].map((column, c) => (
        <div key={c} className='min-w-0 flex-1'>
          {column.map((p, i) => (
            <section
              key={i}
              className={
                p.title && i > 0
                  ? 'mt-[1em]'
                  : c > 0 && i === 0
                    ? 'mt-[1em] in-data-capture:mt-0 sm:mt-0 print:mt-0'
                    : ''
              }>
              {p.title && (
                <h2 className='font-serif font-semibold'>{p.title}:</h2>
              )}
              {p.groups.map((g, k) => (
                <div
                  key={k}
                  className='mt-[0.2em] ml-[1.1em] flex break-inside-avoid items-center gap-3 print:whitespace-nowrap'>
                  <ul>
                    {g.names.map((name, j) => (
                      <li key={j}>{name}</li>
                    ))}
                  </ul>
                  {g.note && (
                    <span
                      className={
                        g.names.length > 1
                          ? '[align-content:center] self-stretch border-l border-stone-400 pl-2 text-[0.9em] text-stone-600'
                          : 'text-[0.9em] text-stone-600'
                      }>
                      ({g.note})
                    </span>
                  )}
                </div>
              ))}
            </section>
          ))}
        </div>
      ))}
    </div>
  )
}
