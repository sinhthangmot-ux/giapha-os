// Đình làng drawn in the same language as the lotus: one colour, outline plus
// a 10% fill, fine "vein" lines at 70%. The roofs are petal-shaped curves with
// tile lines fanning out like veins. Decorative; use it large.
const GROUND = 'var(--color-neutral)'

interface RoofSpec {
  ridgeHalf: number // half length of the ridge
  eaveHalf: number // half length of the eave edge
  tip: number // how far the curled corners reach beyond the eave
  top: number // y of the ridge
  bottom: number // y of the eave
}

function roof({ ridgeHalf, eaveHalf, tip, top, bottom }: RoofSpec) {
  const c = 420
  const rl = c - ridgeHalf
  const rr = c + ridgeHalf
  const el = c - eaveHalf
  const er = c + eaveHalf
  const tl = el - tip
  const tr = er + tip
  const lift = 34 // how high the corners curl above the eave
  const shape =
    `M${tl} ${bottom - lift}` +
    `C${tl + 40} ${bottom - 4} ${el - 30} ${bottom + 8} ${el + 20} ${bottom + 4}` +
    `L${er - 20} ${bottom + 4}` +
    `C${er + 30} ${bottom + 8} ${tr - 40} ${bottom - 4} ${tr} ${bottom - lift}` +
    `C${tr - 30} ${bottom - lift} ${tr - 60} ${bottom - lift - 24} ${er - 10} ${top + 50}` +
    `C${er - 40} ${top + 14} ${rr + 20} ${top + 2} ${rr} ${top}` +
    `L${rl} ${top}` +
    `C${rl - 20} ${top + 2} ${el + 40} ${top + 14} ${el + 10} ${top + 50}` +
    `C${tl + 60} ${bottom - lift - 24} ${tl + 30} ${bottom - lift} ${tl} ${bottom - lift}Z`
  // tile lines: from the ridge down to the eave, fanning outward
  const veins: string[] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1) - 0.5 // -0.5 .. 0.5
    const x0 = c + f * 2 * ridgeHalf * 0.96
    const x1 = c + f * 2 * eaveHalf * 0.96
    veins.push(
      `M${x0} ${top + 4}Q${(x0 + x1) / 2 + f * 18} ${(top + bottom) / 2 + 6} ${x1} ${bottom + 1}`
    )
  }
  return { shape, veins: veins.join('') }
}

const LOWER = roof({
  ridgeHalf: 190,
  eaveHalf: 300,
  tip: 70,
  top: 215,
  bottom: 330
})
const UPPER = roof({
  ridgeHalf: 110,
  eaveHalf: 190,
  tip: 50,
  top: 120,
  bottom: 205
})

export default function Dinh({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox='0 40 840 560'
      className={`dinh ${className}`}
      aria-hidden='true'
      focusable='false'>
      <g
        stroke='currentColor'
        strokeLinejoin='round'
        strokeLinecap='round'
        fill='none'>
        {/* platform: three steps */}
        {[
          [150, 535, 540, 24],
          [118, 559, 604, 24]
        ].map(([x, y, w, h]) => (
          <g key={y}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={GROUND}
              stroke='none'
            />
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill='currentColor'
              fillOpacity={0.1}
              strokeWidth={3}
            />
          </g>
        ))}

        {/* body: wall, six columns, door arch, lattice */}
        <rect
          x='190'
          y='334'
          width='460'
          height='201'
          fill={GROUND}
          stroke='none'
        />
        <rect
          x='190'
          y='334'
          width='460'
          height='201'
          fill='currentColor'
          fillOpacity={0.1}
          strokeWidth={3}
        />
        {[190, 266, 342, 478, 554, 630].map((x) => (
          <rect
            key={x}
            x={x}
            y='334'
            width='20'
            height='201'
            fill='currentColor'
            fillOpacity={0.16}
            strokeWidth={3}
          />
        ))}
        <path
          d='M365 535V420Q420 360 475 420V535'
          strokeWidth={3}
          fill={GROUND}
        />
        <path
          d='M365 535V420Q420 360 475 420V535'
          fill='currentColor'
          fillOpacity={0.16}
          strokeWidth={3}
        />
        <path
          d='M420 372V535M392 400V535M448 400V535'
          strokeWidth={1.6}
          strokeOpacity={0.7}
        />
        {/* lattice windows */}
        <g strokeWidth={1.6} strokeOpacity={0.7}>
          {[
            [214, 342],
            [494, 574]
          ].map(([a, b]) => (
            <g key={a}>
              <path
                d={`M${a + 10} 380H${b - 10}M${a + 10} 420H${b - 10}M${a + 10} 460H${b - 10}`}
              />
              <path
                d={`M${a + 22} 372V500M${a + 42} 372V500M${a + 62} 372V500`}
              />
            </g>
          ))}
        </g>

        {/* lower roof */}
        <path d={LOWER.shape} fill={GROUND} stroke='none' />
        <path
          d={LOWER.shape}
          fill='currentColor'
          fillOpacity={0.1}
          strokeWidth={3}
        />
        <path d={LOWER.veins} strokeWidth={1.6} strokeOpacity={0.7} />

        {/* upper roof with a small lotus-seed medallion on its gable */}
        <path d={UPPER.shape} fill={GROUND} stroke='none' />
        <path
          d={UPPER.shape}
          fill='currentColor'
          fillOpacity={0.1}
          strokeWidth={3}
        />
        <path d={UPPER.veins} strokeWidth={1.6} strokeOpacity={0.7} />

        {/* ridge ornaments: curled ends and a finial of seeds */}
        <path
          d='M312 120c-26-4-40-22-34-40M528 120c26-4 40-22 34-40'
          strokeWidth={3}
        />
        <circle
          cx='420'
          cy='84'
          r='14'
          fill='currentColor'
          fillOpacity={0.16}
          strokeWidth={3}
        />
        <path
          d='M420 98V120M406 84H434M420 70V98'
          strokeWidth={1.6}
          strokeOpacity={0.7}
        />
        <circle cx='420' cy='84' r='4' fill='currentColor' stroke='none' />
        <path
          d='M214 215c-26-4-40-22-34-40M626 215c26-4 40-22 34-40'
          strokeWidth={3}
        />
      </g>
    </svg>
  )
}
