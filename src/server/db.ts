import { mkdirSync } from 'node:fs'
import path from 'node:path'
import type { PGlite, Transaction } from '@electric-sql/pglite'
import pg from 'pg'

type Value = string | number | boolean | null | string[] | number[]
export interface Sql {
  query<Row>(text: string, values?: Value[]): Promise<Row[]>
  /** Runs several statements at once, without parameters. */
  exec(text: string): Promise<void>
}
export interface Db extends Sql {
  /** 'neon' style server, or the PostgreSQL that is built into this app. */
  readonly kind: 'remote' | 'local'
  transaction<Result>(work: (tx: Sql) => Promise<Result>): Promise<Result>
  close(): Promise<void>
  /** Everything in one file, to begin another local database with. */
  copy?(): Promise<Blob>
}

// Each entry runs once, in order. Append new entries; never edit a released one.
const MIGRATIONS = [
  `
  CREATE TABLE companies (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    name_key text NOT NULL UNIQUE
  );
  CREATE TABLE questions (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id integer NOT NULL REFERENCES companies(id),
    category text NOT NULL CHECK (category IN ('system_design','coding','low_level_design','technical','behavioral')),
    title text NOT NULL,
    title_key text NOT NULL,
    prompt_ru text, prompt_en text, prompt_ko text,
    topics text[] NOT NULL DEFAULT '{}',
    search_text text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, category, title_key)
  );
  -- One row per account of a question being asked. Frequency and recency come from here.
  CREATE TABLE reports (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question_id integer NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    url text NOT NULL,
    site_title text NOT NULL,
    -- Text, because many sources give only a month: 2026-05 or 2026-05-17.
    reported_at text CHECK (reported_at ~ '^\\d{4}-\\d{2}(-\\d{2})?$'),
    evidence text NOT NULL CHECK (evidence IN ('report','compiled')),
    role text NOT NULL DEFAULT '',
    level text NOT NULL DEFAULT '',
    round text NOT NULL DEFAULT ''
  );
  CREATE UNIQUE INDEX reports_unique ON reports (question_id, url, coalesce(reported_at, ''), role, level);
  CREATE TABLE progress (
    question_id integer PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
    status text NOT NULL CHECK (status IN ('learning','ready')),
    streak integer NOT NULL DEFAULT 0,
    due_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
  );
  CREATE TABLE guides (
    question_id integer NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    lang text NOT NULL,
    body jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (question_id, lang)
  );
  CREATE TABLE briefs (
    company_id integer NOT NULL REFERENCES companies(id),
    role text NOT NULL,
    lang text NOT NULL,
    body jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (company_id, role, lang)
  );
  CREATE TABLE searches (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company text NOT NULL, role text NOT NULL, level text NOT NULL,
    months integer NOT NULL,
    status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed')),
    error text,
    found integer NOT NULL DEFAULT 0,
    added integer NOT NULL DEFAULT 0,
    rejected integer NOT NULL DEFAULT 0,
    cost_usd double precision NOT NULL DEFAULT 0,
    started_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE ai_usage (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind text NOT NULL,
    model text NOT NULL,
    cost_usd double precision NOT NULL,
    day text NOT NULL
  );
  CREATE INDEX ai_usage_day ON ai_usage (day);
  CREATE TABLE mocks (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question_id integer NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    lang text NOT NULL,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    scorecard jsonb
  );
  CREATE TABLE mock_messages (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mock_id integer NOT NULL REFERENCES mocks(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user','assistant')),
    content text NOT NULL
  );
  CREATE INDEX mock_messages_mock ON mock_messages (mock_id);
  CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
  `,
  // Accounts. Everything stored so far belongs to the first one, the owner, who cannot sign in until a password is set.
  `
  CREATE TABLE users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    is_admin boolean NOT NULL DEFAULT false,
    active boolean NOT NULL DEFAULT true,
    -- NULL: only the budget of the whole site applies.
    daily_budget_usd double precision,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  INSERT INTO users (login, password_hash, is_admin) VALUES ('owner', '', true);
  CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE TABLE login_attempts (login text NOT NULL, address text NOT NULL, at timestamptz NOT NULL DEFAULT now());
  CREATE INDEX login_attempts_at ON login_attempts (at);
  ALTER TABLE progress ADD COLUMN user_id integer NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE progress ALTER COLUMN user_id DROP DEFAULT, DROP CONSTRAINT progress_pkey, ADD PRIMARY KEY (user_id, question_id);
  ALTER TABLE mocks ADD COLUMN user_id integer NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE mocks ALTER COLUMN user_id DROP DEFAULT;
  ALTER TABLE searches ADD COLUMN user_id integer NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE searches ALTER COLUMN user_id DROP DEFAULT;
  ALTER TABLE ai_usage ADD COLUMN user_id integer NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE ai_usage ALTER COLUMN user_id DROP DEFAULT;
  UPDATE settings SET key = 'target:1' WHERE key = 'target';
  `,
  // The assistant: one running conversation per account.
  `
  CREATE TABLE chat_messages (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user','assistant')),
    content text NOT NULL,
    drawings jsonb NOT NULL DEFAULT '[]',
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX chat_messages_user ON chat_messages (user_id, id);
  `,
  // Vacancies are shared; the CV, the answers and the applications belong to one account.
  `
  CREATE TABLE vacancies (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source text NOT NULL, board text NOT NULL, external_id text NOT NULL,
    company text NOT NULL, title text NOT NULL, location text NOT NULL,
    url text NOT NULL, form_url text NOT NULL,
    role text NOT NULL,
    years integer,
    skills text[] NOT NULL, countries text[] NOT NULL, limits text[] NOT NULL,
    remote boolean NOT NULL,
    body text NOT NULL,
    posted_at timestamptz,
    closed boolean NOT NULL DEFAULT false,
    UNIQUE (source, board, external_id)
  );
  CREATE INDEX vacancies_open ON vacancies (role) WHERE NOT closed;
  CREATE TABLE applicants (
    user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    contacts jsonb NOT NULL, profile jsonb NOT NULL, facts jsonb NOT NULL, wishes jsonb NOT NULL,
    -- Answers the person has typed into a form once: question -> answer.
    learned jsonb NOT NULL DEFAULT '{}',
    cv_name text NOT NULL, cv_file text NOT NULL, cv_text text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  -- A copy of the vacancy, because the company takes its page down later.
  CREATE TABLE applications (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vacancy_id integer REFERENCES vacancies(id) ON DELETE SET NULL,
    company text NOT NULL, title text NOT NULL, location text NOT NULL, url text NOT NULL,
    status text NOT NULL CHECK (status IN ('applied','reply','interview','offer','rejected','skipped')),
    fit integer,
    cv_name text NOT NULL DEFAULT '',
    answers jsonb NOT NULL DEFAULT '[]',
    note text NOT NULL DEFAULT '',
    applied_at timestamptz NOT NULL DEFAULT now(),
    status_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, vacancy_id)
  );
  `,
  // Which version of the rules has read the vacancy.
  'ALTER TABLE vacancies ADD COLUMN rules integer NOT NULL DEFAULT 1',
  // Sent by the extension without a look of the person.
  'ALTER TABLE applications ADD COLUMN auto boolean NOT NULL DEFAULT false',
  // What a person writes while practising, see shared/notes.ts. `reviewed_at` is empty while it is only a draft.
  `
  CREATE TABLE notes (
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('code','design','story')),
    key text NOT NULL,
    body jsonb NOT NULL,
    streak integer NOT NULL DEFAULT 0,
    due_at timestamptz,
    reviewed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, kind, key)
  );
  `,
  "ALTER TABLE notes DROP CONSTRAINT notes_kind_check, ADD CONSTRAINT notes_kind_check CHECK (kind IN ('code','design','story','answer'))",
  // What the CV itself said. A newer CV replaces exactly this and leaves alone what the person has corrected.
  `
  ALTER TABLE applicants ADD COLUMN facts_read jsonb NOT NULL DEFAULT '{}';
  UPDATE applicants SET facts_read = jsonb_build_object('company', facts->'company', 'title', facts->'title', 'since', facts->'since', 'school', facts->'school', 'degree', facts->'degree', 'discipline', facts->'discipline');
  `,
  // The day of the interview as the person wrote it: a day has no time zone.
  "ALTER TABLE applications ADD COLUMN interview_on text NOT NULL DEFAULT ''",
  "ALTER TABLE notes DROP CONSTRAINT notes_kind_check, ADD CONSTRAINT notes_kind_check CHECK (kind IN ('code','design','story','answer','round'))",
  'ALTER TABLE vacancies ADD COLUMN visa_help boolean NOT NULL DEFAULT false',
]

