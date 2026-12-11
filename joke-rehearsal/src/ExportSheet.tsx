import { useEffect, useRef, useState } from 'react'
import type { SetList } from './types'
import { capability, inClaude, type Downloads } from './claude'
import { canShareFiles, downloadFiles, prefersShare, renderSetImages, slug } from './exportImages'
import { zipFiles } from './zip'
import { Sheet, SheetActions, SheetText, plainButton, primaryButton } from './ui'

type Status = 'drawing' | 'ready' | 'shared' | 'downloaded' | 'failed'

export function ExportSheet({ list, onClose }: { list: SetList; onClose: () => void }) {
  const claude = inClaude()
  const [status, setStatus] = useState<Status>('drawing')
  const [files, setFiles] = useState<File[]>([])
  const [saver, setSaver] = useState<Downloads | null>(null)
  const [waited, setWaited] = useState(false)
  const [next, setNext] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const started = useRef(false)

  const share = async (toShare: File[]) => {
    try {
      await navigator.share({ files: toShare })
      setStatus('shared')
    } catch {
      // Cancelled, or the browser wants a fresh tap. The Share button stays on screen.
      setStatus('ready')
    }
  }

  const download = async (toSave: File[]) => {
    await downloadFiles(toSave)
    setStatus('downloaded')
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    if (claude) {
      capability<Downloads>('downloads').then(setSaver)
      setTimeout(() => setWaited(true), 10_000)
    }
    renderSetImages(list)
      .then((made) => {
        setFiles(made)
        setStatus('ready')
        if (claude) return // Inside Claude every save needs its own tap.
        return prefersShare(made) ? share(made) : download(made)
      })
      .catch(() => setStatus('failed'))
  }, [list, claude])

  /** Saves through Claude. Returns true when the file was handed over. */
  const save = async (filename: string, data: Blob) => {
    if (!saver || busy) return false
    setBusy(true)
    setNote('')
    try {
      await saver.save({ filename, data })
      return true
    } catch (e) {
      const code = (e as { code?: string })?.code
      if (code === 'declined') setNote('Not saved. Tap again when you want it.')
      else if (code === 'rate_limited') setNote('Too fast. Wait a moment, then tap again.')
      else setNote("Saving isn't available in this view. Try opening the app in a browser.")
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveNext = async () => {
    const file = files[next]
    if (file && (await save(file.name, file))) setNext(next + 1)
  }

  const saveZip = async () => {
    if (await save(`${slug(list.name)}-set.zip`, await zipFiles(files))) {
      setNote('Zip saved. Open it in Files to get all the images.')
    }
  }

  const count = files.length === 1 ? '1 image' : `${files.length} images`
  const drawn = files.length > 0
  const allSaved = drawn && next >= files.length

  return (
    <Sheet title="Export set" onClose={onClose}>
      <SheetText>
        {status === 'drawing' && `Drawing ${list.jokes.length} images…`}
        {status === 'failed' && "The images couldn't be drawn. Close this and try again."}
        {status === 'shared' && `${count} shared. If you chose Save Images, they're in Photos.`}
        {status === 'downloaded' && `${count} downloaded, one per bit.`}
        {status === 'ready' && !claude && `${count} ready, one per bit.`}
        {status === 'ready' && claude && allSaved && `All ${count} saved.`}
        {status === 'ready' &&
          claude &&
          !allSaved &&
          (saver
            ? `${count} ready, one per bit. Each tap saves the next image. Choose Save Image to put it in Photos.`
            : waited
              ? "Saving isn't available in this view. Try opening the app in a browser."
              : 'Getting ready to save…')}
      </SheetText>
      {note && <p className="pb-4 text-[15px] leading-[1.5] text-quiet">{note}</p>}

      <SheetActions>
        {claude && drawn && saver && !allSaved && (
          <button disabled={busy} onClick={saveNext} className={`${primaryButton} tabular-nums`}>
            Save image {next + 1} of {files.length}
          </button>
        )}
        {claude && drawn && saver && (
          <button disabled={busy} onClick={saveZip} className={plainButton}>
            Save all as one zip
          </button>
        )}
        {!claude && drawn && canShareFiles(files) && (
          <button onClick={() => share(files)} className={primaryButton}>
            Share images
          </button>
        )}
        {!claude && drawn && (
          <button onClick={() => download(files)} className={plainButton}>
            Download images
          </button>
        )}
        <button onClick={onClose} className={plainButton}>
          Close
        </button>
      </SheetActions>
    </Sheet>
  )
}
