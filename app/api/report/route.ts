import { NextRequest, NextResponse } from "next/server";
import { llm, lastLlmError } from "@/lib/llm";

export const maxDuration = 300; // the analysis can take a while

export type Report = {
  headline: string;
  conjoint: string;
  plan: string;
  conversation: string;
  quotes: string[];
  core_concern: string;
  underlying_values: string[];
  value_ladder: string;
  open_to: string[];
  immovable_on: string[];
  design?: string;
  triangulation?: string;
  overall: string;
};

// Researcher-facing analysis of one respondent's whole journey.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const input = JSON.stringify(body).slice(0, 60000);

  const instructions = `You are a senior opinion researcher at a polling and strategy firm, writing a short individual-level read of one respondent from a pilot study on a proposed data center in Pointe Coupee Parish, Louisiana. The study had three parts: a survey with an 8-pair partial-profile pictorial conjoint (each pair differed on 4 of 11 attributes) and trade-off questions; an interactive plan page where they could click phrases, say whether they believed them, record whether they felt worried or reassured, and ask questions; a short value-laddering conversation with an AI researcher; and a design session where they reworked the plan with an AI planner within a points budget (improvements cost points, downgrades give points back), moving a support slider as they went.

Write for a client who wants to see what this kind of study can tell them about one person. Be specific and evidence-led: cite what they chose, clicked, said and asked. Distinguish clearly between strong signals and weak ones. With only 8 conjoint pairs, treat conjoint reads as indicative, and say so once. Do not overclaim. Use British English. Do not use em dashes. Write in plain, punchy prose, journalist style.

Return ONLY a JSON object with these keys:
- "headline": one sentence summing up this person.
- "conjoint": 2 to 4 sentences on which site attributes drove their choices, what their preferred design looks like, and what that suggests about them.
- "plan": 2 to 4 sentences on how they engaged with the plan page: what they explored, believed, distrusted, worried about, asked, and what that indicates.
- "conversation": 2 to 4 sentences on what came through in the conversation: what matters most, how strongly, and whether any argument shifted them. If there was no conversation, say so.
- "quotes": up to 3 short verbatim quotes from the respondent's own words in the conversation (empty array if none).
- "core_concern": a short phrase naming the single surface issue that matters most to them (e.g. "water use").
- "underlying_values": up to 3 short phrases for the deeper values or fears beneath their view, inferred from how they laddered in conversation and the pattern of their answers (e.g. "distrust of officials and developers", "keeping Pointe Coupee as it is", "fairness: outsiders profit, locals pay"). Only include what the evidence supports.
- "value_ladder": one line showing the chain from surface concern to underlying value, in the form "surface concern → why it matters → underlying value", using their own words where possible.
- "open_to": up to 3 short phrases for arguments or features they seemed open to.
- "immovable_on": up to 3 short phrases for concerns nothing seemed to shift.
- "design": 2 to 4 sentences on the design session: where they spent their budget, what they gave up, which changes moved the support slider and which did not, and what they said they would still need. If they adjusted the plan alone without the planner, analyse their choices and slider movements on their own. If there was no design session, say so.
- "triangulation": 2 to 4 sentences comparing the three reads: what their conjoint choices implied, what the researcher conversation found underneath, and what they actually traded in the design session. Say plainly where these agree and where they conflict, and what the conflict suggests.
- "overall": a 3 to 5 sentence thematic synthesis pulling the three parts together around the underlying value, saying which arguments touch it and which don't, and ending with what this means for how you would talk to someone like them.`;

  const raw = await llm(instructions, [{ role: "user", content: `Respondent data (JSON):\n${input}` }], 6000);
  if (!raw) return NextResponse.json({ error: lastLlmError || "LLM unavailable" }, { status: 502 });
  const m = raw.match(/\{[\s\S]*\}/);
  try {
    const report = JSON.parse(m ? m[0] : raw) as Report;
    return NextResponse.json({ report });
  } catch {
    return NextResponse.json({ report: { headline: "", overall: raw } });
  }
}
