import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Joke, SetList } from './types'
import { beatsToText, parseSet, textToBeats } from './parse'
import { newId } from './id'
import {
  Beats,
  BottomBar,
  ChevronIcon,
  GripIcon,
  KebabIcon,
  Screen,
  Sheet,
  SheetActions,
  SheetText,
  TopBar,
  bitCount,
  fieldLabel,
  formatTime,
  go,
  iconButton,
  plainButton,
  primaryButton,
  textField,
} from './ui'

/* ---------- Set list detail ---------- */

type Drag = { from: number; dy: number; rows: { top: number; height: number }[] }

function dragTarget(drag: Drag) {
  const row = drag.rows[drag.from]
  const center = row.top + row.height / 2 + drag.dy
  let target = drag.from
  drag.rows.forEach((r, i) => {
    const mid = r.top + r.height / 2
    if (i < drag.from && center < mid) target--
    if (i > drag.from && center > mid) target++
  })
  return target
}

export function Detail({
  list,
  canDelete,
  onMove,
  onRename,
  onDelete,
}: {
  list: SetList
  canDelete: boolean
  onMove: (from: number, to: number) => void
  onRename: (name: string) => void
  onDelete: () => void
}) {
  const [sheet, setSheet] = useState<null | 'menu' | 'rename' | 'delete'>(null)
  const [name, setName] = useState(list.name)
  const [drag, setDrag] = useState<Drag | null>(null)
  const rowRefs = useRef<(HTMLLIElement | null)[]>([])
  const pointer = useRef<{ startPageY: number; clientY: number; raf: number } | null>(null)

  const timed = list.jokes.filter((j) => j.lastRunMs !== null)
  const total = timed.reduce((sum, j) => sum + (j.lastRunMs ?? 0), 0)

  const stopDrag = () => {
    if (pointer.current) cancelAnimationFrame(pointer.current.raf)
    pointer.current = null
    setDrag(null)
  }

  useEffect(() => () => {
    if (pointer.current) cancelAnimationFrame(pointer.current.raf)
  }, [])

  const syncDrag = () => {
    const p = pointer.current
    if (!p) return
    const dy = p.clientY + window.scrollY - p.startPageY
    setDrag((d) => (d ? { ...d, dy } : d))
  }

  const onHandleDown = (e: React.PointerEvent<HTMLButtonElement>, index: number) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const rows = list.jokes.map((_, i) => {
      const rect = rowRefs.current[i]!.getBoundingClientRect()
      return { top: rect.top + window.scrollY, height: rect.height }
    })
    // Scroll the page when the finger nears the top or the bottom bar.
    const autoScroll = () => {
      const p = pointer.current
      if (!p) return
      if (p.clientY < 90) window.scrollBy(0, -8)
      else if (p.clientY > window.innerHeight - 150) window.scrollBy(0, 8)
      syncDrag()
      p.raf = requestAnimationFrame(autoScroll)
    }
    pointer.current = {
      startPageY: e.clientY + window.scrollY,
      clientY: e.clientY,
      raf: requestAnimationFrame(autoScroll),
    }
    setDrag({ from: index, dy: 0, rows })
  }

  const onHandleMove = (e: React.PointerEvent) => {
    if (!pointer.current) return
    pointer.current.clientY = e.clientY
    syncDrag()
  }

  const onHandleUp = () => {
    if (!pointer.current || !drag) return stopDrag()
    const dy = pointer.current.clientY + window.scrollY - pointer.current.startPageY
    const target = dragTarget({ ...drag, dy })
    stopDrag()
    if (target !== drag.from) onMove(drag.from, target)
  }

  const rowStyle = (i: number): React.CSSProperties | undefined => {
    if (!drag) return undefined
    if (i === drag.from) {
      return { transform: `translateY(${drag.dy}px)`, position: 'relative', zIndex: 5 }
    }
    const center = drag.rows[drag.from].top + drag.rows[drag.from].height / 2 + drag.dy
    const mid = drag.rows[i].top + drag.rows[i].height / 2
    const h = drag.rows[drag.from].height
    if (i < drag.from && center < mid) return { transform: `translateY(${h}px)` }
    if (i > drag.from && center > mid) return { transform: `translateY(${-h}px)` }
    return undefined
  }

  const submitRename = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    onRename(trimmed)
    setSheet(null)
  }

  return (
    <Screen>
      <TopBar
        onBack={() => go('/')}
        backLabel="Back to set lists"
        right={
          <button aria-label="List options" onClick={() => setSheet('menu')} className={iconButton}>
            <KebabIcon />
          </button>
        }
      />
      <h1 className="pb-1 text-[28px] leading-tight font-semibold break-words">{list.name}</h1>
      <p className="pb-4 text-[15px] text-quiet tabular-nums">
        {bitCount(list.jokes.length)}
        {timed.length > 0 && ` · ${formatTime(total)} total`}
      </p>

      {list.jokes.length === 0 ? (
        <p className="border-t border-hairline py-6 text-[19px] leading-[1.55] text-quiet">
          No bits in this list yet.
        </p>
      ) : (
        <ol className="border-t border-hairline">
          {list.jokes.map((joke, i) => (
            <li
              key={joke.id}
              ref={(el) => {
                rowRefs.current[i] = el
              }}
              style={rowStyle(i)}
              className={`flex min-h-16 items-center border-b border-hairline bg-paper ${
                drag?.from === i ? 'border-t' : ''
              }`}
            >
              <button
                aria-label={`Drag to reorder ${joke.title}`}
                onPointerDown={(e) => onHandleDown(e, i)}
                onPointerMove={onHandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={stopDrag}
                className="-ml-4 flex h-14 w-14 shrink-0 touch-none items-center justify-center text-quiet select-none"
              >
                <GripIcon />
              </button>
              <button
                onClick={() => go(`/list/${list.id}/joke/${joke.id}`)}
                className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 text-left"
              >
                <span className="block w-full text-[19px] leading-snug break-words text-ink">
                  {joke.title}
                </span>
                {joke.beats.length > 0 && (
                  <span className="block w-full truncate text-[15px] text-quiet">
                    {joke.beats[0].text}
                  </span>
                )}
                {joke.lastRunMs !== null && (
                  <span className="block text-[15px] text-quiet tabular-nums">
                    {formatTime(joke.lastRunMs)}
                  </span>
                )}
              </button>
              <button
                aria-label={`Move ${joke.title} earlier`}
                title="Earlier"
                disabled={i === 0}
                onClick={() => onMove(i, i - 1)}
                className={iconButton}
              >
                <ChevronIcon dir="up" />
              </button>
              <button
                aria-label={`Move ${joke.title} later`}
                title="Later"
                disabled={i === list.jokes.length - 1}
                onClick={() => onMove(i, i + 1)}
                className={`${iconButton} -mr-4`}
              >
                <ChevronIcon dir="down" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-3 py-6">
        <button onClick={() => go(`/list/${list.id}/joke/new`)} className={plainButton}>
          Add a bit
        </button>
        <button onClick={() => go(`/list/${list.id}/import`)} className={plainButton}>
          Paste a whole set
        </button>
      </div>

      <BottomBar>
        <div className="flex gap-3">
          <button
            disabled={list.jokes.length === 0}
            onClick={() => go(`/list/${list.id}/game`)}
            className={plainButton}
          >
            Memory game
          </button>
          <button
            disabled={list.jokes.length === 0}
            onClick={() => go(`/list/${list.id}/rehearse`)}
            className={primaryButton}
          >
            Rehearse
          </button>
        </div>
      </BottomBar>

      {sheet === 'menu' && (
        <Sheet title={list.name} onClose={() => setSheet(null)}>
          <SheetActions>
            <button
              onClick={() => {
                setName(list.name)
                setSheet('rename')
              }}
              className={plainButton}
            >
              Rename list
            </button>
            <button disabled={!canDelete} onClick={() => setSheet('delete')} className={plainButton}>
              Delete list
            </button>
            {!canDelete && (
              <p className="text-[15px] text-quiet">
                This is your only list, so it can't be deleted.
              </p>
            )}
            <button onClick={() => setSheet(null)} className={primaryButton}>
              Close
            </button>
          </SheetActions>
        </Sheet>
      )}

      {sheet === 'rename' && (
        <Sheet title="Rename list" onClose={() => setSheet(null)}>
          <form onSubmit={submitRename}>
            <label className={fieldLabel} htmlFor="rename-list">
              List name
            </label>
            <input
              id="rename-list"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={textField}
            />
            <SheetActions>
              <button type="submit" disabled={!name.trim()} className={primaryButton}>
                Save name
              </button>
              <button type="button" onClick={() => setSheet(null)} className={plainButton}>
                Cancel
              </button>
            </SheetActions>
          </form>
        </Sheet>
      )}

      {sheet === 'delete' && (
        <Sheet title={`Delete "${list.name}"?`} onClose={() => setSheet(null)}>
          <SheetText>
            This removes the list and its {bitCount(list.jokes.length)} from this phone. It can't be
            undone.
          </SheetText>
          <SheetActions>
            <button onClick={onDelete} className={primaryButton}>
              Delete list
            </button>
            <button onClick={() => setSheet(null)} className={plainButton}>
              Keep list
            </button>
          </SheetActions>
        </Sheet>
      )}
    </Screen>
  )
}

/* ---------- Joke editor ---------- */

export function JokeEditor({
  joke,
  backLabel,
  onSave,
  onDelete,
  onClose,
}: {
  joke: Joke | null
  backLabel: string
  onSave: (joke: Joke) => void
  onDelete: () => void
  onClose: () => void
}) {
  const initialTitle = joke?.title ?? ''
  const initialText = joke ? beatsToText(joke.beats) : ''
  const [title, setTitle] = useState(initialTitle)
  const [text, setText] = useState(initialText)
  const [sheet, setSheet] = useState<null | 'discard' | 'delete'>(null)
  const area = useRef<HTMLTextAreaElement>(null)

  // Grow the box with its content so every beat is visible without inner scrolling.
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight + 2, 220)}px`
  }, [text])

  const dirty = title !== initialTitle || text !== initialText

  const save = () => {
    const trimmed = title.trim()
    if (!trimmed) return
    onSave({
      id: joke?.id ?? newId(),
      title: trimmed,
      beats: textToBeats(text),
      lastRunMs: joke?.lastRunMs ?? null,
    })
    onClose()
  }

  return (
    <Screen>
      <TopBar
        onBack={() => (dirty ? setSheet('discard') : onClose())}
        backLabel={backLabel}
      />
      <h1 className="pb-5 text-[28px] leading-tight font-semibold">{joke ? 'Edit bit' : 'New bit'}</h1>

      <label className={fieldLabel} htmlFor="joke-title">
        Title
      </label>
      <input
        id="joke-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className={textField}
      />

      <label className={`${fieldLabel} pt-6`} htmlFor="joke-beats">
        Beats
      </label>
      <textarea
        id="joke-beats"
        ref={area}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoCapitalize="sentences"
        className={`${textField} resize-none overflow-hidden`}
      />
      <p className="pt-2 text-[15px] leading-[1.5] text-quiet">
        One beat per line. A line in ALL CAPS, or starting with &gt;&gt;, becomes a sub-beat under
        the beat above it. Start a line with a dash and a space to keep an ALL CAPS line as a main
        beat.
      </p>

      <div className="py-6">
        {joke && (
          <button onClick={() => setSheet('delete')} className={plainButton}>
            Delete bit
          </button>
        )}
      </div>

      <BottomBar>
        <button disabled={!title.trim()} onClick={save} className={primaryButton}>
          Save bit
        </button>
      </BottomBar>

      {sheet === 'discard' && (
        <Sheet title="Leave without saving?" onClose={() => setSheet(null)}>
          <SheetText>Your changes to this bit will be lost.</SheetText>
          <SheetActions>
            <button disabled={!title.trim()} onClick={save} className={primaryButton}>
              Save bit
            </button>
            <button onClick={() => onClose()} className={plainButton}>
              Discard changes
            </button>
            <button onClick={() => setSheet(null)} className={plainButton}>
              Keep editing
            </button>
          </SheetActions>
        </Sheet>
      )}

      {sheet === 'delete' && joke && (
        <Sheet title={`Delete "${joke.title}"?`} onClose={() => setSheet(null)}>
          <SheetText>This removes the bit and its beats from this list. It can't be undone.</SheetText>
          <SheetActions>
            <button
              onClick={() => {
                onDelete()
                onClose()
              }}
              className={primaryButton}
            >
              Delete bit
            </button>
            <button onClick={() => setSheet(null)} className={plainButton}>
              Keep bit
            </button>
          </SheetActions>
        </Sheet>
      )}
    </Screen>
  )
}

/* ---------- Paste a whole set ---------- */

export function ImportSet({
  list,
  onImport,
}: {
  list: SetList
  onImport: (jokes: Joke[]) => void
}) {
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<Joke[] | null>(null)
  const back = `/list/${list.id}`

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [preview])

  if (preview) {
    return (
      <Screen>
        <TopBar onBack={() => setPreview(null)} backLabel="Back to pasted text" />
        <p className="pb-2 text-[13px] font-semibold text-quiet">Preview · {list.name}</p>
        <h1 className="pb-5 text-[28px] leading-tight font-semibold tabular-nums">
          {preview.length === 0 ? 'No bits found' : `${bitCount(preview.length)} found`}
        </h1>

        {preview.length === 0 ? (
          <p className="text-[19px] leading-[1.55] text-ink">
            Give each bit a title on its own line, then one beat per line under it. Leave a blank
            line between bits.
          </p>
        ) : (
          <ol className="border-t border-hairline">
            {preview.map((joke, i) => (
              <li key={joke.id} className="border-b border-hairline py-5">
                <p className="pb-1 text-[13px] font-semibold text-quiet tabular-nums">Bit {i + 1}</p>
                <h2 className="pb-2 text-[19px] leading-snug font-semibold break-words">
                  {joke.title}
                </h2>
                <Beats beats={joke.beats} />
              </li>
            ))}
          </ol>
        )}

        <div className="h-6" />
        <BottomBar>
          <div className="flex flex-col gap-3">
            {preview.length > 0 && (
              <button
                onClick={() => {
                  onImport(preview)
                  go(back)
                }}
                className={primaryButton}
              >
                Add {bitCount(preview.length)} to {list.name}
              </button>
            )}
            <button onClick={() => setPreview(null)} className={plainButton}>
              Edit pasted text
            </button>
          </div>
        </BottomBar>
      </Screen>
    )
  }

  return (
    <Screen>
      <TopBar onBack={() => go(back)} backLabel="Back to set list" />
      <h1 className="pb-5 text-[28px] leading-tight font-semibold">Paste a whole set</h1>

      <label className={fieldLabel} htmlFor="import-text">
        Your set
      </label>
      <textarea
        id="import-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        className={`${textField} resize-none`}
      />
      <p className="pt-2 pb-6 text-[15px] leading-[1.5] text-quiet">
        One titled section per bit, like "1. Title", then one beat per line. Start a line with
        &gt;&gt; to make it a sub-beat. You'll see a preview before anything is saved.
      </p>

      <BottomBar>
        <button
          disabled={!text.trim()}
          onClick={() => setPreview(parseSet(text))}
          className={primaryButton}
        >
          Preview
        </button>
      </BottomBar>
    </Screen>
  )
}
