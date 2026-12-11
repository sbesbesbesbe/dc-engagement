import { NextResponse } from "next/server";

// Returns a short-lived signed URL for the ElevenLabs agent, so the API key
// never reaches the browser. If no agent is configured, tells the client to
// use the text fallback.
export async function GET() {
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  const key = process.env.ELEVENLABS_API_KEY;
  if (!agentId) return NextResponse.json({ mode: "text" });

  if (!key) {
    // Public agent: the browser can connect with the agent id directly.
    return NextResponse.json({ mode: "voice", agentId });
  }
  const r = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
    { headers: { "xi-api-key": key }, cache: "no-store" }
  );
  if (!r.ok) {
    console.error("ElevenLabs signed url error", r.status, await r.text());
    return NextResponse.json({ mode: "text", error: "signed_url_failed" });
  }
  const data = await r.json();
  return NextResponse.json({ mode: "voice", signedUrl: data.signed_url });
}
