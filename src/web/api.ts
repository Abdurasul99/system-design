import { useCallback, useEffect, useState } from 'react'

export class ApiError extends Error {
  constructor(readonly code: string) { super(code) }
}

async function request(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method, signal: signal ?? null,
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('offline')
  }
  if (response.ok && !response.headers.get('content-type')?.includes('text/html')) return response
  // A static host or the dev proxy without a server answers with its own page instead of JSON.
  const detail = await response.json().catch(() => null) as { error?: string } | null
  if (detail?.error === 'unauthorized') window.dispatchEvent(new Event('lab-unauthorized'))
  throw new ApiError(detail?.error ?? 'offline')
}

export async function api<Result>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<Result> {
  return await (await request(method, path, body)).json() as Result
}

/** Reads a server-sent event stream. fetch is used instead of EventSource because it can send POST bodies. */
export async function stream<Event>(method: 'GET' | 'POST', path: string, onEvent: (event: Event) => void, body?: unknown, signal?: AbortSignal) {
  const response = await request(method, path, body, signal)
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += value
    const chunks = buffer.split('\n\n')
    buffer = chunks.pop()!
    for (const chunk of chunks) {
      const data = chunk.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n')
      if (data) onEvent(JSON.parse(data) as Event)
    }
  }
}

export const errorCode = (error: unknown) => (error instanceof ApiError ? error.code : 'failed')

export function useApi<Result>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: Result | null; error: string | null }>({ path: null, data: null, error: null })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!path) return
    let current = true
    api<Result>('GET', path).then(
      data => { if (current) setState({ path, data, error: null }) },
      error => { if (current) setState({ path, data: null, error: errorCode(error) }) },
    )
    return () => { current = false }
  }, [path, version])
  const reload = useCallback(() => setVersion(value => value + 1), [])
  // While a new path loads, the previous data stays visible so lists do not flicker.
  return { data: state.data, error: state.path === path ? state.error : null, loading: state.path !== path, reload }
}
