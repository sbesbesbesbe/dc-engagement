import { NextRequest, NextResponse } from "next/server";
import { insertEvents } from "@/lib/db";

export async function POST(req: NextRequest) {
  let body: { session_id?: string; pid?: string | null; events?: { stage: string; type: string; target?: string; payload?: unknown; client_ts?: number }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const sid = String(body.session_id || "").slice(0, 64);
  if (!sid || !Array.isArray(body.events)) return NextResponse.json({ error: "missing" }, { status: 400 });
  const rows = body.events.slice(0, 500).map((e) => ({
    session_id: sid,
    pid: body.pid ? String(body.pid).slice(0, 128) : null,
    stage: String(e.stage).slice(0, 32),
    type: String(e.type).slice(0, 64),
    target: e.target ? String(e.target).slice(0, 256) : null,
    payload: e.payload ?? null,
    client_ts: typeof e.client_ts === "number" ? e.client_ts : null,
  }));
  try {
    await insertEvents(rows);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "db" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, n: rows.length });
}
