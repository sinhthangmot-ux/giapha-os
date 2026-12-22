import { readFileSync } from 'node:fs'

import { expect, test } from 'bun:test'

// Regression: the bottom menu drifted along with the content on phones.
// Measured in Chrome with a phone viewport (430 px wide): a block wider than the
// screen inside the page made the layout viewport 4x larger and the fixed menu
// left the screen edge. Clipping the sideways overflow of the layout root keeps
// the menu on the edge (nav bottom 800 of 800, scrolled or not).
const layout = readFileSync('app/dashboard/layout.tsx', 'utf8')
const nav = readFileSync('components/BottomNav.tsx', 'utf8')

test('dashboard layout root clips sideways overflow', () => {
  // The root that holds the header and the menu (the other one is the pending page).
  const root = layout.match(
    /<div className='([^']*min-h-screen[^']*)'>\s*<DashboardHeader \/>/
  )
  expect(root?.[1]).toContain('overflow-x-clip')
})

test('bottom menu is fixed to the bottom edge on its own layer', () => {
  const classes = nav.match(/<nav[\s\S]*?className='([^']*)'/)?.[1] ?? ''
  for (const c of ['fixed', 'inset-x-0', 'bottom-0', 'transform-gpu']) {
    expect(classes.split(/\s+/)).toContain(c)
  }
})
