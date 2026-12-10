import { useEffect, useRef, useState } from 'react'
import type { SetList } from './types'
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

type Props = { list: SetList; onBank: (jokeId: string, ms: number) => void }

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

function Run({ list, onBank, onRestart }: Props & { onRestart: () => void }) {
  const jokes = list.jokes
  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [sheet, setSheet] = useState<OpenSheet>(null)
  const [, setTick] = useState(0)

  /** Time on each bit this run, by joke id, not counting the stretch still running. */
  const times = useRef<Record<string, number>>({})
  /** What has been saved to the list for each bit this run. */
  const banked = useRef<Record<string, number>>({})
  const startedAt = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const wheel = useRef({ sum: 0, locked: false, timer: 0 })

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
    if (ms > 0 && banked.current[id] !== ms) {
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

  const goTo = (next: number) => {
    if (finished || sheet || next < 0 || next >= jokes.length) return
    settle()
    bank(joke.id)
    setIndex(next)
  }

  const finish = () => {
    pause()
    bank(joke.id)
    setFinished(true)
  }

  const leave = (to: string) => {
    settle()
    const unsaved = joke && (times.current[joke.id] ?? 0) !== (banked.current[joke.id] ?? 0)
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

  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [index])

  // Arrow keys move between bits, space plays and pauses.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e) => {
    if (finished || sheet) return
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
          <button onClick={() => go(`/list/${list.id}`)} className={primaryButton}>
            Done
          </button>
          <button onClick={onRestart} className={plainButton}>
            Rehearse again
          </button>
        </div>
      </div>
    )
  }

  const onPointerDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const start = swipe.current
    swipe.current = null
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    goTo(dx < 0 ? index + 1 : index - 1)
  }
  // Trackpad: a two-finger sideways swipe moves one bit, however long the glide.
  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    const w = wheel.current
    clearTimeout(w.timer)
    w.timer = window.setTimeout(() => {
      w.sum = 0
      w.locked = false
    }, 180)
    if (w.locked) return
    w.sum += e.deltaX
    if (Math.abs(w.sum) > 90) {
      w.locked = true
      goTo(w.sum > 0 ? index + 1 : index - 1)
    }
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
        className="flex min-h-0 flex-1 touch-pan-y flex-col select-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
        onWheel={onWheel}
      >
        <p className="pb-1 text-[13px] font-semibold text-quiet tabular-nums">
          {index + 1} of {jokes.length}
        </p>
        <h1 className="pb-4 text-[28px] leading-tight font-semibold break-words">{joke.title}</h1>
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
          <Beats beats={joke.beats} />
        </div>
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
            <button onClick={() => setSheet({ kind: 'export' })} className={plainButton}>
              Export set
            </button>
            <button
              onClick={() => {
                setSheet(null)
                leave(`/list/${list.id}`)
              }}
              className={plainButton}
            >
              Set list
            </button>
            <button onClick={() => setSheet(null)} className={primaryButton}>
              Close
            </button>
          </SheetActions>
        </Sheet>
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
