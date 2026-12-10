import type { Beat, Joke } from './types'
import { newId } from './id'

/**
 * Parses a pasted set into jokes.
 *   "1. Title"  starts a joke
 *   "- text"    is a beat (a dash inside the text itself is kept)
 *   ">> text"   is a sub-beat under the beat above it
 * Anything else (blank lines, notes in parentheses) is skipped.
 */
export function parseSet(raw: string): Joke[] {
  const jokes: Joke[] = []
  let current: Joke | null = null

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const title = line.match(/^\d+\.\s+(.+)$/)
    if (title) {
      current = { id: newId(), title: title[1].trim(), beats: [], lastRunMs: null }
      jokes.push(current)
      continue
    }
    if (!current) continue

    let beat: Beat | null = null
    if (line.startsWith('>> ')) beat = { text: line.slice(3).trim(), indent: 1 }
    else if (line.startsWith('- ')) beat = { text: line.slice(2).trim(), indent: 0 }
    if (beat && beat.text) current.beats.push(beat)
  }

  return jokes
}
