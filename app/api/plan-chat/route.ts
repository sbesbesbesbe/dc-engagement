import { NextRequest, NextResponse } from "next/server";
import { llm } from "@/lib/llm";
import { plannerInstructions } from "@/lib/planner";
import { Design, PLAN_DESIGN, checkChange } from "@/lib/design";

// Text version of the planner. The model replies in plain text and may add
// change requests on their own lines as: ACTION lever=<id> option=<id>
// The server validates them against the budget and returns the results.
export async function POST(req: NextRequest) {
  const { brief, researcherNotes, design: rawDesign, messages, elapsed } = await req.json();
  const design: Design = { ...PLAN_DESIGN, ...(rawDesign || {}) };
  const secs = Number(elapsed) || 0;
  const timeNote =
    secs >= 165
      ? "\n\n[Time check: nearly over. Thank them in one short sentence and say goodbye now.]"
      : secs >= 130
        ? "\n\n[Time check: about 40 seconds left. Ask whether they could live with this version and what would still need to change.]"
        : "";

  const instructions =
    plannerInstructions({ brief: String(brief || "").slice(0, 6000), researcherNotes: String(researcherNotes || "").slice(0, 4000), design, textMode: true }) +
    `\n\nTEXT FORMAT
You cannot call tools in this text version. To change the design, end your reply with one line per change in exactly this form:
ACTION lever=<lever id> option=<option id>
Write your reply as if the change has been made. Only use ids from the options list. Keep replies to one or two short sentences.
You cannot call end_call here: after your goodbye, put [END] on its own final line.` +
    timeNote;

  const msgs = (Array.isArray(messages) ? messages : []).slice(-30).map((m: { role: string; content: string }) => ({
    role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: String(m.content).slice(0, 2000),
  }));
  if (!msgs.length) msgs.push({ role: "user", content: "(The resident has just joined.)" });

  const raw = await llm(instructions, msgs, 500);
  if (!raw) return NextResponse.json({ reply: "Sorry, I lost my train of thought. What would you change first?", actions: [] });

  const ended = /\[END\]\s*$/.test(raw.trim());
  const actions: { lever: string; option: string; ok: boolean; error?: string }[] = [];
  let working = { ...design };
  const lines = raw.split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const m = line.match(/^\s*ACTION\s+lever=(\w+)\s+option=(\w+)/i);
    if (!m) {
      kept.push(line);
      continue;
    }
    const [, leverId, optionId] = m;
    const err = checkChange(working, leverId, optionId);
    if (err) actions.push({ lever: leverId, option: optionId, ok: false, error: err });
    else {
      working = { ...working, [leverId]: optionId };
      actions.push({ lever: leverId, option: optionId, ok: true });
    }
  }
  const reply = kept.join("\n").replace(/\[END\]\s*$/, "").trim() || (actions.length ? "Done." : "Okay.");
  return NextResponse.json({ reply, actions, ended });
}
