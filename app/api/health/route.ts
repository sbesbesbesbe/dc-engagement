import { NextRequest, NextResponse } from "next/server";
import { llm, lastLlmError, llmProvider } from "@/lib/llm";
import { dbConfigured } from "@/lib/db";

// Setup check: /api/health?key=ADMIN_KEY
export async function GET(req: NextRequest) {
  if (!process.env.ADMIN_KEY || req.nextUrl.searchParams.get("key") !== process.env.ADMIN_KEY) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const reply = await llm("Reply with the single word: ok", [{ role: "user", content: "ping" }]);
  return NextResponse.json({
    database: dbConfigured() ? "connected" : "not configured",
    llm_provider: llmProvider()?.provider ?? "none",
    claude_key_source: process.env.STUDY_CLAUDE_KEY ? "STUDY_CLAUDE_KEY" : process.env.ANTHROPIC_API_KEY ? "ANTHROPIC_API_KEY" : "none",
    llm_model:
      llmProvider()?.provider === "openai"
        ? process.env.OPENAI_MODEL || "gpt-5-mini (default)"
        : process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5 (default)",
    llm_test: reply ? `ok: ${reply.slice(0, 40)}` : `failed: ${lastLlmError}`,
    stage3_mode: process.env.NEXT_PUBLIC_STAGE3_MODE || "text (default)",
    elevenlabs_agent_id_present: !!process.env.ELEVENLABS_AGENT_ID,
    elevenlabs_key_present: !!process.env.ELEVENLABS_API_KEY,
  });
}
