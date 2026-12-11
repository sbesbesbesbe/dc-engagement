import { neon } from "@neondatabase/serverless";

// One append-only table of events. Every answer, click, highlight, question
// and chat turn is a row, keyed by session. If no database is configured the
// events are written to the server log instead, so the demo still runs.

export type EventRow = {
  session_id: string;
  pid?: string | null;
  stage: string;
  type: string;
  target?: string | null;
  payload?: unknown;
  client_ts?: number | null;
};

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const sql = url ? neon(url) : null;
let ready: Promise<void> | null = null;

function ensureTable() {
  if (!sql) return Promise.resolve();
  if (!ready) {
    ready = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS events (
        id BIGSERIAL PRIMARY KEY,
        session_id TEXT NOT NULL,
        pid TEXT,
        stage TEXT NOT NULL,
        type TEXT NOT NULL,
        target TEXT,
        payload JSONB,
        client_ts BIGINT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS events_session_idx ON events (session_id)`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export function dbConfigured() {
  return !!sql;
}

export async function insertEvents(rows: EventRow[]) {
  if (!rows.length) return;
  if (!sql) {
    for (const r of rows) console.log("[event]", JSON.stringify(r));
    return;
  }
  await ensureTable();
  for (const r of rows) {
    await sql`INSERT INTO events (session_id, pid, stage, type, target, payload, client_ts)
      VALUES (${r.session_id}, ${r.pid ?? null}, ${r.stage}, ${r.type}, ${r.target ?? null},
              ${JSON.stringify(r.payload ?? null)}::jsonb, ${r.client_ts ?? null})`;
  }
}

export async function allEvents(sessionId?: string) {
  if (!sql) return [];
  await ensureTable();
  if (sessionId) {
    return sql`SELECT * FROM events WHERE session_id = ${sessionId} ORDER BY id`;
  }
  return sql`SELECT * FROM events ORDER BY id`;
}

export async function sessionSummaries() {
  if (!sql) return [];
  await ensureTable();
  return sql`SELECT session_id, max(pid) AS pid, min(created_at) AS started,
      max(created_at) AS last_seen, count(*) AS n_events,
      bool_or(type = 'stage1_complete') AS s1,
      bool_or(type = 'stage2_complete') AS s2,
      bool_or(type = 'stage3_complete') AS s3
    FROM events GROUP BY session_id ORDER BY min(created_at) DESC LIMIT 500`;
}
