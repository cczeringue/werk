import { useEffect, useState } from 'react'
import type { Joke, SetList } from './types'
import { loadLists, saveLists } from './storage'
import { newId } from './id'

type Route =
  | { screen: 'home' }
  | { screen: 'detail'; listId: string }
  | { screen: 'rehearse'; listId: string }

function readRoute(): Route {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/')
  if (parts[0] === 'list' && parts[1]) {
    return parts[2] === 'rehearse'
      ? { screen: 'rehearse', listId: parts[1] }
      : { screen: 'detail', listId: parts[1] }
  }
  return { screen: 'home' }
}

function go(path: string) {
  window.location.hash = path
}

export default function App() {
  const [lists, setLists] = useState<SetList[]>(loadLists)
  const [route, setRoute] = useState<Route>(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    saveLists(lists)
  }, [lists])

  const addList = (name: string) => {
    const list: SetList = { id: newId(), name, jokes: [] }
    setLists((prev) => [...prev, list])
    go(`/list/${list.id}`)
  }

  const list = route.screen === 'home' ? undefined : lists.find((l) => l.id === route.listId)

  if (route.screen === 'detail' && list) return <Detail list={list} />
  if (route.screen === 'rehearse' && list) return <Rehearse list={list} />
  return <Home lists={lists} onAdd={addList} />
}

/* ---------- Shared pieces ---------- */

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full max-w-[640px] flex-col px-5 pt-[env(safe-area-inset-top)]">
      {children}
    </div>
  )
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-auto border-t border-hairline bg-paper px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      {children}
    </div>
  )
}

function BackButton({ to, label }: { to: string; label: string }) {
  return (
    <button
      aria-label={label}
      onClick={() => go(to)}
      className="-ml-4 flex h-14 w-14 items-center justify-center text-ink"
    >
      <Chevron dir="left" />
    </button>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const primaryButton =
  'flex h-14 w-full items-center justify-center bg-ink text-[17px] font-semibold text-paper disabled:bg-hairline disabled:text-quiet'
const plainButton =
  'flex h-14 w-full items-center justify-center border border-ink text-[17px] font-semibold text-ink'

function bitCount(n: number) {
  return n === 1 ? '1 bit' : `${n} bits`
}

function formatTime(ms: number) {
  const total = Math.round(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function Beats({ joke }: { joke: Joke }) {
  if (joke.beats.length === 0) {
    return <p className="text-[19px] leading-[1.55] text-quiet">No beats yet</p>
  }
  return (
    <ul>
      {joke.beats.map((beat, i) =>
        beat.indent === 1 ? (
          <li key={i} className="pl-6 text-[18px] leading-[1.55] text-quiet">
            {beat.text}
          </li>
        ) : (
          <li key={i} className="text-[19px] leading-[1.55] text-ink">
            {beat.text}
          </li>
        ),
      )}
    </ul>
  )
}

/* ---------- Home: set lists ---------- */

function Home({ lists, onAdd }: { lists: SetList[]; onAdd: (name: string) => void }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setName('')
    setAdding(false)
    onAdd(trimmed)
  }

  return (
    <Screen>
      <h1 className="pt-8 pb-4 text-[28px] leading-tight font-semibold">Joke Rehearsal</h1>
      <p className="pb-2 text-[13px] font-semibold text-quiet">Set lists</p>

      <ul className="border-t border-hairline">
        {lists.map((list) => (
          <li key={list.id} className="border-b border-hairline">
            <button
              onClick={() => go(`/list/${list.id}`)}
              className="flex min-h-16 w-full items-center justify-between gap-4 py-3 text-left"
            >
              <span className="min-w-0">
                <span className="block text-[19px] font-semibold break-words text-ink">
                  {list.name}
                </span>
                <span className="block text-[15px] text-quiet tabular-nums">
                  {bitCount(list.jokes.length)}
                </span>
              </span>
              <span className="shrink-0 text-quiet">
                <Chevron dir="right" />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <BottomBar>
        {adding ? (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="text-[13px] font-semibold text-quiet" htmlFor="new-list-name">
              List name
            </label>
            <input
              id="new-list-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-14 w-full border border-ink bg-paper px-4 text-[19px] text-ink outline-none"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setAdding(false)
                  setName('')
                }}
                className={plainButton}
              >
                Cancel
              </button>
              <button type="submit" disabled={!name.trim()} className={primaryButton}>
                Create
              </button>
            </div>
          </form>
        ) : (
          <button onClick={() => setAdding(true)} className={primaryButton}>
            New list
          </button>
        )}
      </BottomBar>
    </Screen>
  )
}

/* ---------- Set list detail ---------- */

function Detail({ list }: { list: SetList }) {
  return (
    <Screen>
      <BackButton to="/" label="Back to set lists" />
      <h1 className="pb-1 text-[28px] leading-tight font-semibold break-words">{list.name}</h1>
      <p className="pb-4 text-[15px] text-quiet tabular-nums">{bitCount(list.jokes.length)}</p>

      {list.jokes.length === 0 ? (
        <p className="border-t border-hairline py-6 text-[19px] leading-[1.55] text-quiet">
          No bits in this list yet.
        </p>
      ) : (
        <ol className="border-t border-hairline">
          {list.jokes.map((joke, i) => (
            <li
              key={joke.id}
              className="flex min-h-16 items-center gap-4 border-b border-hairline py-3"
            >
              <span className="w-6 shrink-0 text-[15px] text-quiet tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 text-[19px] leading-snug break-words text-ink">
                {joke.title}
              </span>
              {joke.lastRunMs !== null && (
                <span className="shrink-0 text-[15px] text-quiet tabular-nums">
                  {formatTime(joke.lastRunMs)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="h-6" />
      <BottomBar>
        <button
          disabled={list.jokes.length === 0}
          onClick={() => go(`/list/${list.id}/rehearse`)}
          className={primaryButton}
        >
          Rehearse
        </button>
      </BottomBar>
    </Screen>
  )
}

/* ---------- Rehearsal ---------- */

function Rehearse({ list }: { list: SetList }) {
  const [index, setIndex] = useState(0)
  const joke = list.jokes[Math.min(index, list.jokes.length - 1)]
  const isFirst = index === 0
  const isLast = index >= list.jokes.length - 1

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [index])

  if (!joke) {
    return (
      <Screen>
        <BackButton to={`/list/${list.id}`} label="Back to set list" />
        <p className="text-[19px] leading-[1.55] text-quiet">No bits in this list yet.</p>
      </Screen>
    )
  }

  const navButton = 'flex h-14 w-14 items-center justify-center text-ink disabled:text-hairline'

  return (
    <Screen>
      <BackButton to={`/list/${list.id}`} label="Back to set list" />
      <p className="pb-2 text-[13px] font-semibold text-quiet tabular-nums">
        {index + 1} of {list.jokes.length} · {list.name}
      </p>
      <h1 className="pb-5 text-[28px] leading-tight font-semibold break-words">{joke.title}</h1>
      <Beats joke={joke} />

      <div className="h-6" />
      <BottomBar>
        <div className="flex items-center justify-between">
          <button
            aria-label="Previous bit"
            disabled={isFirst}
            onClick={() => setIndex(index - 1)}
            className={navButton}
          >
            <Chevron dir="left" />
          </button>
          <button
            aria-label="Next bit"
            disabled={isLast}
            onClick={() => setIndex(index + 1)}
            className={navButton}
          >
            <Chevron dir="right" />
          </button>
        </div>
      </BottomBar>
    </Screen>
  )
}
