import type { Joke, SetList } from './types'

const WIDTH = 1080
const HEIGHT = 1920
const PAD = 96
const INK = '#111111'
const QUIET = '#6B6B6B'
const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

type Op =
  | { kind: 'text'; text: string; x: number; y: number; font: string; color: string }
  | { kind: 'dot'; x: number; y: number; r: number; filled: boolean }

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Lays one bit out at a given scale. Returns what to draw and where it ends. */
function layout(
  ctx: CanvasRenderingContext2D,
  list: SetList,
  joke: Joke,
  index: number,
  scale: number,
) {
  const ops: Op[] = []
  const px = (n: number) => Math.round(n * scale)
  let y = PAD

  const block = (
    text: string,
    size: number,
    weight: number,
    color: string,
    lineHeight: number,
    x: number,
  ) => {
    const font = `${weight} ${px(size)}px ${FONT}`
    ctx.font = font
    const step = px(size * lineHeight)
    for (const line of wrap(ctx, text, WIDTH - PAD - x)) {
      ops.push({ kind: 'text', text: line, x, y: y + step / 2, font, color })
      y += step
    }
  }

  block(`${index + 1} of ${list.jokes.length} · ${list.name}`, 36, 600, QUIET, 1.4, PAD)
  y += px(20)
  block(joke.title, 78, 600, INK, 1.2, PAD)
  y += px(44)

  if (joke.beats.length === 0) block('No beats yet', 52, 400, QUIET, 1.55, PAD)

  joke.beats.forEach((beat, i) => {
    const r = px(11)
    const gap = px(28)
    if (beat.indent === 1) {
      const x = PAD + px(66)
      ops.push({ kind: 'dot', x: x + r, y: y + px(50 * 1.55) / 2, r, filled: false })
      block(beat.text, 50, 400, QUIET, 1.55, x + r * 2 + gap)
    } else if (joke.beats[i + 1]?.indent === 1) {
      ops.push({ kind: 'dot', x: PAD + r, y: y + px(52 * 1.55) / 2, r, filled: true })
      block(beat.text, 52, 700, INK, 1.55, PAD + r * 2 + gap)
    } else {
      block(beat.text, 52, 400, INK, 1.55, PAD)
    }
  })

  return { ops, bottom: y + PAD }
}

function drawBit(list: SetList, joke: Joke, index: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  let ctx = canvas.getContext('2d')!

  // Shrink long bits to fit one screen. Past the smallest size, let the image grow taller.
  let plan = layout(ctx, list, joke, index, 1)
  for (const scale of [0.9, 0.8, 0.7]) {
    if (plan.bottom <= HEIGHT) break
    plan = layout(ctx, list, joke, index, scale)
  }
  if (plan.bottom > HEIGHT) {
    canvas.height = plan.bottom
    ctx = canvas.getContext('2d')!
  }

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'middle'
  for (const op of plan.ops) {
    if (op.kind === 'text') {
      ctx.font = op.font
      ctx.fillStyle = op.color
      ctx.fillText(op.text, op.x, op.y)
    } else {
      ctx.beginPath()
      ctx.arc(op.x, op.y, op.filled ? op.r : op.r - 2, 0, Math.PI * 2)
      if (op.filled) {
        ctx.fillStyle = INK
        ctx.fill()
      } else {
        ctx.lineWidth = 4
        ctx.strokeStyle = QUIET
        ctx.stroke()
      }
    }
  }
  return canvas
}

export function slug(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'bit'
  )
}

/** One PNG per bit, in set order. */
export async function renderSetImages(list: SetList): Promise<File[]> {
  const files: File[] = []
  for (let i = 0; i < list.jokes.length; i++) {
    const joke = list.jokes[i]
    const canvas = drawBit(list, joke, i)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Could not draw an image')
    const name = `${slug(list.name)}-${String(i + 1).padStart(2, '0')}-${slug(joke.title)}.png`
    files.push(new File([blob], name, { type: 'image/png' }))
  }
  return files
}

export function canShareFiles(files: File[]): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files })
}

/** Phones and tablets get the share sheet. Everything else downloads. */
export function prefersShare(files: File[]): boolean {
  return canShareFiles(files) && window.matchMedia('(pointer: coarse)').matches
}

export async function downloadFiles(files: File[]): Promise<void> {
  for (const file of files) {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}
