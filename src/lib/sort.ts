import type { Dated } from '../types/content'

export type Direction = 'asc' | 'desc'

const dateKey = (item: Dated) => (item.year && item.month ? item.year * 12 + item.month : null)

/**
 * Dated items sort by date (manual position breaks ties). Undated items always
 * follow the dated ones, ordered by manual position. Direction flips both groups.
 */
export function sortByDate<T extends Dated>(items: readonly T[], direction: Direction): T[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    const x = dateKey(a)
    const y = dateKey(b)
    if (x === null && y !== null) return 1
    if (x !== null && y === null) return -1
    if (x !== null && y !== null && x !== y) return (x - y) * sign
    return (a.sort_order - b.sort_order) * sign
  })
}

export const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))]
