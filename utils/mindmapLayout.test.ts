import { describe, expect, test } from 'bun:test'

import { layoutMindmap } from './mindmapLayout'

const kids: Record<string, string[]> = { a: ['b', 'c'], b: ['d'], c: [] }
const base = {
  colWidth: 100,
  rowHeight: 10,
  getChildren: (id: string) => kids[id] ?? []
}

describe('layoutMindmap', () => {
  test('a parent sits between its first and last child, one column right', () => {
    const { nodes } = layoutMindmap(['a'], { ...base, isExpanded: () => true })
    const at = (id: string) => nodes.find((n) => n.id === id)!
    expect([at('d').y, at('c').y]).toEqual([0, 10])
    expect(at('a').y).toBe(5)
    expect(at('a').x).toBe(0)
    expect(at('d').x).toBe(200)
    expect(at('d').branch).toBe(0)
    expect(at('c').branch).toBe(1)
  })

  test('a collapsed node hides its children and keeps its child count', () => {
    const { nodes } = layoutMindmap(['a'], {
      ...base,
      isExpanded: (id) => id === 'a'
    })
    expect(nodes.map((n) => n.id)).toEqual(['a', 'b', 'c'])
    expect(nodes.find((n) => n.id === 'b')!.childCount).toBe(1)
  })
})
