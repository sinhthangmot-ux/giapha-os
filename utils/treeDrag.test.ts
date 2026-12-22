import { describe, expect, test } from 'bun:test'

import { MOVE_TOLERANCE_PX, movedTooFar } from '@/utils/treeDrag'

describe('movedTooFar', () => {
  test('a still or tiny wobble keeps the press', () => {
    expect(movedTooFar(0, 0)).toBe(false)
    expect(movedTooFar(MOVE_TOLERANCE_PX, 0)).toBe(false)
    expect(movedTooFar(3, 3)).toBe(false)
  })

  test('a real move, in any direction, becomes a pan', () => {
    expect(movedTooFar(MOVE_TOLERANCE_PX + 1, 0)).toBe(true)
    expect(movedTooFar(0, -20)).toBe(true)
    expect(movedTooFar(7, 7)).toBe(true)
  })
})
