export type Beat = {
  text: string
  indent: 0 | 1
}

export type Joke = {
  id: string
  title: string
  beats: Beat[]
  /** Last rehearsed run time in milliseconds. Null until rehearsed. */
  lastRunMs: number | null
}

export type SetList = {
  id: string
  name: string
  jokes: Joke[]
  /** Best memory game result for this list. */
  best?: { score: number; total: number }
}
