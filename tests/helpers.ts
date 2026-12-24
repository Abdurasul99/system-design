import type { TestContext } from 'node:test'
import type Anthropic from '@anthropic-ai/sdk'
import type { SceneInput } from '../src/shared/scene.ts'
import type { Guide } from '../src/shared/types.ts'
import { createApp } from '../src/server/app.ts'
import { Ai, claude } from '../src/server/ai/client.ts'
import { openDb } from '../src/server/db.ts'
import type { Fetch } from '../src/server/jobs/sources.ts'
import { QuestionStore } from '../src/server/questions.ts'
import { seed } from '../src/server/seed.ts'

export const usage = { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, server_tool_use: { web_search_requests: 1 } }
export type Reply = { content: object[]; stop_reason?: string; /** The unfinished input of the first tool call, as it looks while the model is still writing */ draft?: unknown }

/** Stands in for the SDK: returns the scripted replies in order and remembers the requests. */
export function fakeClient(replies: (Reply | Error)[]) {
  const requests: Record<string, any>[] = []
  const client = { beta: { messages: { stream(params: Record<string, unknown>) {
    requests.push(JSON.parse(JSON.stringify(params)))
    const reply = replies.shift()
    const handlers: Record<string, (value: any, snapshot?: any) => void> = {}
    return {
      on(event: string, handler: (value: any, snapshot?: any) => void) { handlers[event] = handler; return this },
      async finalMessage() {
        await new Promise(resolve => setTimeout(resolve, 20))
        if (!reply) throw new Error('unexpected request')
        if (reply instanceof Error) throw reply
        const { draft, ...message } = reply
        const call = (reply.content as any[]).findIndex(block => block.type === 'tool_use')
        if (draft) handlers.streamEvent?.({ type: 'content_block_delta', index: call, delta: { type: 'input_json_delta', partial_json: '' } }, { content: (reply.content as any[]).map((block, index) => (index === call ? { ...block, input: draft } : block)) })
        for (const block of reply.content as any[]) {
          handlers.contentBlock?.(block)
          if (block.type === 'text') handlers.text?.(block.text)
        }
        return { model: 'claude-opus-5-6', usage, container: null, stop_reason: 'end_turn', ...message }
      },
    }
  } } } }
  return { client: client as unknown as Anthropic, requests }
}

/** The first test of a file builds the database with all migrations and questions, the others get a copy of it. */
let ready: Promise<Blob> | undefined
async function readyDb() {
  ready ??= (async () => { const db = await openDb({ folder: null }); await seed(new QuestionStore(db)); const copy = await db.copy!(); await db.close(); return copy })()
  return openDb({ folder: null, copy: await ready })
}
export async function setup(t?: TestContext, replies: (Reply | Error)[] = [], options: { budget?: number; login?: boolean; limitMs?: number; vacancies?: Fetch } = {}) {
  const db = await readyDb()
  t?.after(() => db.close())
  const store = new QuestionStore(db)
  const fake = fakeClient(replies)
  const app = await createApp({ db, store, ai: new Ai(db, claude(), options.budget ?? 5, fake.client), requireLogin: options.login ?? false, ...(options.vacancies ? { vacancies: options.vacancies } : {}), ...(options.limitMs ? { serverless: { limitMs: options.limitMs, keepAlive: () => {} } } : {}) })
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(`http://localhost${path}`, { method, headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) })
  const json = async <T>(method: string, path: string, body?: unknown) => await (await call(method, path, body)).json() as T
  return { db, store, app, call, json, requests: fake.requests }
}
export const text = (value: unknown): Reply => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] })
export const toolCall = (name: string, input: unknown, draft?: unknown): Reply => ({ content: [{ type: 'tool_use', id: 't1', name, input }], stop_reason: 'tool_use', ...(draft ? { draft } : {}) })
/** A small drawing as the model writes it. */
export const sceneInput: SceneInput = {
  title: 'Cache', parts: [{ id: 'api', name: 'Service', picture: 'server', column: 0, row: 0 }, { id: 'cache', name: 'Redis', picture: 'cache', column: 1, row: 0 }],
  steps: [{ title: 'A miss', text: 'Nothing is stored yet.', moments: [{ say: 'The service asks.', from: 'api', to: 'cache', label: '42?', tone: 'wait', changes: [{ part: 'cache', status: 'miss', tone: 'wait' }] }] }],
}
/** A guide as the model writes it. */
export const guideInput = { goal: 'g', clarify: [], scene: sceneInput, estimates: [], sections: [], frames: [], code: null, mistakes: [], followups: [], script: 's' } satisfies Omit<Guide, 'scene'> & { scene: SceneInput }
/** Question 1 is a coding task, so its walkthrough is written in three parts. Every part takes what it needs from the same answer. */
export const GUIDE_PARTS = 3
export const guideReplies = (): Reply[] => Array.from({ length: GUIDE_PARTS }, () => text(guideInput))
export const events = async (response: Response) => (await response.text()).split('\n').filter(line => line.startsWith('data: ')).map(line => JSON.parse(line.slice(6)))
