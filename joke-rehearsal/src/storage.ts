import type { SetList } from './types'
import { newId } from './id'
import { parseSet } from './parse'
import { SACRAMENTO_SEED } from './seed'

const KEY = 'joke-rehearsal:v1'

function starterLists(): SetList[] {
  return [
    { id: newId(), name: 'Sacramento', jokes: parseSet(SACRAMENTO_SEED) },
    {
      id: newId(),
      name: 'My set',
      jokes: [
        {
          id: newId(),
          title: 'WHATS UP SLUTS',
          beats: [{ text: 'Not me, god loves me.', indent: 0 }],
          lastRunMs: null,
        },
      ],
    },
  ]
}

export function loadLists(): SetList[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as SetList[]
    }
  } catch {
    // Unreadable or blocked storage: fall through to the starter lists.
  }
  const lists = starterLists()
  saveLists(lists)
  return lists
}

export function saveLists(lists: SetList[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(lists))
  } catch {
    // Storage full or blocked (private browsing). The app still works for this visit.
  }
}
