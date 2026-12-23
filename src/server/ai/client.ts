import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { BetaMessageStream } from '@anthropic-ai/sdk/lib/BetaMessageStream'
import { z } from 'zod'
import type { Account, AiStatus } from '../../shared/types.ts'
import { OWNER_ID } from '../auth.ts'
import type { Db, Sql } from '../db.ts'

type Params = Omit<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, 'stream'>
export type Message = Anthropic.Beta.Messages.BetaMessage

export type AiErrorCode = 'no_key' | 'bad_key' | 'budget' | 'rate_limit' | 'unavailable' | 'refused' | 'incomplete' | 'web_disabled' | 'no_credits' | 'failed'
export class AiError extends Error {
  constructor(readonly code: AiErrorCode, message: string = code) { super(message) }
}

/** The company behind the AI. Both speak the same protocol; the differences are collected here. */
export interface Provider {
  name: 'Claude' | 'DeepSeek'
  model: string
  /** Searches the internet and sorts what was found into records. DeepSeek offers the search on one model, which is also the fast one. */
  webModel: string
  hasKey: () => boolean
  connect: () => Anthropic
  webTools: (quick: boolean) => Anthropic.Beta.Messages.BetaToolUnion[]
}

export const claude = (model = 'claude-opus-5-6'): Provider => ({
  name: 'Claude', model, webModel: model,
  hasKey: () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE),
  connect: () => new Anthropic(),
  webTools: quick => [
    { type: 'web_search_20260318', name: 'web_search', max_uses: quick ? 8 : 15 },
    { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: quick ? 5 : 12, max_content_tokens: 30_000 },
  ],
})

/** `deepseek-v4-pro` costs two to four times more and draws hardly any better. */
export const deepseek = (key: string, model = 'deepseek-flash'): Provider => ({
  name: 'DeepSeek', model, webModel: 'deepseek-flash',
  hasKey: () => Boolean(key),
  connect: () => new Anthropic({ baseURL: 'https://api.deepseek.com/anthropic', apiKey: key, authToken: null }),
  webTools: () => [{ type: 'deepseek_web_search', name: 'deepseek_web_search' } as unknown as Anthropic.Beta.Messages.BetaToolUnion],
})

// US dollars per million tokens. DeepSeek is cheaper outside its peak hours; the peak price is counted. An unknown model is priced like the most expensive entry, so the budget errs on the safe side.
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-haiku-5-5': { input: 0.5, output: 2.5, cacheRead: 0.05 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'deepseek-flash': { input: 0.3, output: 1.2, cacheRead: 0.006 },
  'deepseek-v4-pro': { input: 1.32, output: 3.96, cacheRead: 0.044 },
  'claude-fable-5-2': { input: 8, output: 40, cacheRead: 0.2 },
}
const WEB_SEARCH_USD = 0.01
/** A request is counted with the price of such an answer until its real cost is known. */
const RESERVED_TOKENS = 10_000

export function costUsd(model: string, usage: Message['usage']): number {
  const price = PRICES[model] ?? PRICES['claude-fable-5-2']!
  const tokens = usage.input_tokens * price.input
    + (usage.cache_creation_input_tokens ?? 0) * price.input * 1.25
    + (usage.cache_read_input_tokens ?? 0) * price.cacheRead
    + usage.output_tokens * price.output
  const searches = model.startsWith('deepseek') ? 0 : usage.server_tool_use?.web_search_requests ?? 0
  return tokens / 1e6 + searches * WEB_SEARCH_USD
}

/** An answer that broke off has no final count of tokens, so the text that did arrive is measured. */
function costSoFar(model: string, message: Message): number {
  let letters = 0
  // A tool call that broke off in the middle cannot always be read.
  try { letters = JSON.stringify(message.content).length } catch { /* The reserve covers it. */ }
  return costUsd(model, { ...message.usage, output_tokens: Math.max(message.usage.output_tokens, letters / 3) })
}

const today = () => new Date().toLocaleDateString('sv')

