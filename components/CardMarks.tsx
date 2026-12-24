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
