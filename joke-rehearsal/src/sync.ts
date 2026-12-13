import { useEffect, useRef, useState } from 'react'
import type { Joke, SetList } from './types'
import { capability, inClaude, type Db } from './claude'

/**
 * Keeps the set lists in the artifact's own store, one document per list, so they
 * last beyond this browser and follow the owner across devices. localStorage stays
 * as the instant copy. Outside Claude (no store) the app is localStorage only.
 */
export type SyncStatus = 'local' | 'connecting' | 'saved' | 'unreachable'

const body = (list: SetList, order: number) => ({
  name: list.name,
  order,
  jokes: list.jokes,
  ...(list.best ? { best: list.best } : {}),
})

export function useSync(lists: SetList[], setLists: (lists: SetList[]) => void): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(inClaude() ? 'connecting' : 'local')
  const latest = useRef(lists)
  latest.current = lists
  const apply = useRef(setLists)
  apply.current = setLists

  const state = useRef({
    db: null as Db | null,
    ready: false, // a confirmed read has answered
    remote: new Map<string, string>(), // what the store holds, by list id
    flushing: false,
    dirty: false,
  })

  const flush = async () => {
    const s = state.current
    if (!s.db || !s.ready) return
    s.dirty = true
    if (s.flushing) return
    s.flushing = true
    try {
      while (s.dirty) {
        s.dirty = false
        const now = latest.current
        const col = s.db.collection('lists')
        for (let i = 0; i < now.length; i++) {
          const data = body(now[i], i)
          const json = JSON.stringify(data)
          if (s.remote.get(now[i].id) === json) continue
          await col.doc(now[i].id).set(JSON.parse(json))
          s.remote.set(now[i].id, json)
        }
        for (const id of [...s.remote.keys()]) {
          if (now.some((l) => l.id === id)) continue
          await col.doc(id).delete()
          s.remote.delete(id)
        }
      }
      setStatus('saved')
    } catch {
      setStatus('unreachable') // the next change tries again
    } finally {
      s.flushing = false
    }
  }
  const flushRef = useRef(flush)
  flushRef.current = flush

  useEffect(() => {
    if (!inClaude()) return
    let stop = () => {}
    let cancelled = false
    const slow = setTimeout(() => setStatus((v) => (v === 'connecting' ? 'unreachable' : v)), 10_000)

    capability<Db>('db').then((db) => {
      if (cancelled) return
      if (!db) {
        clearTimeout(slow)
        setStatus('local')
        return
      }
      const s = state.current
      s.db = db
      stop = db.collection('lists').onSnapshot(
        (snap) => {
          // Only a confirmed answer from the store counts. Cached or half-written views don't.
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return
          clearTimeout(slow)
          const first = !s.ready
          s.ready = true
          if (s.flushing || (s.dirty && !first)) return

          const rows = snap.docs
            .filter((d) => d.exists)
            .map((d) => ({
              id: d.id,
              ...(d.data() as { name: string; order: number; jokes: Joke[]; best?: SetList['best'] }),
            }))
            .sort((a, b) => a.order - b.order)
          s.remote = new Map(
            rows.map((r) => [
              r.id,
              JSON.stringify({
                name: r.name,
                order: r.order,
                jokes: r.jokes,
                ...(r.best ? { best: r.best } : {}),
              }),
            ]),
          )

          if (rows.length === 0) {
            // Nothing stored yet: this device's lists become the saved copy.
            void flushRef.current()
            return
          }
          const stored: SetList[] = rows.map((r) => ({
            id: r.id,
            name: String(r.name ?? ''),
            jokes: Array.isArray(r.jokes) ? (JSON.parse(JSON.stringify(r.jokes)) as Joke[]) : [],
            ...(r.best ? { best: { score: Number(r.best.score), total: Number(r.best.total) } } : {}),
          }))
          const same =
            JSON.stringify(stored.map(body)) === JSON.stringify(latest.current.map(body))
          if (!same) apply.current(stored)
          setStatus('saved')
        },
        () => {
          clearTimeout(slow)
          setStatus('unreachable')
        },
      )
    })

    return () => {
      cancelled = true
      clearTimeout(slow)
      stop()
    }
  }, [])

  // Save after every change, once the store has answered.
  useEffect(() => {
    void flushRef.current()
  }, [lists])

  return status
}
