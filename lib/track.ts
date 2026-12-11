"use client";

// Client-side event queue. Batches events and posts them every few seconds,
// and with sendBeacon when the page is hidden or closed.

type Ev = { stage: string; type: string; target?: string | null; payload?: unknown; client_ts: number };

let sessionId = "";
let pid: string | null = null;
let queue: Ev[] = [];
let timer: ReturnType<typeof setInterval> | null = null;

export function initTracker(sid: string, panelId: string | null) {
  sessionId = sid;
  pid = panelId;
  if (timer) return;
  timer = setInterval(flush, 3000);
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", () => flush(true));
    document.addEventListener("visibilitychange", () => {
      track("meta", document.visibilityState === "hidden" ? "tab_hidden" : "tab_visible");
      if (document.visibilityState === "hidden") flush(true);
    });
  }
}

export function track(stage: string, type: string, target?: string | null, payload?: unknown) {
  queue.push({ stage, type, target: target ?? null, payload, client_ts: Date.now() });
}

export async function flush(beacon = false) {
  if (!queue.length || !sessionId) return;
  const events = queue;
  queue = [];
  const body = JSON.stringify({ session_id: sessionId, pid, events });
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    return;
  }
  try {
    const r = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
    if (!r.ok) throw new Error(String(r.status));
  } catch {
    queue = events.concat(queue); // retry next tick
  }
}
