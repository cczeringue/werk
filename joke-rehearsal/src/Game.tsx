import { useEffect, useRef, useState } from 'react'
import type { SetList } from './types'
import { Beats, CheckIcon, TopBar, go, plainButton, primaryButton } from './ui'

/**
 * Memory game: walk the set in order. At every step, pick what comes next
 * (the next bit, then each beat inside it) from three choices.
 */

type Question = {
  jokeIndex: number
  /** -1 asks for the bit's title. Otherwise the index of the beat being asked for. */
  beatIndex: number
  choices: string[]
  answer: number
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The right answer plus up to two wrong ones, in random order. */
function makeChoices(correct: string, near: string[], far: string[]) {
  const wrong: string[] = []
  for (const text of [...near, ...shuffle(far)]) {
    if (wrong.length === 2) break
    if (text !== correct && !wrong.includes(text)) wrong.push(text)
  }
  if (wrong.length === 0) return null
  const choices = shuffle([correct, ...wrong])
  return { choices, answer: choices.indexOf(correct) }
}

function buildQuestions(list: SetList): Question[] {
  const questions: Question[] = []
  const allBeats = list.jokes.flatMap((j) => j.beats.map((b) => b.text))

  list.jokes.forEach((joke, jokeIndex) => {
    // Which bit is next? Wrong answers lean on the bits still to come.
    const later = shuffle(list.jokes.slice(jokeIndex + 1).map((j) => j.title))
    const earlier = list.jokes.slice(0, jokeIndex).map((j) => j.title)
    const title = makeChoices(joke.title, later, earlier)
    if (title) questions.push({ jokeIndex, beatIndex: -1, ...title })

    // Which beat is next? Wrong answers lean on other beats of the same bit.
    joke.beats.forEach((beat, beatIndex) => {
      const sameBit = [
        ...shuffle(joke.beats.slice(beatIndex + 1).map((b) => b.text)),
        ...shuffle(joke.beats.slice(0, beatIndex).map((b) => b.text)),
      ]
      const made = makeChoices(beat.text, sameBit, allBeats)
      if (made) questions.push({ jokeIndex, beatIndex, ...made })
    })
  })
  return questions
}

const shell = 'mx-auto flex h-dvh max-w-[640px] flex-col px-5 pt-[env(safe-area-inset-top)]'
const footer =
  '-mx-5 flex flex-col gap-3 border-t border-hairline px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]'

export function Game({
  list,
  onBest,
}: {
  list: SetList
  onBest: (score: number, total: number) => void
}) {
  const [round, setRound] = useState(0)
  return <Round key={round} list={list} onBest={onBest} onAgain={() => setRound(round + 1)} />
}

function Round({
  list,
  onBest,
  onAgain,
}: {
  list: SetList
  onBest: (score: number, total: number) => void
  onAgain: () => void
}) {
  // The round keeps the set and the best score as they were when it started.
  const [jokes] = useState(list.jokes)
  const [previousBest] = useState(list.best ?? null)
  const [questions] = useState(() => buildQuestions(list))
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [misses, setMisses] = useState<Record<string, number>>({})
  const [done, setDone] = useState(false)
  const timer = useRef(0)
  const scoreRef = useRef(0)
  const advanceRef = useRef(() => {})
  const context = useRef<HTMLDivElement>(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  // Keep the newest revealed beat in view.
  useEffect(() => {
    const el = context.current
    if (el) el.scrollTop = el.scrollHeight
  }, [at])

  const back = `/list/${list.id}/rehearse`
  const total = questions.length

  if (total === 0) {
    return (
      <div className={shell}>
        <TopBar onBack={() => go(back)} backLabel="Back to the set" />
        <h1 className="pb-4 text-[28px] leading-tight font-semibold">Memory game</h1>
        <p className="text-[19px] leading-[1.55] text-ink">
          This list needs at least two bits, or a bit with two beats, before there is anything to
          guess.
        </p>
      </div>
    )
  }

  if (done) {
    const isBest = !previousBest || score / total > previousBest.score / previousBest.total
    const shaky = jokes.filter((j) => misses[j.id]).sort((a, b) => misses[b.id] - misses[a.id])
    return (
      <div className={shell}>
        <TopBar onBack={() => go(back)} backLabel="Back to the set" />
        <p className="pb-2 text-[13px] font-semibold text-quiet">
          {list.name} · Memory game
        </p>
        <h1 className="pb-2 text-[28px] leading-tight font-semibold tabular-nums">
          {score} of {total}
        </h1>
        <p className="pb-5 text-[19px] leading-[1.55] text-ink tabular-nums">
          {score === total ? 'Perfect run. ' : ''}
          {isBest && previousBest ? 'New best. ' : ''}
          Longest streak {bestStreak}.
          {!isBest && previousBest ? ` Best so far ${previousBest.score} of ${previousBest.total}.` : ''}
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {shaky.length > 0 && (
            <>
              <p className="pb-2 text-[13px] font-semibold text-quiet">Shaky bits</p>
              <ol className="border-t border-hairline">
                {shaky.map((j) => (
                  <li key={j.id} className="flex items-baseline gap-4 border-b border-hairline py-4">
                    <span className="min-w-0 flex-1 text-[19px] leading-snug break-words">
                      {j.title}
                    </span>
                    <span className="shrink-0 text-[15px] text-quiet tabular-nums">
                      {misses[j.id] === 1 ? '1 miss' : `${misses[j.id]} misses`}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
        <div className={footer}>
          <button onClick={onAgain} className={primaryButton}>
            Play again
          </button>
          <button onClick={() => go(back)} className={plainButton}>
            Back to the set
          </button>
        </div>
      </div>
    )
  }

  const question = questions[at]
  const joke = jokes[question.jokeIndex]
  const askingTitle = question.beatIndex === -1
  const answered = picked !== null
  const wasRight = picked === question.answer

  const advance = () => {
    clearTimeout(timer.current)
    if (at + 1 >= total) {
      onBest(scoreRef.current, total)
      setDone(true)
    } else {
      setAt(at + 1)
      setPicked(null)
    }
  }
  advanceRef.current = advance

  const pick = (choice: number) => {
    if (answered) return
    setPicked(choice)
    if (choice === question.answer) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      setStreak(streak + 1)
      setBestStreak(Math.max(bestStreak, streak + 1))
      // A right answer moves on by itself. A miss waits so the answer can sink in.
      timer.current = window.setTimeout(() => advanceRef.current(), 550)
    } else {
      setStreak(0)
      setMisses({ ...misses, [joke.id]: (misses[joke.id] ?? 0) + 1 })
    }
  }

  const previous = question.jokeIndex > 0 ? jokes[question.jokeIndex - 1] : null

  return (
    <div className={shell}>
      <TopBar onBack={() => go(back)} backLabel="Back to the set">
        <p className="flex gap-4 text-[15px] text-quiet tabular-nums">
          <span>Score {score}</span>
          <span className={streak >= 3 ? 'font-semibold text-ink' : ''}>Streak {streak}</span>
        </p>
      </TopBar>

      <p className="pb-1 text-[13px] font-semibold text-quiet tabular-nums">
        Bit {question.jokeIndex + 1} of {jokes.length} · Question {at + 1} of {total}
      </p>
      {askingTitle ? (
        <>
          <h1 className="pb-4 text-[28px] leading-tight font-semibold">
            {previous ? 'Which bit comes next?' : 'Which bit opens the set?'}
          </h1>
          <div className="min-h-0 flex-1 overflow-y-auto pb-4">
            {previous && (
              <p className="text-[19px] leading-[1.55] break-words text-quiet">
                You just finished: {previous.title}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <h1 className="pb-4 text-[28px] leading-tight font-semibold break-words">{joke.title}</h1>
          <div ref={context} className="min-h-0 flex-1 overflow-y-auto pb-4">
            {question.beatIndex === 0 ? (
              <p className="text-[19px] leading-[1.55] text-quiet">How does it start?</p>
            ) : (
              <Beats beats={joke.beats.slice(0, question.beatIndex)} />
            )}
          </div>
        </>
      )}

      <div className={footer}>
        <p className="text-[13px] font-semibold text-quiet" aria-live="polite">
          {!answered && (askingTitle ? 'Pick the bit' : 'Pick the next beat')}
          {answered && wasRight && (streak >= 3 ? `Right. ${streak} in a row` : 'Right')}
          {answered && !wasRight && 'Not that one. The right answer is marked'}
        </p>
        {question.choices.map((choice, i) => {
          const isAnswer = i === question.answer
          const look = !answered
            ? 'border-ink text-ink'
            : isAnswer
              ? 'border-ink bg-ink text-paper'
              : i === picked
                ? 'border-hairline text-quiet line-through'
                : 'border-hairline text-quiet'
          return (
            <button
              key={`${at}-${i}`}
              disabled={answered}
              onClick={() => pick(i)}
              className={`flex min-h-14 w-full items-center gap-3 border px-4 py-2 text-left text-[17px] leading-snug ${look}`}
            >
              <span className="line-clamp-3 min-w-0 flex-1 break-words">{choice}</span>
              {answered && isAnswer && (
                <span className="shrink-0">
                  <CheckIcon />
                </span>
              )}
            </button>
          )
        })}
        {answered && !wasRight && (
          <button onClick={advance} className={primaryButton}>
            Continue
          </button>
        )}
      </div>
    </div>
  )
}
