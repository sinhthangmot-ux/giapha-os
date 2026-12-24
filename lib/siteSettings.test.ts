import { describe, expect, test } from 'bun:test'

import {
  resolveSiteSettings,
  splitSiteName,
  validateSiteSettings
} from './siteSettings'

const DEFAULT = 'Vũ Đại Tộc Làng Phú Mỹ'
const empty = {
  siteName: 'A',
  sitePlace: '',
  aboutClan: '',
  aboutHistory: '',
  aboutNotables: '',
  allowDescendantEdit: false
}

describe('siteSettings', () => {
  test('splits the default name into name and place', () => {
    expect(splitSiteName(DEFAULT)).toEqual({
      name: 'Vũ Đại Tộc',
      place: 'Làng Phú Mỹ'
    })
    expect(splitSiteName('Họ Nguyễn')).toEqual({ name: 'Họ Nguyễn', place: '' })
  })

  test('falls back to defaults when there is no row', () => {
    expect(resolveSiteSettings(null, DEFAULT)).toMatchObject({
      siteName: 'Vũ Đại Tộc',
      sitePlace: 'Làng Phú Mỹ',
      aboutClan: ''
    })
    expect(resolveSiteSettings({ site_name: '  ' }, DEFAULT).siteName).toBe(
      'Vũ Đại Tộc'
    )
  })

  test('saved values win, empty saved place stays empty', () => {
    const s = resolveSiteSettings(
      { site_name: 'Họ Vũ', site_place: null, about_clan: 'x' },
      DEFAULT
    )
    expect(s).toMatchObject({
      siteName: 'Họ Vũ',
      sitePlace: '',
      aboutClan: 'x'
    })
  })

  test('the descendant edit option is on only when saved as true', () => {
    expect(resolveSiteSettings(null, DEFAULT).allowDescendantEdit).toBe(false)
    expect(
      resolveSiteSettings({ allow_descendant_edit: true }, DEFAULT)
        .allowDescendantEdit
    ).toBe(true)
  })

  test('validates and trims', () => {
    expect(validateSiteSettings({ ...empty, siteName: '  Họ Vũ ' })).toEqual({
      value: { ...empty, siteName: 'Họ Vũ' }
    })
    expect(validateSiteSettings({ ...empty, siteName: ' ' })).toEqual({
      error: 'nameRequired'
    })
    expect(
      validateSiteSettings({ ...empty, aboutClan: 'x'.repeat(8001) })
    ).toEqual({ error: 'tooLong' })
    expect(
      validateSiteSettings({ ...empty, sitePlace: 'x'.repeat(101) })
    ).toEqual({ error: 'tooLong' })
  })
})
