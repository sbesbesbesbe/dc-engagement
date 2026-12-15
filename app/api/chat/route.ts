import { NextRequest, NextResponse } from "next/server";
import { llm } from "@/lib/llm";
import { agentInstructions } from "@/lib/profile";
import { planFactsText } from "@/lib/plan";

// Text fallback for Stage 3 when no ElevenLabs agent is configured.
// The system prompt is built on the server; the client only sends the respondent brief.
export async function POST(req: NextRequest) {
  const { brief, messages, elapsed } = await req.json();
  const secs = Number(elapsed) || 0;
  const timeNote =
    secs >= 165
      ? "\n\n[Time check: the conversation is nearly over. Thank them in one short sentence and say goodbye now.]"
      : secs >= 130
        ? "\n\n[Time check: about 40 seconds left. Move to your closing question now: ask what the one thing is that decides it for them.]"
        : "";
  const msgs = (Array.isArray(messages) ? messages : []).slice(-30).map((m: { role: string; content: string }) => ({
    role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: String(m.content).slice(0, 2000),
  }));
  if (!msgs.length) msgs.push({ role: "user", content: "(The resident has just joined. Open the conversation.)" });
  const instructions =
    agentInstructions(String(brief || "").slice(0, 6000), planFactsText()) +
    "\n\nThis conversation is by text, not voice. Keep replies short. You cannot call end_call here: instead, after your goodbye, put [END] on its own final line." + timeNote;
  const raw = await llm(instructions, msgs);
  const ended = !!raw && /\[END\]\s*$/.test(raw.trim());
  const reply = raw ? raw.replace(/\[END\]\s*$/, "").trim() : null;
  return NextResponse.json({
    reply: reply || "Thanks for sharing that. Can you tell me a bit more about what worries you most?",
    live: raw !== null,
    ended,
  });
}
