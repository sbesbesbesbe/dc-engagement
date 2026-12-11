import { NextRequest, NextResponse } from "next/server";
import { allEvents, sessionSummaries, dbConfigured } from "@/lib/db";

// Data export. Protected by ADMIN_KEY: /api/export?key=...&format=json|csv&what=events|sessions
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (!process.env.ADMIN_KEY || p.get("key") !== process.env.ADMIN_KEY) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  if (!dbConfigured()) return NextResponse.json({ error: "no database configured" }, { status: 400 });
  const what = p.get("what") || "events";
  const rows = (what === "sessions" ? await sessionSummaries() : await allEvents(p.get("session") || undefined)) as Record<string, unknown>[];
  if (p.get("format") === "csv") {
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${what}.csv"` },
    });
  }
  return NextResponse.json(rows);
}