export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error
  const text = error instanceof Error ? error.message : String(error)
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return new AiError('bad_key', text)
  if (error instanceof Anthropic.APIError && error.status === 402) return new AiError('no_credits', text)
  if (error instanceof Anthropic.RateLimitError) return new AiError('rate_limit', text)
  if (error instanceof Anthropic.BadRequestError) {
    if (/credit balance/i.test(text)) return new AiError('no_credits', text)
    if (/web (search|fetch) is not enabled/i.test(text)) return new AiError('web_disabled', text)
    return new AiError('failed', text)
  }
  if (error instanceof Anthropic.APIConnectionError || error instanceof Anthropic.InternalServerError) return new AiError('unavailable', text)
  if (/authentication|api ?key|credential/i.test(text)) return new AiError('no_key', text)
  return new AiError('failed', text)
}

/** The only place that talks to the API: applies the daily budget, records the cost and normalises errors. */
export class Ai {
  private client: Anthropic | null

  constructor(private readonly db: Db, readonly provider: Provider, private readonly dailyBudgetUsd: number, client?: Anthropic,
    private readonly account: Pick<Account, 'id' | 'dailyBudgetUsd'> = { id: OWNER_ID, dailyBudgetUsd: null }) {
    this.client = client ?? null
  }

  /** The same client, with the cost recorded for this account and its own daily limit. */
  for(account: Pick<Account, 'id' | 'dailyBudgetUsd'>) {
    return new Ai(this.db, this.provider, this.dailyBudgetUsd, this.client ?? undefined, account)
  }

  get configured() {
    return Boolean(this.client) || this.provider.hasKey()
  }

  async status(): Promise<AiStatus> {
    const spent = await this.spentToday()
    const own = this.account.dailyBudgetUsd
    return {
      configured: this.configured,
      model: this.provider.model,
      spentTodayUsd: own === null ? spent.all : spent.own,
      dailyBudgetUsd: own ?? this.dailyBudgetUsd,
    }
  }

  private async spentToday(db: Sql = this.db): Promise<{ all: number; own: number }> {
    const [row] = await db.query<{ all: number; own: number }>(
      'SELECT coalesce(sum(cost_usd), 0) AS "all", coalesce(sum(cost_usd) FILTER (WHERE user_id = $2), 0) AS own FROM ai_usage WHERE day = $1', [today(), this.account.id])
    return row!
  }

  private modelFor(options: { web?: unknown; fast?: boolean }) {
    return options.web || options.fast ? this.provider.webModel : this.provider.model
  }

  /**
   * Takes money out of today's budget before anything is sent: requests that start at the same moment wait for each other here and cannot all pass the same check.
   * Allows all `count` requests or none. Each number it returns pays for one request.
   */
  async reserve(kind: string, options: { web?: unknown; fast?: boolean } = {}, count = 1): Promise<number[]> {
    const model = this.modelFor(options)
    const cost = (PRICES[model] ?? PRICES['claude-fable-5-2']!).output * RESERVED_TOKENS / 1e6
    return this.db.transaction(async tx => {
      await tx.query('SELECT pg_advisory_xact_lock(724002)')
      const spent = await this.spentToday(tx)
      if (spent.all >= this.dailyBudgetUsd || spent.own >= (this.account.dailyBudgetUsd ?? Infinity)) throw new AiError('budget')
      const rows = await tx.query<{ id: number }>(
        'INSERT INTO ai_usage (kind, model, cost_usd, day, user_id) SELECT $1::text, $2::text, $3::float8, $4::text, $5::int FROM generate_series(1, $6::int) RETURNING id',
        [kind, model, cost, today(), this.account.id, count])
      return rows.map(row => row.id)
    })
  }