// Both drivers hand timestamps over as "2026-12-22 06:15:29.265+00"; the app uses ISO strings everywhere.
const TIMESTAMPTZ = 1184
const toIso = (value: string) => new Date(value.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')).toISOString()

async function connectRemote(url: string): Promise<Db> {
  pg.types.setTypeParser(TIMESTAMPTZ, toIso)
  const pool = new pg.Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 15_000 })
  // Neon closes idle connections when it goes to sleep; the pool opens a new one on the next query.
  pool.on('error', error => console.error(`Database connection closed: ${error.message}`))
  if (process.env.VERCEL) (await import('@vercel/functions')).attachDatabasePool(pool)
  const wrap = (runner: pg.Pool | pg.PoolClient): Sql => ({
    query: async <Row>(text: string, values: Value[] = []) => (await runner.query(text, values)).rows as Row[],
    exec: async text => void await runner.query(text),
  })
  return {
    kind: 'remote',
    ...wrap(pool),
    async transaction(work) {
      const client = await pool.connect()
      let broken: Error | undefined
      try {
        await client.query('BEGIN')
        const result = await work(wrap(client))
        await client.query('COMMIT')
        return result
      } catch (error) {
        await client.query('ROLLBACK').catch((failure: Error) => { broken = failure })
        throw error
      } finally {
        client.release(broken)
      }
    },
    close: () => pool.end(),
  }
}

