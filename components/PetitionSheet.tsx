import type { TranslationKey } from '@/lib/i18n/messages'
import type { PetitionRole, PetitionSection } from '@/utils/petitionList'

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
  const blocks = sections.flatMap(({ depth, side, groups }) => {
    if (depth < 2)
      return groups.map((g) => ({
        title:
          depth === 0
            ? t(g.role === 'wife' ? 'petitionWife' : 'petitionHusband')
            : t(CHILD_LABELS[g.role as LabelledRole]),
        groups: [{ note: null as string | null, names: g.names }]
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

  return (
    <div className='gap-10 sm:columns-2 print:columns-2'>
      {blocks.map((b) => (
        <section key={b.title} className='mb-5 text-lg text-stone-900'>
          <h2 className='font-serif font-semibold'>{b.title}:</h2>
          {b.groups.map((g, i) => (
            <div
              key={i}
              className='mt-1 ml-5 flex break-inside-avoid items-center gap-3'>
              <ul>
                {g.names.map((name, j) => (
                  <li key={j}>{name}</li>
                ))}
              </ul>
              {g.note && (
                <span
                  className={
                    g.names.length > 1
                      ? '[align-content:center] self-stretch border-l border-stone-400 pl-2 text-base text-stone-600'
                      : 'text-base text-stone-600'
                  }>
                  ({g.note})
                </span>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