  async stream(kind: string, params: Omit<Params, 'model' | 'betas' | 'fallbacks'>, options: {
    signal?: AbortSignal
    /** Allows the model to search the internet. */
    web?: 'quick' | 'full'
    /** Simple work with a lot of text: the fast model does it. */
    fast?: boolean
    onText?: (delta: string) => void
    onBlock?: (block: Message['content'][number]) => void
    /** The input of a tool call while it is still being written, a few times per second. */
    onToolInput?: (name: string, input: unknown) => void
    /** From `reserve`, when several requests belong together. */
    reserved?: number
  } = {}): Promise<{ message: Message; cost: number }> {
    const reserved = options.reserved ?? (await this.reserve(kind, options))[0]!
    const model = this.modelFor(options)
    let stream: BetaMessageStream | undefined
    let message: Message
    try {
      options.signal?.throwIfAborted()
      this.client ??= this.provider.connect()
      stream = this.client.beta.messages.stream({
        ...params,
        model,
        ...(options.web ? { tools: this.provider.webTools(options.web === 'quick') } : {}),
        ...(this.provider.name === 'DeepSeek'
          // DeepSeek has no "medium" and would round it up to "high", which is slow in a conversation.
          ? { thinking: { type: 'adaptive' as const }, output_config: { effort: params.output_config?.effort === 'high' ? 'high' as const : 'low' as const } }
          // If a safety classifier declines by mistake, the API retries on a suitable model within the same call.
          : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
      }, { signal: options.signal })
      if (options.onText) stream.on('text', delta => options.onText!(delta))
      if (options.onBlock) stream.on('contentBlock', block => options.onBlock!(block))
      if (options.onToolInput) {
        let last = 0
        stream.on('streamEvent', (event, snapshot) => {
          if (event.type !== 'content_block_delta' || event.delta.type !== 'input_json_delta' || Date.now() - last < 250) return
          const block = snapshot.content[event.index]
          if (block?.type !== 'tool_use') return
          last = Date.now()
          let input: unknown
          // Reading the input parses what has arrived so far; a cut in an unlucky place is simply skipped.
          try { input = block.input } catch { return }
          options.onToolInput!(block.name, input)
        })
      }
      message = await stream.finalMessage()
    } catch (error) {
      const begun = stream?.currentMessage
      // The service has worked for a request that was stopped, so it never costs less than its reserve. Only one that was never sent or was turned away is free.
      const paid = begun || (stream && error instanceof Anthropic.APIUserAbortError)
      await this.db.query(`UPDATE ai_usage SET cost_usd = ${paid ? 'greatest(cost_usd, $3)' : '$3'}, model = $2 WHERE id = $1`, [reserved, model, begun ? costSoFar(model, begun) : 0])
        .catch((failure: Error) => console.error(`The cost of a request was not corrected: ${failure.message}`))
      throw toAiError(error)
    }
    const cost = costUsd(model, message.usage)
    await this.db.query('UPDATE ai_usage SET model = $2, cost_usd = $3 WHERE id = $1', [reserved, message.model, cost])
    if (message.stop_reason === 'refusal') throw new AiError('refused')
    if (message.stop_reason === 'max_tokens' || message.stop_reason === 'model_context_window_exceeded' || message.stop_reason === 'schema_enforcement_failed') {
      throw new AiError('incomplete', message.stop_reason)
    }
    return { message, cost }
  }

  /** One request whose whole answer is JSON matching `schema`. Retries once when the model misses the schema. */
  async json<T extends z.ZodType>(kind: string, schema: T, params: { system: string; prompt: string; effort: 'low' | 'medium' | 'high'; fast?: boolean; reserved?: number }, signal?: AbortSignal): Promise<{ data: z.infer<T>; cost: number }> {
    // Claude is held to the schema by the API. DeepSeek is told the schema, and the answer is checked here either way.
    const enforced = this.provider.name === 'Claude'
    const attempt = async (reserved?: number) => {
      const { message, cost } = await this.stream(kind, {
        max_tokens: 32_000,
        system: enforced ? params.system : `${params.system}\n\nAnswer with one JSON object and nothing else, no code fence. It must match this JSON Schema exactly, with every required field present:\n${JSON.stringify(z.toJSONSchema(schema))}`,
        messages: [{ role: 'user', content: params.prompt }],
        output_config: { effort: params.effort, ...(enforced ? { format: betaZodOutputFormat(schema) } : {}) },
      }, { signal, fast: params.fast, reserved })
      const parsed = schema.safeParse(parseJson(textOf(message)))
      if (!parsed.success) throw new AiError('incomplete', parsed.error.message)
      return { data: parsed.data, cost }
    }
    try {
      return await attempt(params.reserved)
    } catch (error) {
      if (error instanceof AiError && error.code === 'incomplete') return attempt()
      throw error
    }
  }
}

function parseJson(text: string): unknown {
  // A model that is only asked for JSON sometimes puts a code fence or a sentence around it.
  try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { return undefined }
}

export const textOf = (message: Message) => message.content.map(block => (block.type === 'text' ? block.text : '')).join('')
