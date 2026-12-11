import { useState } from 'react'
import type { SetList } from './types'
import type { SyncStatus } from './sync'
import {
  BottomBar,
  ChevronIcon,
  Screen,
  bitCount,
  fieldLabel,
  go,
  plainButton,
  primaryButton,
  textField,
} from './ui'

const SYNC_NOTE: Record<SyncStatus, string> = {
  local: 'Saved on this device.',
  connecting: '',
  saved: 'Saved to your Claude account.',
  unreachable: "Can't reach your saved lists right now. Showing this device's copy.",
}

export function Home({
  lists,
  sync,
  onAdd,
}: {
  lists: SetList[]
  sync: SyncStatus
  onAdd: (name: string) => void
}) {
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
              onClick={() => go(list.jokes.length > 0 ? `/list/${list.id}/rehearse` : `/list/${list.id}`)}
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
                <ChevronIcon dir="right" />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="min-h-6 py-4 text-[15px] leading-[1.5] text-quiet">{SYNC_NOTE[sync]}</p>
      <BottomBar>
        {adding ? (
          <form onSubmit={submit}>
            <label className={fieldLabel} htmlFor="new-list-name">
              List name
            </label>
            <input
              id="new-list-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={textField}
            />
            <div className="flex gap-3 pt-3">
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
