/** The Claude artifact runtime, when the app is open as a Claude artifact. */
type ClaudeRuntime = { use(name: string): Promise<unknown> }

declare global {
  interface Window {
    claude?: ClaudeRuntime
  }
}

export function inClaude(): boolean {
  return typeof window.claude?.use === 'function'
}

/** Resolves the capability, or null when this view doesn't have it. */
export async function capability<T>(name: string): Promise<T | null> {
  try {
    if (!inClaude()) return null
    return ((await window.claude!.use(name)) as T | null) ?? null
  } catch {
    return null
  }
}

export type Downloads = {
  save(request: { filename: string; data: Blob | string }): Promise<{ status: string }>
}

type Meta = { fromCache: boolean; hasPendingWrites: boolean }
export type DocSnap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
export type QuerySnap = { docs: DocSnap[]; metadata: Meta }
export type Db = {
  collection(path: string): {
    doc(id: string): { set(data: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
    onSnapshot(next: (snap: QuerySnap) => void, error?: (e: { code: string }) => void): () => void
  }
}
