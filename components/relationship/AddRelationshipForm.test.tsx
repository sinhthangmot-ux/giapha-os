import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import AddRelationshipForm, {
  PickerPerson
} from '@/components/relationship/AddRelationshipForm'
import { interpolate } from '@/lib/i18n/interpolate'
import { messages } from '@/lib/i18n/messages'
import { I18nContext } from '@/lib/i18n/useI18n'

const noop = () => {}
const person = (id: string, name: string): PickerPerson => ({
  id,
  full_name: name,
  gender: 'male',
  birth_year: null,
  birth_month: null,
  birth_day: null,
  other_names: null
})

function render(direction: 'parent' | 'child' | 'spouse', n: number) {
  const dict = messages.vi
  return renderToStaticMarkup(
    <I18nContext.Provider
      value={{
        locale: 'vi',
        messages: dict,
        setLocale: noop,
        t: (key, values) => interpolate(dict[key], values)
      }}>
      <AddRelationshipForm
        newRelNote=''
        onNoteChange={noop}
        newRelDirection={direction}
        onDirectionChange={noop}
        newRelType='biological_child'
        onTypeChange={noop}
        searchTerm=''
        onSearchTermChange={noop}
        searchResults={[]}
        recentMembers={[]}
        selected={[person('a', 'Vũ Văn A'), person('b', 'Vũ Thị B')].slice(
          0,
          n
        )}
        maxSelected={direction === 'parent' ? 2 : 1}
        onTargetSelect={noop}
        onTargetRemove={noop}
        processing={false}
        onSave={noop}
        onCancel={noop}
      />
    </I18nContext.Provider>
  )
}

describe('AddRelationshipForm multi-select', () => {
  test('parent: shows both chosen people and the father-and-mother hint', () => {
    const html = render('parent', 2)
    expect(html).toContain('Vũ Văn A')
    expect(html).toContain('Vũ Thị B')
    expect(html).toContain(messages.vi.multiParentHint)
  })

  test('child: shows the several-children hint', () => {
    expect(render('child', 1)).toContain(messages.vi.multiChildHint)
  })

  test('nothing chosen: save is disabled and no chips show', () => {
    const html = render('spouse', 0)
    expect(html).toContain('disabled')
    expect(html).not.toContain('bg-mint')
  })
})
