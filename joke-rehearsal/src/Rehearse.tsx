import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Joke, SetList } from './types'
import { JokeEditor } from './Detail'
import { ExportSheet } from './ExportSheet'
import {
  Beats,
  CheckIcon,
  ChevronIcon,
  KebabIcon,
  PauseIcon,
  PlayIcon,
  Sheet,
  SheetActions,
  SheetText,
  TopBar,
  formatTime,
  go,
  iconButton,
  plainButton,
  primaryButton,
} from './ui'

type Props = {
  list: SetList
  onBank: (jokeId: string, ms: number) => void
  onSaveJoke: (joke: Joke) => void
  onDeleteJoke: (jokeId: string) => void
  /** Adds a new bit right after the one at this position. */
  onAddJoke: (joke: Joke, afterIndex: number) => void
}

type OpenSheet =
  | null
  | { kind: 'menu' }
  | { kind: 'export' }
  | { kind: 'leave'; to: string; resume: boolean }

/** Each run is its own component instance, so "Rehearse again" starts clean. */
export function Rehearse(props: Props) {
  const [run, setRun] = useState(0)
  return <Run key={run} {...props} onRestart={() => setRun(run + 1)} />
}

function Run({
  list,
  onBank,
  onSaveJoke,
  onDeleteJoke,
  onAddJoke,
  onRestart,
}: Props & { onRestart: () => void }) {
  const jokes = list.jokes
  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [sheet, setSheet] = useState<OpenSheet>(null)
  /** Editing the bit on screen, without leaving the run. Remembers whether to restart the clock. */
  const [editing, setEditing] = useState<{ resume: boolean; adding: boolean } | null>(null)
  /** A bit to slide to once the carousel has drawn it (a newly added one). */
  const slideTo = useRef<number | null>(null)
  const [, setTick] = useState(0)

  /** Time on each bit this run, by joke id, not counting the stretch still running. */
  const times = useRef<Record<string, number>>({})
  /** What has been saved to the list for each bit this run. */
  const banked = useRef<Record<string, number>>({})
  const startedAt = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)

  const joke = jokes[Math.min(index, jokes.length - 1)]
  const isLast = index >= jokes.length - 1

  /** Folds the running stretch into the current bit's time. */
  const settle = () => {
    if (startedAt.current === null || !joke) return
    const now = Date.now()
    times.current[joke.id] = (times.current[joke.id] ?? 0) + now - startedAt.current
    startedAt.current = now
  }

  const elapsed = (id: string) =>
    (times.current[id] ?? 0) +
    (joke && id === joke.id && startedAt.current !== null ? Date.now() - startedAt.current : 0)

  const bank = (id: string) => {
    const ms = times.current[id] ?? 0
    // Under a second is a swipe past, not a run: it must not replace a saved time.
    if (ms >= 1000 && banked.current[id] !== ms) {
      banked.current[id] = ms
      onBank(id, ms)
    }
  }

  const pause = () => {
    settle()
    startedAt.current = null
    setRunning(false)
  }

  const play = () => {
    startedAt.current = Date.now()
    setRunning(true)
  }

  /** The carousel landed on another bit: save the time for the one we left. */
  const arrive = (next: number) => {
    if (next === index || next < 0 || next >= jokes.length) return
    settle()
    bank(joke.id)
    setIndex(next)
  }

  /** Slide the carousel to a bit. The scroll handler does the bookkeeping. */
  const goTo = (next: number) => {
    const el = scroller.current
    if (finished || sheet || !el || next < 0 || next >= jokes.length) return
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' })
  }

  const onScroll = () => {
    const el = scroller.current
    if (!el || el.clientWidth === 0) return
    arrive(Math.round(el.scrollLeft / el.clientWidth))
  }

  const finish = () => {
    pause()
    bank(joke.id)
    setFinished(true)
  }

  const leave = (to: string) => {
    settle()
    const here = joke ? (times.current[joke.id] ?? 0) : 0
    const unsaved = joke && here >= 1000 && here !== (banked.current[joke.id] ?? 0)
    if (finished || !unsaved) return go(to)
    const resume = running
    pause()
    setSheet({ kind: 'leave', to, resume })
  }

  // Redraw the clock while it runs.
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setTick((n) => n + 1), 200)
    return () => clearInterval(timer)
  }, [running])

  // Pause when the screen locks or the page is hidden.
  const pauseRef = useRef(pause)
  pauseRef.current = pause
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) pauseRef.current()
    }
    const onPageHide = () => pauseRef.current()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])

  // Show a newly added bit as soon as it exists.
  useLayoutEffect(() => {
    const el = scroller.current
    if (slideTo.current === null || !el || editing) return
    el.scrollTo({ left: slideTo.current * el.clientWidth })
    slideTo.current = null
  }, [jokes.length, editing])

  // Arrow keys move between bits, space plays and pauses.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e) => {
    if (finished || sheet || editing) return
    if (e.key === 'ArrowRight') goTo(index + 1)
    else if (e.key === 'ArrowLeft') goTo(index - 1)
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      if (running) pause()
      else play()
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const shell = 'mx-auto flex h-dvh max-w-[640px] flex-col px-5 pt-[env(safe-area-inset-top)]'

  if (!joke) {
    return (
      <div className={shell}>
        <TopBar onBack={() => go('/')} backLabel="Back to set lists" />
        <p className="text-[19px] leading-[1.55] text-quiet">No bits in this list yet.</p>
      </div>
    )
  }

  const total = jokes.reduce((sum, j) => sum + elapsed(j.id), 0)

  if (finished) {
    return (
      <div className={shell}>
        <TopBar onBack={() => go('/')} backLabel="Back to set lists" />
        <p className="pb-2 text-[13px] font-semibold text-quiet">{list.name}</p>
        <h1 className="pb-5 text-[28px] leading-tight font-semibold">Run finished</h1>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ol className="border-t border-hairline">
            {jokes.map((j, i) => (
              <li key={j.id} className="flex items-baseline gap-4 border-b border-hairline py-4">
                <span className="w-6 shrink-0 text-[15px] text-quiet tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 text-[19px] leading-snug break-words">{j.title}</span>
                <span className="shrink-0 text-[15px] text-quiet tabular-nums">
                  {times.current[j.id] ? formatTime(times.current[j.id]) : 'Not timed'}
                </span>
              </li>
            ))}
          </ol>
          <p className="flex items-baseline justify-between py-4 text-[19px] font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatTime(total)}</span>
          </p>
        </div>
        <div className="-mx-5 flex flex-col gap-3 border-t border-hairline px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button onClick={() => go('/')} className={primaryButton}>
            Done
          </button>
          <button onClick={onRestart} className={plainButton}>
            Rehearse again
          </button>
        </div>
      </div>
    )
  }

  // Touch and trackpad swipes are the carousel's own scrolling. A mouse gets click-and-drag.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const start = drag.current
    drag.current = null
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    goTo(dx < 0 ? index + 1 : index - 1)
  }

  const openEditor = (adding: boolean) => {
    const resume = running
    pause()
    setSheet(null)
    setEditing({ resume, adding })
  }
  const closeEditor = () => {
    if (editing?.resume) play()
    setEditing(null)
  }

  const bankedCount = Object.keys(banked.current).length

  return (
    <div className={shell}>
      <TopBar
        onBack={() => leave('/')}
        backLabel="Back to set lists"
        right={
          <button
            aria-label="More options"
            onClick={() => setSheet({ kind: 'menu' })}
            className={iconButton}
          >
            <KebabIcon />
          </button>
        }
      >
        <p
          className={`flex gap-4 text-[15px] tabular-nums ${running ? 'text-accent' : 'text-quiet'}`}
        >
          <span>Bit {formatTime(elapsed(joke.id))}</span>
          <span>Total {formatTime(total)}</span>
        </p>
      </TopBar>

      <div
        ref={scroller}
        role="group"
        aria-label={`${list.name}, bit ${index + 1} of ${jokes.length}`}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
        className="carousel -mx-5 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain select-none"
      >
        {jokes.map((j, i) => (
          <section
            key={j.id}
            aria-hidden={i !== index}
            className="flex h-full w-full min-w-0 shrink-0 snap-start snap-always flex-col px-5"
          >
            <p className="pb-1 text-[13px] font-semibold text-quiet tabular-nums">
              {i + 1} of {jokes.length}
            </p>
            <h1 className="pb-4 text-[28px] leading-tight font-semibold break-words">{j.title}</h1>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-6">
              <Beats beats={j.beats} />
            </div>
          </section>
        ))}
      </div>

      <div className="-mx-5 flex items-center justify-between border-t border-hairline px-5 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
        <button
          aria-label="Previous bit"
          disabled={index === 0}
          onClick={() => goTo(index - 1)}
          className={`${iconButton} h-16 w-16`}
        >
          <ChevronIcon dir="left" />
        </button>
        <button
          aria-label={running ? 'Pause timer' : 'Start timer'}
          aria-pressed={running}
          onClick={running ? pause : play}
          className={`flex h-16 w-20 items-center justify-center ${running ? 'text-accent' : 'text-ink'}`}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
        </button>
        {isLast ? (
          <button aria-label="Finish run" onClick={finish} className={`${iconButton} h-16 w-16`}>
            <CheckIcon />
          </button>
        ) : (
          <button
            aria-label="Next bit"
            onClick={() => goTo(index + 1)}
            className={`${iconButton} h-16 w-16`}
          >
            <ChevronIcon dir="right" />
          </button>
        )}
      </div>

      {sheet?.kind === 'menu' && (
        <Sheet title={list.name} onClose={() => setSheet(null)}>
          <SheetActions>
            <button onClick={() => openEditor(false)} className={plainButton}>
              Edit this bit
            </button>
            <button onClick={() => openEditor(true)} className={plainButton}>
              Add a bit after this one
            </button>
            <button onClick={() => setSheet({ kind: 'export' })} className={plainButton}>
              Export set
            </button>
            <button
              onClick={() => {
                setSheet(null)
                leave(`/list/${list.id}/game`)
              }}
              className={plainButton}
            >
              Memory game
            </button>
            <button
              onClick={() => {
                setSheet(null)
                leave(`/list/${list.id}`)
              }}
              className={plainButton}
            >
              Edit set list
            </button>
            <button onClick={() => setSheet(null)} className={primaryButton}>
              Close
            </button>
          </SheetActions>
        </Sheet>
      )}

      {editing && (
        <div className="fixed inset-0 z-20 overflow-y-auto bg-paper">
          <JokeEditor
            key={editing.adding ? 'new' : joke.id}
            joke={editing.adding ? null : joke}
            backLabel="Back to the set"
            onSave={(saved) => {
              if (!editing.adding) return onSaveJoke(saved)
              onAddJoke(saved, index)
              slideTo.current = index + 1
            }}
            onDelete={() => onDeleteJoke(joke.id)}
            onClose={closeEditor}
          />
        </div>
      )}

      {sheet?.kind === 'export' && <ExportSheet list={list} onClose={() => setSheet(null)} />}

      {sheet?.kind === 'leave' && (
        <Sheet
          title="Leave this rehearsal?"
          onClose={() => {
            if (sheet.resume) play()
            setSheet(null)
          }}
        >
          <SheetText>
            Your time on this bit, {formatTime(times.current[joke.id] ?? 0)}, isn't saved yet.
            {bankedCount > 0 &&
              ` Times for the ${bankedCount === 1 ? '1 bit' : `${bankedCount} bits`} you already finished stay saved either way.`}
          </SheetText>
          <SheetActions>
            <button
              onClick={() => {
                bank(joke.id)
                go(sheet.to)
              }}
              className={primaryButton}
            >
              Save times and leave
            </button>
            <button onClick={() => go(sheet.to)} className={plainButton}>
              Discard times
            </button>
            <button
              onClick={() => {
                if (sheet.resume) play()
                setSheet(null)
              }}
              className={plainButton}
            >
              Keep rehearsing
            </button>
          </SheetActions>
        </Sheet>
      )}
    </div>
  )
}
