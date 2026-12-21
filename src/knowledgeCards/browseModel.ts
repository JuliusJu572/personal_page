import type { KnowledgeBrowseItem, KnowledgeCard, KnowledgeFolderLevel } from './types'

export type KnowledgeBrowseFilter = { h1: string | null; h2: string | null; h3: string | null }

const note = (data: KnowledgeCard): KnowledgeBrowseItem => ({ type: 'note', data, title: data.title, count: null })

function groupByCategory(cards: KnowledgeCard[], level: KnowledgeFolderLevel) {
  const groups = new Map<string | null, KnowledgeCard[]>()
  for (const card of cards) {
    const heading = card[level]
    const group = groups.get(heading)
    if (group) group.push(card)
    else groups.set(heading, [card])
  }

  const items: KnowledgeBrowseItem[] = []
  for (const [title, entries] of groups) {
    // A heading without a child note must not become an empty folder. In
    // particular, a generated H3 question is already the title of its note.
    if (!title || (entries.length === 1 && level !== 'h1')) {
      for (const entry of entries) items.push(note(entry))
    } else {
      items.push({ type: 'folder', level, title, count: entries.length })
    }
  }
  return items
}

export function getBrowseItems(cards: KnowledgeCard[], filter: KnowledgeBrowseFilter): KnowledgeBrowseItem[] {
  const filtered = cards.filter(c => (!filter.h1 || c.h1 === filter.h1)
    && (!filter.h2 || c.h2 === filter.h2) && (!filter.h3 || c.h3 === filter.h3))

  if (filtered.length <= 1) return filtered.map(note)
  if (!filter.h1) return groupByCategory(filtered, 'h1')
  if (!filter.h2 && filtered.some(c => c.h2)) return groupByCategory(filtered, 'h2')
  if (!filter.h3 && filtered.some(c => c.h3)) return groupByCategory(filtered, 'h3')
  return filtered.map(note)
}
