import { useEffect } from 'react'
import type { Beat } from './types'

/** In-memory navigation: the app works the same on its own and inside a Claude artifact. */
let currentPath = '/'
const navListeners = new Set<() => void>()

export function go(path: string) {
  currentPath = path
  navListeners.forEach((listener) => listener())
}

export function getPath() {
  return currentPath
}

export function onNavigate(listener: () => void) {
  navListeners.add(listener)
  return () => {
    navListeners.delete(listener)
  }
}

export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full max-w-[640px] flex-col px-5 pt-[env(safe-area-inset-top)]">
      {children}
    </div>
  )
}

export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-auto border-t border-hairline bg-paper px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      {children}
    </div>
  )
}

/** Top row: back chevron on the left, optional action on the right. */
export function TopBar({
  onBack,
  backLabel,
  right,
  children,
}: {
  onBack: () => void
  backLabel: string
  right?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="-mx-4 flex h-14 shrink-0 items-center justify-between">
      <button aria-label={backLabel} onClick={onBack} className={iconButton}>
        <ChevronIcon dir="left" />
      </button>
      {children}
      {right ?? <span className="w-14" />}
    </div>
  )
}

export const iconButton =
  'flex h-14 w-14 shrink-0 items-center justify-center text-ink disabled:text-hairline'
export const primaryButton =
  'flex min-h-14 w-full items-center justify-center bg-ink px-4 text-[17px] font-semibold text-paper disabled:bg-hairline disabled:text-quiet'
export const plainButton =
  'flex min-h-14 w-full items-center justify-center border border-ink px-4 text-[17px] font-semibold text-ink disabled:border-hairline disabled:text-quiet'
export const fieldLabel = 'block pb-2 text-[13px] font-semibold text-quiet'
export const textField =
  'block min-h-14 w-full rounded-none border border-ink bg-paper px-4 py-3 text-[19px] leading-[1.55] text-ink outline-none'

const PATHS = {
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
}

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {children}
    </svg>
  )
}

export function ChevronIcon({ dir }: { dir: keyof typeof PATHS }) {
  return (
    <Svg>
      <path
        d={PATHS[dir]}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function CheckIcon() {
  return (
    <Svg>
      <path
        d="M4 12.5l5 5L20 6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function PencilIcon() {
  return (
    <Svg>
      <path
        d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function KebabIcon() {
  return (
    <Svg>
      <circle cx="12" cy="5" r="1.75" fill="currentColor" />
      <circle cx="12" cy="12" r="1.75" fill="currentColor" />
      <circle cx="12" cy="19" r="1.75" fill="currentColor" />
    </Svg>
  )
}

export function GripIcon() {
  return (
    <Svg>
      <path d="M5 9h14M5 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  )
}

export function PlayIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M10 6l16 10-16 10z" fill="currentColor" />
    </svg>
  )
}

export function PauseIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M9 6h5v20H9zM18 6h5v20h-5z" fill="currentColor" />
    </svg>
  )
}

export function bitCount(n: number) {
  return n === 1 ? '1 bit' : `${n} bits`
}

export function formatTime(ms: number) {
  const total = Math.floor(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Beats, one per line. A sub-beat is indented with an open circle.
 * A beat with sub-beats under it is bold with a filled dot.
 */
export function Beats({ beats }: { beats: Beat[] }) {
  if (beats.length === 0) {
    return <p className="text-[19px] leading-[1.55] text-quiet">No beats yet</p>
  }
  return (
    <ul>
      {beats.map((beat, i) => {
        if (beat.indent === 1) {
          return (
            <li key={i} className="flex gap-2.5 pl-6 text-[18px] leading-[1.55] text-quiet">
              <span
                aria-hidden="true"
                className="mt-[0.6em] size-2 shrink-0 rounded-full border border-quiet"
              />
              <span className="min-w-0 break-words">{beat.text}</span>
            </li>
          )
        }
        if (beats[i + 1]?.indent === 1) {
          return (
            <li key={i} className="flex gap-2.5 text-[19px] leading-[1.55] font-bold text-ink">
              <span aria-hidden="true" className="mt-[0.6em] size-2 shrink-0 rounded-full bg-ink" />
              <span className="min-w-0 break-words">{beat.text}</span>
            </li>
          )
        }
        return (
          <li key={i} className="text-[19px] leading-[1.55] break-words text-ink">
            {beat.text}
          </li>
        )
      })}
    </ul>
  )
}

/** Bottom sheet. Tapping outside or pressing Escape calls onClose. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end bg-ink/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto max-h-[90dvh] w-full max-w-[640px] overflow-y-auto border-t border-hairline bg-paper px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))]"
      >
        <h2 className="pb-2 text-[19px] leading-snug font-semibold text-ink">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function SheetText({ children }: { children: React.ReactNode }) {
  return <p className="pb-4 text-[17px] leading-[1.5] text-ink">{children}</p>
}

export function SheetActions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-3 pt-2">{children}</div>
}
