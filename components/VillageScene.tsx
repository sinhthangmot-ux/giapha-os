// Làng quê: mái đình cong, cây đa, tre, ruộng lúa and a low sun, drawn as a
// light inline SVG (no image request). Decorative only.
export default function VillageScene({
  className = ''
}: {
  className?: string
}) {
  return (
    <svg
      viewBox='0 0 640 220'
      className={className}
      aria-hidden='true'
      focusable='false'>
      <circle cx='470' cy='92' r='46' fill='#f3cd7e' opacity='0.55' />
      <circle cx='470' cy='92' r='30' fill='#e6ac4f' opacity='0.7' />
      <path
        d='M0 150C80 118 150 128 230 140S400 120 470 134 590 126 640 138V220H0Z'
        fill='#c9d2a0'
        opacity='0.7'
      />
      <g transform='translate(92 0)'>
        <path d='M20 186c2-30 4-48 2-70h12c-2 22 0 40 2 70Z' fill='#6f5b41' />
        <path
          d='M-18 112c-10-26 14-52 40-46 6-22 44-26 56-2 24-4 40 22 28 42 14 14 4 40-20 38-12 14-40 12-48-2-24 8-52-6-56-30Z'
          fill='#7a9a3e'
        />
        <path
          d='M8 100c6-14 26-18 38-8M52 86c10-10 28-6 34 6'
          stroke='#a7bd62'
          strokeWidth='5'
          strokeLinecap='round'
          fill='none'
        />
      </g>
      <g transform='translate(250 62)'>
        <path d='M10 118h140v10H10Z' fill='#6f5b41' />
        <path d='M22 74h116v44H22Z' fill='#e8d9b9' />
        <path d='M22 74h116v6H22Z' fill='#9b2a1c' />
        <g fill='#8f2519'>
          <rect x='34' y='82' width='7' height='36' />
          <rect x='76' y='82' width='7' height='36' />
          <rect x='119' y='82' width='7' height='36' />
        </g>
        <path d='M58 118V96h44v22Z' fill='#40331f' />
        <path
          d='M-10 76C20 74 30 58 40 46h80c10 12 20 28 50 30-12 4-26 2-36-4H26c-10 6-24 8-36 4Z'
          fill='#9b2a1c'
        />
        <path
          d='M24 46C40 40 52 28 60 14h40c8 14 20 26 36 32-20 4-36-2-48-12h-16c-12 10-28 16-48 12Z'
          fill='#b3261e'
        />
        <path
          d='M-10 76c-4-6 0-12 6-12M170 76c4-6 0-12-6-12'
          stroke='#e6b34a'
          strokeWidth='4'
          strokeLinecap='round'
          fill='none'
        />
        <circle cx='80' cy='10' r='5' fill='#e6b34a' />
      </g>
      <g stroke='#5f7f2f' strokeWidth='4' strokeLinecap='round' fill='none'>
        <path d='M520 186c4-40 2-90 8-130' />
        <path d='M540 186c-2-30 4-70 14-100' />
        <path d='M560 186c6-34 2-60 12-86' />
      </g>
      <g fill='#7a9a3e'>
        <path d='M528 64c14-6 26-2 32 6-14 4-26 2-32-6Z' />
        <path d='M554 92c12-8 26-6 34 0-14 6-26 6-34 0Z' />
        <path d='M572 106c-12-6-24-4-32 4 14 4 26 2 32-4Z' />
      </g>
      <path
        d='M0 180C120 168 240 176 360 172s200 8 280-2V220H0Z'
        fill='#a7bd62'
      />
      <path d='M0 198c120-8 240-2 360-6s200 6 280-2v30H0Z' fill='#7a9a3e' />
    </svg>
  )
}
