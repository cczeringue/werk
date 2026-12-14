import { useEffect, useState } from 'react'
import type { Joke, SetList } from './types'
import { loadLists, saveLists } from './storage'
import { newId } from './id'
import { getPath, go, onNavigate } from './ui'
import { useSync } from './sync'
import { Home } from './Home'
import { Detail, ImportSet, JokeEditor } from './Detail'
import { Rehearse } from './Rehearse'
import { Game } from './Game'

type Route =
  | { screen: 'home' }
  | { screen: 'detail'; listId: string }
  | { screen: 'joke'; listId: string; jokeId: string }
  | { screen: 'import'; listId: string }
  | { screen: 'rehearse'; listId: string }
  | { screen: 'game'; listId: string }

function readRoute(): Route {
  const [root, listId, sub, jokeId] = getPath().replace(/^\//, '').split('/')
  if (root !== 'list' || !listId) return { screen: 'home' }
  if (sub === 'rehearse') return { screen: 'rehearse', listId }
  if (sub === 'game') return { screen: 'game', listId }
  if (sub === 'import') return { screen: 'import', listId }
  if (sub === 'joke' && jokeId) return { screen: 'joke', listId, jokeId }
  return { screen: 'detail', listId }
}

export default function App() {
  const [lists, setLists] = useState<SetList[]>(loadLists)
  const [route, setRoute] = useState<Route>(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    return onNavigate(onHash)
  }, [])

  const sync = useSync(lists, setLists)

  useEffect(() => {
    saveLists(lists)
  }, [lists])

  if (route.screen === 'home') return <Home lists={lists} sync={sync} onAdd={addList} />

  const list = lists.find((l) => l.id === route.listId)
  if (!list) return <Home lists={lists} sync={sync} onAdd={addList} />
  const listId = list.id

  function addList(name: string) {
    const created: SetList = { id: newId(), name, jokes: [] }
    setLists((prev) => [...prev, created])
    go(`/list/${created.id}`)
  }

  const updateJokes = (change: (jokes: Joke[]) => Joke[]) =>
    setLists((prev) => prev.map((l) => (l.id === listId ? { ...l, jokes: change(l.jokes) } : l)))

  if (route.screen === 'rehearse') {
    return (
      <Rehearse
        key={listId}
        list={list}
        onBank={(jokeId, ms) =>
          updateJokes((jokes) => jokes.map((j) => (j.id === jokeId ? { ...j, lastRunMs: ms } : j)))
        }
        onSaveJoke={(saved) =>
          updateJokes((jokes) => jokes.map((j) => (j.id === saved.id ? saved : j)))
        }
        onDeleteJoke={(jokeId) => updateJokes((jokes) => jokes.filter((j) => j.id !== jokeId))}
        onAddJoke={(added, afterIndex) =>
          updateJokes((jokes) => [
            ...jokes.slice(0, afterIndex + 1),
            added,
            ...jokes.slice(afterIndex + 1),
          ])
        }
      />
    )
  }

  if (route.screen === 'game') {
    return (
      <Game
        key={listId}
        list={list}
        onBest={(score, total) =>
          setLists((prev) =>
            prev.map((l) =>
              l.id === listId && (!l.best || score / total > l.best.score / l.best.total)
                ? { ...l, best: { score, total } }
                : l,
            ),
          )
        }
      />
    )
  }

  if (route.screen === 'import') {
    return <ImportSet list={list} onImport={(added) => updateJokes((jokes) => [...jokes, ...added])} />
  }

  if (route.screen === 'joke') {
    const joke = list.jokes.find((j) => j.id === route.jokeId) ?? null
    return (
      <JokeEditor
        key={route.jokeId}
        joke={joke}
        backLabel="Back to set list"
        onClose={() => go(`/list/${listId}`)}
        onSave={(saved) =>
          updateJokes((jokes) =>
            jokes.some((j) => j.id === saved.id)
              ? jokes.map((j) => (j.id === saved.id ? saved : j))
              : [...jokes, saved],
          )
        }
        onDelete={() => updateJokes((jokes) => jokes.filter((j) => j.id !== route.jokeId))}
      />
    )
  }

  return (
    <Detail
      key={listId}
      list={list}
      canDelete={lists.length > 1}
      onMove={(from, to) =>
        updateJokes((jokes) => {
          const next = [...jokes]
          const [moved] = next.splice(from, 1)
          next.splice(to, 0, moved)
          return next
        })
      }
      onRename={(name) =>
        setLists((prev) => prev.map((l) => (l.id === listId ? { ...l, name } : l)))
      }
      onDelete={() => {
        setLists((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== listId) : prev))
        go('/')
      }}
    />
  )
}
