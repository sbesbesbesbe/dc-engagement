import { NextRequest, NextResponse } from "next/server";
import { llm } from "@/lib/llm";
import { planFactsText, DEVELOPER, BLOCKS } from "@/lib/plan";

// Answers a resident's question about one part of the plan, in the developer's voice.
export async function POST(req: NextRequest) {
  const { question, blockId, selection } = await req.json();
  const q = String(question || "").slice(0, 1000);
  if (!q) return NextResponse.json({ error: "empty" }, { status: 400 });
  const block = BLOCKS.find((b) => b.id === blockId);

  const instructions = `You are the community team at ${DEVELOPER.name}, the developer, answering a resident's written question about a proposed data campus in Pointe Coupee Parish, Louisiana.
This plan is HYPOTHETICAL: it was written for a research study, set in Pointe Coupee so it feels concrete, and the developer is fictional. If asked whether it is real or will happen, say clearly that it is a hypothetical plan written for research and nothing will be built because of it. Never claim it is real.
Answer in two to four plain sentences. Be honest and specific. Use only the facts in the plan below. If the plan does not cover it, say so plainly and say it is a fair question you will take back to the team. Never invent numbers or promises.

The plan:
${planFactsText()}`;

  const context = block ? `They are asking about the section "${block.title}": ${block.claim}` : "";
  const sel = selection ? `They highlighted: "${String(selection).slice(0, 500)}"` : "";
  const answer = await llm(instructions, [{ role: "user", content: [context, sel, `Question: ${q}`].filter(Boolean).join("\n") }]);

  return NextResponse.json({
    answer:
      answer ??
      "Thanks, that's a fair question. We've logged it and will make sure it's answered in the next update to this page.",
    live: answer !== null,
  });
}
