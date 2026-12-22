// Press-and-hold drag of a person card in the family tree. A quick drag still
// pans the canvas, so the drag only starts after the press has been held still.
export const LONG_PRESS_MS = 450
export const MOVE_TOLERANCE_PX = 8

/** True when a pointer moved far enough from where it went down to be a pan. */
export function movedTooFar(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > MOVE_TOLERANCE_PX
}

/** The person card under a screen point, or null. */
export function cardAt(x: number, y: number): HTMLElement | null {
  return (
    document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-person-id]') ??
    null
  )
}
