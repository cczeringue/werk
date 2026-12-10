import { useEffect, useRef, useState } from 'react'
import type { SetList } from './types'
import { canShareFiles, downloadFiles, prefersShare, renderSetImages } from './exportImages'
import { Sheet, SheetActions, SheetText, plainButton, primaryButton } from './ui'

type Status = 'drawing' | 'ready' | 'shared' | 'downloaded' | 'failed'

export function ExportSheet({ list, onClose }: { list: SetList; onClose: () => void }) {
  const [status, setStatus] = useState<Status>('drawing')
  const [files, setFiles] = useState<File[]>([])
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
    renderSetImages(list)
      .then((made) => {
        setFiles(made)
        setStatus('ready')
        return prefersShare(made) ? share(made) : download(made)
      })
      .catch(() => setStatus('failed'))
  }, [list])

  const count = files.length === 1 ? '1 image' : `${files.length} images`

  return (
    <Sheet title="Export set" onClose={onClose}>
      <SheetText>
        {status === 'drawing' && `Drawing ${list.jokes.length} images…`}
        {status === 'ready' && `${count} ready, one per bit.`}
        {status === 'shared' && `${count} shared. If you chose Save Images, they're in Photos.`}
        {status === 'downloaded' && `${count} downloaded, one per bit.`}
        {status === 'failed' && "The images couldn't be drawn. Close this and try again."}
      </SheetText>
      <SheetActions>
        {files.length > 0 && canShareFiles(files) && (
          <button onClick={() => share(files)} className={primaryButton}>
            Share images
          </button>
        )}
        {files.length > 0 && (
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
