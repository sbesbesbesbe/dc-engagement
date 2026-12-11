// Minimal OpenAI Responses API call. Returns null if no key is set so callers
// can fall back to a canned reply.

export async function llm(instructions: string, input: { role: "user" | "assistant"; content: string }[]) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const model = process.env.OPENAI_MODEL || "gpt-5-mini";
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, instructions, input }),
  });
  if (!r.ok) {
    console.error("LLM error", r.status, await r.text());
    return null;
  }
  const data = await r.json();
  if (typeof data.output_text === "string") return data.output_text as string;
  const text = (data.output || [])
    .flatMap((o: { content?: { type: string; text?: string }[] }) => o.content || [])
    .filter((c: { type: string }) => c.type === "output_text")
    .map((c: { text?: string }) => c.text || "")
    .join("");
  return text || null;
}
