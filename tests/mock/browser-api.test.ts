// The network is replaced, so every way a request can go wrong is repeatable.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, mock, test } from 'node:test'
import { api, ApiError, errorCode, stream } from '../../src/web/api.ts'

const locked = mock.fn()
beforeEach(() => { Object.assign(globalThis, { window: { dispatchEvent: locked } }) })
afterEach(() => { mock.restoreAll(); locked.mock.resetCalls() })
const answer = (body: BodyInit, init: ResponseInit = {}) => mock.method(globalThis, 'fetch', async () => new Response(body, { headers: { 'content-type': 'application/json' }, ...init }))
const refused = (code: string) => (error: unknown) => error instanceof ApiError && error.code === code

describe('api with a mocked network', () => {
  test('a change is sent as JSON', async () => {
    // Arrange
    const fetch = answer('{"ok":true}')
    // Act
    const result = await api('POST', '/target', { company: 'Uber' })
    // Assert
    const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit]
    assert.deepEqual([url, init.method, init.body, result], ['/api/target', 'POST', '{"company":"Uber"}', { ok: true }])
  })

  test('a broken connection becomes "offline"', async () => {
    // Arrange
    mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
    // Act
    const call = api('GET', '/me')
    // Assert
    await assert.rejects(call, refused('offline'))
  })

  test('a web page instead of data becomes "offline"', async () => {
    // Arrange
    answer('<html></html>', { headers: { 'content-type': 'text/html' } })
    // Act
    const call = api('GET', '/me')
    // Assert
    await assert.rejects(call, refused('offline'))
  })

  test('an ended session locks the page', async () => {
    // Arrange
    answer('{"error":"unauthorized"}', { status: 401 })
    // Act
    const call = api('GET', '/questions')
    // Assert
    await assert.rejects(call, refused('unauthorized'))
    assert.equal(locked.mock.callCount(), 1)
  })

  test('a wrong password does not lock the page', async () => {
    // Arrange
    answer('{"error":"wrong_login"}', { status: 401 })
    // Act
    const call = api('POST', '/login', {})
    // Assert
    await assert.rejects(call, refused('wrong_login'))
    assert.equal(locked.mock.callCount(), 0)
  })

  test('events cut in the middle of a letter are put together again', async () => {
    // Arrange
    const bytes = new TextEncoder().encode(': keep-alive\n\ndata: {"text":"Привет"}\n\ndata: {"text":"мир"}\n\n')
    const pieces = new ReadableStream({ start(control) { for (let at = 0; at < bytes.length; at += 5) control.enqueue(bytes.slice(at, at + 5)); control.close() } })
    answer(pieces, { headers: { 'content-type': 'text/event-stream' } })
    const seen: string[] = []
    // Act
    await stream<{ text: string }>('GET', '/x', event => seen.push(event.text))
    // Assert
    assert.deepEqual(seen, ['Привет', 'мир'])
  })

  test('an unexpected failure has a safe code', () => {
    // Arrange
    const failure = new Error('secret details')
    // Act
    const code = errorCode(failure)
    // Assert
    assert.equal(code, 'failed')
  })
})
