import { expect, test } from 'bun:test'

import { viewerExpandedIds } from './mindmapDefaultExpanded'

const m = new Map(
  Object.entries({
    r: ['a', 'b'],
    a: ['a1', 'a2'],
    b: ['b1'],
    a1: ['x'],
    b1: ['y']
  }).map(([k, v]) => [k, v.map((id) => ({ id }))])
)

test('opens root->viewer chain and viewer descendants only', () => {
  expect([...viewerExpandedIds(m, 'r', ['a1'])].sort()).toEqual([
    'a',
    'a1',
    'r'
  ])
  expect([...viewerExpandedIds(m, 'r', ['a'])].sort()).toEqual(['a', 'a1', 'r'])
})

test('no viewer or unknown viewer: only the root', () => {
  expect([...viewerExpandedIds(m, 'r', [])]).toEqual(['r'])
  expect([...viewerExpandedIds(m, 'r', ['zzz'])]).toEqual(['r'])
})

test('spouse fallback id', () => {
  expect([...viewerExpandedIds(m, 'r', ['sp', 'b1'])].sort()).toEqual([
    'b',
    'b1',
    'r'
  ])
})
