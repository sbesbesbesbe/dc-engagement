// LLM call used by "Ask about this" and the Stage 3 text chat.
// Uses Claude (ANTHROPIC_API_KEY) if set, otherwise OpenAI (OPENAI_API_KEY).
// A Claude key pasted into OPENAI_API_KEY by mistake is detected and used as Claude.
// Returns null on failure so callers can fall back to a holding reply.

type Msg = { role: "user" | "assistant"; content: string };

export let lastLlmError = "";

export function llmProvider() {
  // STUDY_CLAUDE_KEY wins, so a project's own key overrides any ANTHROPIC_API_KEY
  // that Vercel or an integration injects at team or system level.
  const anth = process.env.STUDY_CLAUDE_KEY?.trim() || process.env.ANTHROPIC_API_KEY?.trim();
  const oai = process.env.OPENAI_API_KEY?.trim();
  if (anth) return { provider: "anthropic" as const, key: anth };
  if (oai?.startsWith("sk-ant-")) return { provider: "anthropic" as const, key: oai };
  if (oai) return { provider: "openai" as const, key: oai };
  return null;
}

export async function llm(instructions: string, input: Msg[], maxTokens = 600) {
  const p = llmProvider();
  if (!p) {
    lastLlmError = "No ANTHROPIC_API_KEY or OPENAI_API_KEY set in this deployment";
    console.error(lastLlmError);
    return null;
  }
  try {
    const out = p.provider === "anthropic" ? await claude(p.key, instructions, input, maxTokens) : await openai(p.key, instructions, input);
    lastLlmError = "";
    return out;
  } catch (e) {
    lastLlmError = String(e instanceof Error ? e.message : e).slice(0, 600);
    console.error("LLM error", lastLlmError);
    return null;
  }
}

async function claude(key: string, system: string, input: Msg[], maxTokens = 600) {
  const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5-5";
  // Claude needs the conversation to start with a user turn and alternate.
  const msgs: Msg[] = [];
  for (const m of input) {
    if (!msgs.length && m.role === "assistant") msgs.push({ role: "user", content: "(The resident has joined the chat.)" });
    const last = msgs[msgs.length - 1];
    if (last && last.role === m.role) last.content += "\n" + m.content;
    else msgs.push({ ...m });
  }
  // Newer models may think before answering, which uses up the token allowance.
  // If a reply comes back with no text because it ran out, try once more with more room.
  let budget = maxTokens;
  let lastInfo = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: budget, system, messages: msgs }),
    });
    if (!r.ok) throw new Error(`Claude ${r.status} (model ${model}): ${(await r.text()).slice(0, 500)}`);
    const data = await r.json();
    const blocks: { type: string; text?: string }[] = data.content || [];
    const text = blocks
      .filter((c) => c.type === "text")
      .map((c) => c.text || "")
      .join("");
    if (text.trim()) return text;
    lastInfo = `stop_reason=${data.stop_reason}; blocks=${blocks.map((b) => b.type).join(",") || "none"}; max_tokens=${budget}`;
    console.error("Claude returned no text:", lastInfo);
    budget = Math.min(budget * 4, 16000);
  }
  throw new Error(`Claude returned no text (${lastInfo})`);
}

async function openai(key: string, instructions: string, input: Msg[]) {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-5-mini";
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, instructions, input }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status} (model ${model}): ${(await r.text()).slice(0, 500)}`);
  const data = await r.json();
  if (typeof data.output_text === "string" && data.output_text) return data.output_text as string;
  const text = (data.output || [])
    .flatMap((o: { content?: { type: string; text?: string }[] }) => o.content || [])
    .filter((c: { type: string }) => c.type === "output_text")
    .map((c: { text?: string }) => c.text || "")
    .join("");
  if (!text) throw new Error("OpenAI returned no text");
  return text;
}
