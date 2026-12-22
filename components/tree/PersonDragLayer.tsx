'use client'

import { RefObject, useEffect, useState } from 'react'

import DropRelationDialog from '@/components/tree/DropRelationDialog'
import { Person } from '@/types'
import { cardAt, LONG_PRESS_MS, movedTooFar } from '@/utils/treeDrag'

interface Ghost {
  sourceId: string
  x: number
  y: number
}

/**
 * Press and hold a person card in the tree, drag it onto another card and
 * release: a dialog asks how the two are related. Works with mouse and touch.
 * shortcut: no edge auto-scroll while dragging, add it when trees get large.
 */
export default function PersonDragLayer({
  containerRef,
  personsMap
}: {
  containerRef: RefObject<HTMLDivElement | null>
  personsMap: Map<string, Person>
}) {
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const [drop, setDrop] = useState<{ sourceId: string; targetId: string }>()

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let timer: number | undefined
    let pending: {
      id: string
      pointerId: number
      x: number
      y: number
    } | null = null
    let active: { id: string; pointerId: number } | null = null
    let hovered: Element | null = null
    let suppressClick = false

    const mark = (target: Element | null) => {
      if (hovered === target) return
      hovered?.removeAttribute('data-drop-target')
      target?.setAttribute('data-drop-target', 'true')
      hovered = target
    }
    const end = () => {
      window.clearTimeout(timer)
      pending = null
      active = null
      mark(null)
      document.body.classList.remove('person-dragging')
      setGhost(null)
    }

    const onDown = (e: PointerEvent) => {
      if (active || (e.pointerType === 'mouse' && e.button !== 0)) return
      const card = (e.target as Element).closest<HTMLElement>(
        '[data-person-id]'
      )
      if (!card?.dataset.personId) return
      const start = {
        id: card.dataset.personId,
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY
      }
      pending = start
      timer = window.setTimeout(() => {
        if (pending !== start) return
        active = { id: start.id, pointerId: start.pointerId }
        document.body.classList.add('person-dragging')
        navigator.vibrate?.(20)
        setGhost({ sourceId: start.id, x: start.x, y: start.y })
      }, LONG_PRESS_MS)
    }

    const onMove = (e: PointerEvent) => {
      if (pending && !active) {
        if (movedTooFar(e.clientX - pending.x, e.clientY - pending.y)) {
          window.clearTimeout(timer)
          pending = null
        }
        return
      }
      if (!active || e.pointerId !== active.pointerId) return
      // Keep the canvas from panning while a card is being dragged.
      e.stopPropagation()
      e.preventDefault()
      setGhost({ sourceId: active.id, x: e.clientX, y: e.clientY })
      const over = cardAt(e.clientX, e.clientY)
      mark(over?.dataset.personId === active.id ? null : over)
    }

    const onUp = (e: PointerEvent) => {
      if (!active) {
        window.clearTimeout(timer)
        pending = null
        return
      }
      if (e.pointerId !== active.pointerId) return
      const targetId = cardAt(e.clientX, e.clientY)?.dataset.personId
      if (targetId && targetId !== active.id) {
        setDrop({ sourceId: active.id, targetId })
      }
      // The release would otherwise "click" the card and open its profile.
      suppressClick = true
      window.setTimeout(() => (suppressClick = false), 300)
      end()
    }

    const onClick = (e: MouseEvent) => {
      if (!suppressClick) return
      suppressClick = false
      e.stopPropagation()
      e.preventDefault()
    }
    const onTouchMove = (e: TouchEvent) => {
      if (active && e.cancelable) e.preventDefault()
    }
    const onContextMenu = (e: Event) => {
      if (active || pending) e.preventDefault() // long-press menu on phones
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end()
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', end, true)
    window.addEventListener('click', onClick, true)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('keydown', onKey)
    return () => {
      end()
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', end, true)
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('keydown', onKey)
    }
  }, [containerRef])

  const source = drop && personsMap.get(drop.sourceId)
  const target = drop && personsMap.get(drop.targetId)

  return (
    <>
      {ghost && (
        <div
          aria-hidden='true'
          className='pointer-events-none fixed z-[100] -translate-x-1/2 -translate-y-full rounded-full bg-leaf px-4 py-2 text-sm font-medium text-white shadow-soft-hover'
          style={{ left: ghost.x, top: ghost.y - 8 }}>
          {personsMap.get(ghost.sourceId)?.full_name}
        </div>
      )}
      {source && target && (
        <DropRelationDialog
          source={source}
          target={target}
          onClose={() => setDrop(undefined)}
        />
      )}
    </>
  )
}
