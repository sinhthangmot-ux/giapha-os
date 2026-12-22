// Small marks shared by the person cards (tree, mind map, list).

// Square seal with the generation number, top right of the card: bright green
// while the person is alive, grey once they have died. A null generation draws
// the square without a number (an in-law who has no generation).
export function GenerationSeal({
  generation,
  deceased
}: {
  generation: number | null
  deceased?: boolean
}) {
  return (
    <span
      title={generation == null ? undefined : `#${generation}`}
      className={`absolute -top-1.5 -right-1.5 z-30 flex size-5 rotate-6 items-center justify-center rounded-[3px] text-[11px] leading-none font-extrabold shadow-sm ${deceased ? 'bg-gray-500 text-white' : 'bg-[#58d68d]/90 text-[#0b3d20] ring-1 ring-[#1f8a4c]/50'}`}>
      {generation}
    </span>
  )
}

// A grey diagonal band across the top left corner marks someone who has died;
// it sits above the avatar.
export function DeceasedBand() {
  return (
    <span
      aria-hidden='true'
      className='pointer-events-none absolute top-0 left-0 z-40 size-9 overflow-hidden rounded-tl-[inherit]'>
      <span
        className='absolute h-3 w-14 bg-gray-500/90'
        style={{
          left: 12,
          top: 12,
          transform: 'translate(-50%, -50%) rotate(-45deg)'
        }}
      />
    </span>
  )
}
