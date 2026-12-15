// Server-side settings. STUDY_* names win, so the project's own values override
// anything Vercel or an integration already injects under the plain names.
export function stage3Voice() {
  const v = (process.env.STUDY_STAGE3_MODE || process.env.NEXT_PUBLIC_STAGE3_MODE || "text").trim().toLowerCase();
  return v === "voice";
}
export function elevenAgentId() {
  return (process.env.STUDY_ELEVENLABS_AGENT_ID || process.env.ELEVENLABS_AGENT_ID || "").trim();
}
export function elevenApiKey() {
  return (process.env.STUDY_ELEVENLABS_API_KEY || process.env.ELEVENLABS_API_KEY || "").trim();
}

// The planner agent (Stage 4). Defaults to the agent created for this study.
export function plannerAgentId() {
  return (process.env.STUDY_PLANNER_AGENT_ID || "agent_4801m9wfjp42e9g92et5dfzgr5dn").trim();
}
