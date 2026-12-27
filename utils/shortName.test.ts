import { expect, test } from 'bun:test'

import { shortName } from './shortName'

const within = (max: number) => (s: string) => s.length <= max

test('abbreviates from the surname on, only as far as needed', () => {
  const name = 'Nguyễn Đức Nhật Minh'
  expect(shortName(name, within(20))).toBe(name)
  expect(shortName(name, within(17))).toBe('Ng~ Đức Nhật Minh')
  expect(shortName(name, within(15))).toBe('Ng~ Đc Nht Minh')
  // Then first consonants only; leaving words out comes last.
  expect(shortName(name, within(13))).toBe('Ng~ Đ Nh Minh')
  expect(shortName('Vũ Ngọc Bảo Khanh', within(14))).toBe('Vũ Ng B Khanh')
  expect(shortName('Nguyễn Thị Kiều Vân', within(11))).toBe('Ng~ T K Vân')
  expect(shortName(name, within(8))).toBe('Ng~ Minh')
})

test('uses first and last consonants, and ~ only for the ngã tone', () => {
  const short = (word: string) =>
    shortName(`${word} An`, (s) => s.length < word.length + 3).slice(0, -3)
  expect(
    ['Nguyễn', 'Hữu', 'Trương', 'Ngọc', 'Hoàng', 'Thị', 'Đức.'].map(short)
  ).toEqual(['Ng~', 'H~', 'Trg', 'Ngc', 'Hg', 'T', 'Đc'])
  // Decomposed text (typed on some keyboards) gives the same result.
  expect(short('Nguyễn'.normalize('NFD'))).toBe('Ng~')
  expect(['Vũ', 'Lê', 'Kiều'].map(short)).toEqual(['Vũ', 'Lê', 'Kiều'])
})
