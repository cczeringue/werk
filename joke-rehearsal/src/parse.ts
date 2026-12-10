import type { Beat, Joke } from './types'
import { newId } from './id'

/** True for a line with letters and no lowercase ones. */
export function isAllCaps(text: string): boolean {
  return /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text)
}

/**
 * Editor text for a joke's beats, one per line. Sub-beats are written with ">> "
 * so nothing changes on a round trip. A main beat that would otherwise read as a
 * sub-beat (ALL CAPS) or as a marker gets a leading "- " to keep it a main beat.
 */
export function beatsToText(beats: Beat[]): string {
  return beats
    .map((beat) => {
      if (beat.indent === 1) return `>> ${beat.text}`
      const ambiguous =
        isAllCaps(beat.text) || beat.text.startsWith('- ') || beat.text.startsWith('>>')
      return ambiguous ? `- ${beat.text}` : beat.text
    })
    .join('\n')
}

/**
 * Editor text back to beats. A line in ALL CAPS, or one starting with ">>",
 * becomes a sub-beat under the beat above it. "- " forces a main beat.
 */
export function textToBeats(text: string): Beat[] {
  const beats: Beat[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    let beat: Beat
    if (line.startsWith('>>')) beat = { text: line.slice(2).trim(), indent: 1 }
    else if (line.startsWith('- ')) beat = { text: line.slice(2).trim(), indent: 0 }
    else beat = { text: line, indent: isAllCaps(line) ? 1 : 0 }
    if (!beat.text) continue
    if (beats.length === 0) beat.indent = 0
    beats.push(beat)
  }
  return beats
}

const NUMBERED_TITLE = /^\d+[.)]\s+(.+)$/

/**
 * Parses a pasted set into jokes: one titled section per joke, one beat per line.
 *   ">> text"  is a sub-beat under the beat above it
 *   "- text"   is a beat (a dash inside the text itself is kept)
 * If any line looks like "1. Title", numbered lines are the titles. Otherwise the
 * first line after each blank line is a title. Notes in (parentheses) are skipped.
 */
export function parseSet(raw: string): Joke[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim())
  const numbered = lines.some((l) => NUMBERED_TITLE.test(l))
  const jokes: Joke[] = []
  let current: Joke | null = null
  let afterBlank = true

  const start = (title: string) => {
    current = { id: newId(), title, beats: [], lastRunMs: null }
    jokes.push(current)
  }

  for (const line of lines) {
    if (!line) {
      afterBlank = true
      continue
    }
    const isMarked = line.startsWith('>>') || line.startsWith('- ')
    const wasAfterBlank = afterBlank
    afterBlank = false

    if (numbered) {
      const title = line.match(NUMBERED_TITLE)
      if (title) {
        start(title[1].trim())
        continue
      }
    } else if (wasAfterBlank && !isMarked) {
      start(line)
      continue
    }

    if (/^\(.*\)$/.test(line)) continue
    if (!current) {
      if (numbered) continue // header text above the first numbered title
      start('Untitled bit')
    }
    const joke: Joke = current!
    let beat: Beat
    if (line.startsWith('>>')) beat = { text: line.slice(2).trim(), indent: 1 }
    else if (line.startsWith('- ')) beat = { text: line.slice(2).trim(), indent: 0 }
    else beat = { text: line, indent: 0 }
    if (!beat.text) continue
    if (joke.beats.length === 0) beat.indent = 0
    joke.beats.push(beat)
  }

  return jokes
}
