import { NextRequest, NextResponse } from "next/server";
import { stage3Voice, elevenAgentId, elevenApiKey, plannerAgentId } from "@/lib/config";

export const dynamic = "force-dynamic";

// Tells the client whether Stage 3 runs as voice or text. For voice, returns a
// signed URL (private agent, key stays on the server) or the agent id (public agent).
export async function GET(req: NextRequest) {
  const agentId = req.nextUrl.searchParams.get("agent") === "planner" ? plannerAgentId() : elevenAgentId();
  if (!stage3Voice() || !agentId) return NextResponse.json({ mode: "text" });
  const key = elevenApiKey();
  if (!key) return NextResponse.json({ mode: "voice", agentId });
  const r = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
    { headers: { "xi-api-key": key }, cache: "no-store" }
  );
  if (!r.ok) {
    console.error("ElevenLabs signed url error", r.status, await r.text());
    return NextResponse.json({ mode: "voice", agentId, warning: "signed_url_failed" });
  }
  const data = await r.json();
  return NextResponse.json({ mode: "voice", signedUrl: data.signed_url });
}
