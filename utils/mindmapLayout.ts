// Left-to-right mind map layout: a node sits in the column of its depth and at
// the vertical middle of its visible children; leaves take one row each.
export interface MindmapLayoutNode {
  id: string
  depth: number
  /** Index of the top-level branch this node belongs to; -1 for a root. */
  branch: number
  x: number
  y: number
  parentId: string | null
  childCount: number
  expanded: boolean
}

interface LayoutOptions {
  colWidth: number
  rowHeight: number
  /** Children of a node, already cleared of the people above it. */
  getChildren: (id: string, path: ReadonlySet<string>) => string[]
  isExpanded: (id: string, depth: number) => boolean
}

export function layoutMindmap(
  roots: string[],
  { colWidth, rowHeight, getChildren, isExpanded }: LayoutOptions
) {
  const nodes: MindmapLayoutNode[] = []
  let leaf = 0
  let maxDepth = 0

  const place = (
    id: string,
    depth: number,
    path: ReadonlySet<string>,
    branch: number,
    parentId: string | null
  ): number => {
    maxDepth = Math.max(maxDepth, depth)
    const own = new Set(path).add(id)
    const kids = getChildren(id, own)
    const expanded = kids.length > 0 && isExpanded(id, depth)
    const record: MindmapLayoutNode = {
      id,
      depth,
      branch,
      x: depth * colWidth,
      y: 0,
      parentId,
      childCount: kids.length,
      expanded
    }
    nodes.push(record)
    if (!expanded) {
      record.y = leaf++ * rowHeight
      return record.y
    }
    const ys = kids.map((kid, i) =>
      place(kid, depth + 1, own, depth === 0 ? i : branch, id)
    )
    record.y = (ys[0] + ys[ys.length - 1]) / 2
    return record.y
  }

  roots.forEach((root) => place(root, 0, new Set(), -1, null))
  return { nodes, leaves: leaf, maxDepth }
}
