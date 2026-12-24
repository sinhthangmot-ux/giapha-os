import { expect, test } from 'bun:test'

import { avatarBorder, avatarRing, avatarStroke } from './personStatus'

test('alive is green, deceased (flag or death year) is grey', () => {
  expect(avatarRing({})).toContain('3ecf7e')
  expect(avatarRing({ is_deceased: true })).toBe('ring-[3px] ring-gray-600')
  expect(avatarBorder({ death_year: 1990 })).toBe('border-gray-600')
  expect(avatarStroke({ is_deceased: false })).toBe('#3ecf7e')
})
