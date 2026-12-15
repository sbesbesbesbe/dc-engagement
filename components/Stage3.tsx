"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation } from "@elevenlabs/client";
import { RESEARCHER, planFactsText } from "@/lib/plan";
import { agentInstructions } from "@/lib/profile";
import { track, flush } from "@/lib/track";

const LIMIT_S = 195; // hard stop; the agent is told to wrap up before this
// Time checks sent to the agent so it closes the conversation itself.
const WRAP_AT = 140; // ask the closing question
const CLOSE_AT = 172; // thank and say goodbye
const WRAP_MSG = "[Time check: about 40 seconds left. Move to your closing question now: ask what the one thing is that decides it for them.]";
const CLOSE_MSG = "[Time check: about 15 seconds left. Thank them in one short sentence, say goodbye, then end the call.]";
const OPENING = "I'm an AI researcher, gathering people's views on the made-up plan you just read. What worries you about it? Talk me through it.";
// "override" (default): the app sends the whole prompt and first message to the agent.
// "variables": the agent's own prompt is used, with {{respondent_brief}} and {{plan_facts}} filled in.
const EL_MODE = process.env.NEXT_PUBLIC_ELEVENLABS_MODE || "override";

type Turn = { role: "agent" | "user"; text: string; t: number };

export default function Stage3({ brief, onDone }: { brief: string; onDone: (turns: { role: "agent" | "user"; text: string; t: number }[]) => void }) {
  const [mode, setMode] = useState<"loading" | "voice" | "text">("loading");
  const [conn, setConn] = useState<{ signedUrl?: string; agentId?: string }>({});
  const [status, setStatus] = useState<"idle" | "connecting" | "live" | "ended">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [left, setLeft] = useState(LIMIT_S);
  const [err, setErr] = useState("");
  const convo = useRef<Awaited<ReturnType<typeof Conversation.startSession>> | null>(null);
  const startedAt = useRef(0);
  const sent = useRef({ wrap: false, close: false });

  useEffect(() => {
    track("s3", "brief", null, { brief });
    fetch("/api/signed-url")
      .then((r) => r.json())
      .then((d) => {
        setMode(d.mode === "voice" ? "voice" : "text");
        setConn({ signedUrl: d.signedUrl, agentId: d.agentId });
        track("s3", "mode", null, { mode: d.mode, elMode: EL_MODE, error: d.error });
      })
      .catch(() => setMode("text"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== "live") return;
    const t = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
      const l = LIMIT_S - elapsed;
      setLeft(Math.max(0, l));
      if (mode === "voice" && convo.current) {
        if (elapsed >= WRAP_AT && !sent.current.wrap) {
          sent.current.wrap = true;
          convo.current.sendContextualUpdate(WRAP_MSG);
          track("s3", "time_check", "wrap", { elapsed });
        }
        if (elapsed >= CLOSE_AT && !sent.current.close) {
          sent.current.close = true;
          convo.current.sendContextualUpdate(CLOSE_MSG);
          track("s3", "time_check", "close", { elapsed });
        }
      }
      if (l <= 0) end("time_limit");
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function addTurn(role: Turn["role"], text: string) {
    const t = Date.now() - startedAt.current;
    setTurns((x) => [...x, { role, text, t }]);
    track("s3", "turn", role, { text, t });
  }

  async function startVoice() {
    setErr("");
    setStatus("connecting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr("We need microphone access for the conversation. You can also switch to typing.");
      setStatus("idle");
      track("s3", "mic_denied");
      return;
    }
    const full = agentInstructions(brief, planFactsText());
    const base = conn.signedUrl ? { signedUrl: conn.signedUrl } : { agentId: conn.agentId! };
    try {
      startedAt.current = Date.now();
      convo.current = await Conversation.startSession({
        ...(base as { signedUrl: string }),
        dynamicVariables: { respondent_brief: brief, plan_facts: planFactsText(), spokesperson: RESEARCHER.name },
        ...(EL_MODE === "override"
          ? { overrides: { agent: { prompt: { prompt: full }, firstMessage: `Hi, I'm ${RESEARCHER.name}. ${OPENING}` } } }
          : {}),
        onConnect: ({ conversationId }) => {
          setStatus("live");
          track("s3", "voice_connected", conversationId, { conversationId });
        },
        onDisconnect: (d) => {
          setStatus("ended");
          track("s3", "voice_disconnected", null, { details: d });
        },
        onError: (message) => {
          setErr(String(message));
          track("s3", "voice_error", null, { message });
        },
        onMessage: ({ message, role }) => addTurn(role === "agent" ? "agent" : "user", message),
        onModeChange: ({ mode }) => setSpeaking(mode === "speaking"),
      });
    } catch (e) {
      setErr("Couldn't connect to the voice conversation. You can switch to typing instead.");
      setStatus("idle");
      track("s3", "voice_start_failed", null, { error: String(e) });
    }
  }

  async function end(reason: string) {
    track("s3", "conversation_end", null, { reason, conversationId: convo.current?.getId?.(), seconds: Math.round((Date.now() - startedAt.current) / 1000) });
    try {
      await convo.current?.endSession();
    } catch {}
    setStatus("ended");
  }

  // ----- text fallback -----
  const [input, setInput] = useState("");
  const [waiting, setWaiting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, waiting]);
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);

  async function startText() {
    setStatus("live");
    startedAt.current = Date.now();
    const opening = `Hi, I'm ${RESEARCHER.name}. ${OPENING}`;
    history.current = [{ role: "assistant", content: opening }];
    addTurn("agent", opening);
  }

  async function sendText() {
    const text = input.trim();
    if (!text || waiting) return;
    setInput("");
    addTurn("user", text);
    history.current.push({ role: "user", content: text });
    setWaiting(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, messages: history.current, elapsed: Math.floor((Date.now() - startedAt.current) / 1000) }),
      });
      const { reply, ended } = await r.json();
      history.current.push({ role: "assistant", content: reply });
      addTurn("agent", reply);
      if (ended) setTimeout(() => end("agent_ended"), 1200);
    } finally {
      setWaiting(false);
    }
  }

  function finish() {
    track("s3", "stage3_complete", null, { turns, mode });
    flush();
    onDone(turns);
  }

  const shown = Math.max(0, left - (LIMIT_S - 180));
  const mm = `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, "0")}`;

  return (
    <div className="card">
      <p className="eyebrow">Conversation 1 of 2</p>
      <h2>A short conversation with {RESEARCHER.name}</h2>
      <p className="muted">
        {RESEARCHER.name} is an AI researcher. She doesn&apos;t work for any developer, and the plan you read is hypothetical. She wants to hear what you think of it, in your own words.{" "}
        {mode === "text" ? "Type your replies in the chat." : "You'll talk out loud."} It lasts up to three minutes. Say whatever you really think.
      </p>

      {mode === "loading" && <p>Getting ready…</p>}

      {status === "idle" && mode === "voice" && (
        <div className="start">
          <button className="primary big" onClick={startVoice}>
            Start talking
          </button>
          <button className="link" onClick={() => { setMode("text"); track("s3", "switch_to_text"); }}>
            I&apos;d rather type
          </button>
        </div>
      )}
      {status === "idle" && mode === "text" && (
        <div className="start">
          <button className="primary big" onClick={startText}>
            Start the conversation
          </button>
        </div>
      )}
      {status === "connecting" && <p>Connecting…</p>}

      {(status === "live" || status === "ended") && (
        <>
          {status === "live" && (
            <div className="live">
              {mode === "voice" && <span className={`orb ${speaking ? "speaking" : ""}`} aria-hidden />}
              <span>{mode === "voice" ? (speaking ? `${RESEARCHER.name} is speaking` : "Listening…") : "Chatting"}</span>
              <span className="timer">{mm}</span>
              <button className="link" onClick={() => end("user")}>
                End conversation
              </button>
            </div>
          )}
          <div className={mode === "text" ? "chat" : "transcript"} ref={scrollRef}>
            {turns.map((t, i) =>
              mode === "text" ? (
                <div key={i} className={`bubble ${t.role}`}>
                  {t.role === "agent" && <span className="who">{RESEARCHER.name}</span>}
                  {t.text}
                </div>
              ) : (
                <p key={i} className={t.role}>
                  <b>{t.role === "agent" ? RESEARCHER.name : "You"}:</b> {t.text}
                </p>
              )
            )}
            {waiting && <div className="bubble agent typing"><span /><span /><span /></div>}
          </div>
          {mode === "text" && status === "live" && (
            <div className="ask-row chat-bar">
              <input
                className="chat-in"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendText()}
                placeholder="Type your reply"
                autoFocus
              />
              <button className="primary small" onClick={sendText} disabled={waiting || !input.trim()}>
                Send
              </button>
            </div>
          )}
        </>
      )}

      {err && <p className="error">{err}</p>}

      {status === "ended" && (
        <div className="nav">
          <button className="primary" onClick={finish}>
            Finish
          </button>
        </div>
      )}
    </div>
  );
}
