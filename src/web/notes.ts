import { useEffect, useRef, useState } from 'react'
import { NOTES, type Note, type NoteBody, type NoteKind } from '../shared/notes.ts'
import { api } from './api.ts'
import { readDraft, saveDraft } from './progress.ts'

const SAVE_AFTER_MS = 1500
interface Draft { at: string; note: unknown; /** `updatedAt` of the copy in the account that is equal to this draft */ saved?: string }

/** What to continue with: the copy in the account, or a draft of this browser that never got there. */
function remembered<Kind extends NoteKind>(kind: Kind, name: string, stored: Note<NoteBody<Kind>> | undefined): NoteBody<Kind> | null {
  try {
    const draft = JSON.parse(readDraft(name) ?? 'null') as Draft | null
    const isNewer = draft && (!stored || (draft.saved ? draft.saved === stored.updatedAt : draft.at > stored.updatedAt))
    if (isNewer) return NOTES[kind].parse(draft.note) as NoteBody<Kind>
  } catch { /* a damaged draft */ }
  return stored ? NOTES[kind].parse(stored.body) as NoteBody<Kind> : null
}

/** A text that is kept while it is written: at once in this browser, and a moment later in the account. */
export function useNote<Kind extends NoteKind>(kind: Kind, key: string, stored: Note<NoteBody<Kind>> | undefined, start: (old: NoteBody<Kind> | null) => NoteBody<Kind>) {
  type Body = NoteBody<Kind>
  const name = `${kind}-${key}`, path = `/notes/${kind}/${key}`
  const [note, setNote] = useState(stored)
  const [body, setBody] = useState(() => start(remembered(kind, name, stored)))
  const [state, setState] = useState<'saved' | 'waiting' | 'failed'>('saved')
  const latest = useRef(body)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // One after another, so an older text never arrives after a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  function save(): Promise<Note<Body>> {
    clearTimeout(timer.current)
    timer.current = undefined
    const saving = queue.current.catch(() => {}).then(async () => {
      const sent = latest.current
      const saved = await api<Note<Body>>('PUT', path, sent)
      if (latest.current === sent) saveDraft(name, JSON.stringify({ at: saved.updatedAt, note: sent, saved: saved.updatedAt } satisfies Draft))
      return saved
    })
    queue.current = saving
    return saving
  }
  function change(next: Body) {
    latest.current = next
    setBody(next)
    setState('waiting')
    saveDraft(name, JSON.stringify({ at: new Date().toISOString(), note: next } satisfies Draft))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { save().then(saved => { setNote(saved); setState(latest.current === next ? 'saved' : 'waiting') }, () => setState('failed')) }, SAVE_AFTER_MS)
  }
  // Leaving the page must not lose the last words.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current !== undefined) void save().catch(() => {}) }, [])

  async function review(success: boolean) {
    await save()
    setNote(await api<Note<Body>>('POST', `${path}/review`, { success }))
    setState('saved')
  }
  async function remove() {
    clearTimeout(timer.current)
    timer.current = undefined
    await queue.current.catch(() => {})
    // It is not in the account when nothing was ever written.
    await api('POST', `${path}/delete`, {}).catch(error => { if ((error as Error).message !== 'not_found') throw error })
    saveDraft(name, null)
  }
  return { note, body, latest, change, review, remove, state }
}