async function openLocal(folder: string | null, copy?: Blob): Promise<Db> {
  // Loaded on demand: hosts with a real database do not ship it.
  const { PGlite } = await import('@electric-sql/pglite')
  if (folder) mkdirSync(path.dirname(folder), { recursive: true })
  const lite = await PGlite.create({ ...(folder ? { dataDir: folder } : {}), ...(copy ? { loadDataDir: copy } : {}), parsers: { [TIMESTAMPTZ]: toIso } })
  const wrap = (runner: PGlite | Transaction): Sql => ({
    query: async <Row>(text: string, values: Value[] = []) => (await runner.query<Row>(text, values)).rows,
    exec: async text => void await runner.exec(text),
  })
  return { kind: 'local', ...wrap(lite), transaction: work => lite.transaction(tx => work(wrap(tx))), close: () => lite.close(), copy: async () => await lite.dumpDataDir('none') }
}

/**
 * `url`: a PostgreSQL address such as Neon. Without it, a local folder is used; null keeps everything in memory.
 * `copy`: begins with a copy of another local database, much faster than an empty one for every test.
 */
export async function openDb(options: { url?: string; folder: string | null; copy?: Blob | undefined }): Promise<Db> {
  const db = options.url ? await connectRemote(options.url) : await openLocal(options.folder, options.copy)
  await db.transaction(async tx => {
    // Two servers starting together must not create the tables twice.
    await tx.query('SELECT pg_advisory_xact_lock(724001)')
    await tx.exec('CREATE TABLE IF NOT EXISTS schema_version (version integer PRIMARY KEY)')
    const [row] = await tx.query<{ version: number }>('SELECT coalesce(max(version), 0) AS version FROM schema_version')
    for (let next = row!.version; next < MIGRATIONS.length; next++) {
      await tx.exec(MIGRATIONS[next]!)
      await tx.query('INSERT INTO schema_version VALUES ($1)', [next + 1])
    }
  })
  return db
}
