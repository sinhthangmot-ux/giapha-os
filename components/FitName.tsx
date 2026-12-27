'use client'

import { useEffect, useRef, useState } from 'react'

import { shortName } from '@/utils/shortName'

let canvas: CanvasRenderingContext2D | null = null

/**
 * A name on one line that abbreviates its first words ("Nguyễn" → "Ng~") when
 * the parent is too narrow for all of it. The full name stays in the tooltip.
 */
export default function FitName({
  name,
  prefix = '',
  sealed = false
}: {
  name: string
  prefix?: string
  /** Keeps clear of the generation seal in the card's corner. */
  sealed?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [short, setShort] = useState({ name, text: name })

  useEffect(() => {
    const el = ref.current
    canvas ??= document.createElement('canvas').getContext('2d')
    const ctx = canvas
    if (!el || !ctx) return
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(el)
    let width = 0
    const update = () => {
      if (width === 0) return
      ctx.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
      // Half a pixel spare: canvas and layout round text widths differently.
      const text = shortName(
        name,
        (s) => ctx.measureText(prefix + s).width <= width - 0.5
      )
      setShort((prev) =>
        prev.name === name && prev.text === text ? prev : { name, text }
      )
    }
    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      update()
    })
    observer.observe(el)
    // The web font may arrive after the first measurement.
    let active = true
    document.fonts.ready.then(() => active && update())
    return () => {
      active = false
      observer.disconnect()
    }
  }, [name, prefix])

  const text = short.name === name ? short.text : name
  return (
    <span
      ref={ref}
      title={name}
      className={`block truncate ${sealed ? 'pr-2' : ''}`}>
      {prefix}
      {text === name ? (
        name
      ) : (
        <>
          <span aria-hidden='true'>{text}</span>
          <span className='sr-only'>{name}</span>
        </>
      )}
    </span>
  )
}
