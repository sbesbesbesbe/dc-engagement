"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation } from "@elevenlabs/client";
import DCPicture from "./DCPicture";
import { BUDGET, Design, LEVERS, PLAN_DESIGN, checkChange, designToProfile, option, remaining } from "@/lib/design";
import { PLANNER, PLANNER_OPENING, plannerInstructions } from "@/lib/planner";
import { track, flush } from "@/lib/track";

const LIMIT_S = 195;
const WRAP_AT = 140;
const CLOSE_AT = 172;
const WRAP_MSG = "[Time check: about 40 seconds left. Ask whether they could live with this version and what would still need to change.]";
const CLOSE_MSG = "[Time check: about 15 seconds left. Thank them in one short sentence, say goodbye, then end the call.]";

const SUPPORT = ["Strongly oppose", "Oppose", "Lean oppose", "Unsure", "Lean support", "Support", "Strongly support"];

export type Turn = { role: "agent" | "user"; text: string; t: number };
export type DesignChange = { t: number; by: "resident" | "planner"; lever: string; from: string; to: string; left: number; support: number | null };
export type SupportPoint = { t: number; value: number; design: Design };
export type DesignResult = { turns: Turn[]; changes: DesignChange[]; support: SupportPoint[]; final: Design; how?: "conversation" | "self_serve" };

export default function Stage4({ brief, researcherNotes, onDone }: { brief: string; researcherNotes: string; onDone: (r: DesignResult) => void }) {
  const [design, setDesign] = useState<Design>(PLAN_DESIGN);
  const designRef = useRef<Design>(PLAN_DESIGN);
  const [support, setSupport] = useState<number | null>(null);
  const supportRef = useRef<number | null>(null);
  const [supportLog, setSupportLog] = useState<SupportPoint[]>([]);
  const [changes, setChanges] = useState<DesignChange[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [isPhone, setIsPhone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const set = () => setIsPhone(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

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
  const pendingNotes = useRef<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    track("s4", "shown", null, { design: PLAN_DESIGN });
    fetch("/api/signed-url?agent=planner")
      .then((r) => r.json())
      .then((d) => {
        setMode(d.mode === "voice" ? "voice" : "text");
        setConn({ signedUrl: d.signedUrl, agentId: d.agentId });
        track("s4", "mode", null, { mode: d.mode });
      })
      .catch(() => setMode("text"));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const elapsed = () => (startedAt.current ? Math.floor((Date.now() - startedAt.current) / 1000) : 0);

  useEffect(() => {
    if (status !== "live") return;
    const t = setInterval(() => {
      const e = elapsed();
      setLeft(Math.max(0, LIMIT_S - e));
      if (mode === "voice" && convo.current) {
        if (e >= WRAP_AT && !sent.current.wrap) {
          sent.current.wrap = true;
          convo.current.sendContextualUpdate(WRAP_MSG);
        }
        if (e >= CLOSE_AT && !sent.current.close) {
          sent.current.close = true;
          convo.current.sendContextualUpdate(CLOSE_MSG);
        }
      }
      if (e >= LIMIT_S) end("time_limit");
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // ---- design changes (from the resident or the planner) ----
  function applyChange(leverId: string, optionId: string, by: "resident" | "planner"): string | null {
    const cur = designRef.current;
    if (cur[leverId] === optionId) return null;
    const e = checkChange(cur, leverId, optionId);
    if (e) return e;
    const next = { ...cur, [leverId]: optionId };
    designRef.current = next;
    setDesign(next);
    const ch: DesignChange = { t: elapsed(), by, lever: leverId, from: cur[leverId], to: optionId, left: remaining(next), support: supportRef.current };
    setChanges((c) => [...c, ch]);
    setFlash(leverId);
    setTimeout(() => setFlash(null), 1600);
    if (by === "planner") {
      const o = option(leverId, optionId);
      setToast(`${PLANNER.name} changed ${LEVERS.find((l) => l.id === leverId)?.label} to ${o?.label} · ${remaining(next)} points left`);
      setTimeout(() => setToast(null), 3500);
    }
    if (by === "planner" && window.innerWidth > 900) {
      // Bring the changed setting into view inside the plan panel (desktop only, so a phone doesn't jump away from the chat).
      setTimeout(() => document.querySelector(`[data-lever="${leverId}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
    }
    track("s4", "design_change", leverId, ch);
    return null;
  }

  function residentPick(leverId: string, optionId: string) {
    const e = applyChange(leverId, optionId, "resident");
    if (e) {
      setNote(e.startsWith("Not enough budget") ? "Not enough points for that. Give something back first." : e);
      setTimeout(() => setNote(""), 3000);
      track("s4", "design_change_refused", leverId, { option: optionId, error: e });
      return;
    }
    const o = option(leverId, optionId)!;
    const msg = `[The resident changed ${LEVERS.find((l) => l.id === leverId)!.label} to "${o.label}" on screen. Budget left: ${remaining(designRef.current)} of ${BUDGET}.]`;
    if (mode === "voice" && convo.current) convo.current.sendContextualUpdate(msg);
    else pendingNotes.current.push(msg);
  }

  function moveSupport(v: number) {
    setSupport(v);
    supportRef.current = v;
    const p = { t: elapsed(), value: v, design: { ...designRef.current } };
    setSupportLog((x) => [...x, p]);
    track("s4", "support", null, p);
    const msg = `[The resident moved the support slider to "${SUPPORT[v]}".]`;
    if (mode === "voice" && convo.current) convo.current.sendContextualUpdate(msg);
    else pendingNotes.current.push(msg);
  }

  function addTurn(role: Turn["role"], text: string) {
    const t = elapsed();
    setTurns((x) => [...x, { role, text, t }]);
    track("s4", "turn", role, { text, t });
  }

  function instructions(textMode = false) {
    return plannerInstructions({ brief, researcherNotes, design: designRef.current, textMode });
  }

  // ---- voice ----
  async function startVoice() {
    setErr("");
    setStatus("connecting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr("We need microphone access for the conversation. You can also switch to typing.");
      setStatus("idle");
      return;
    }
    const base = conn.signedUrl ? { signedUrl: conn.signedUrl } : { agentId: conn.agentId! };
    try {
      startedAt.current = Date.now();
      convo.current = await Conversation.startSession({
        ...(base as { signedUrl: string }),
        overrides: { agent: { prompt: { prompt: instructions() }, firstMessage: PLANNER_OPENING } },
        clientTools: {
          update_design: async (params: Record<string, unknown>) => {
            const lv = String(params.lever ?? "");
            const op = String(params.option ?? "");
            const e = applyChange(lv, op, "planner");
            track("s4", "tool_call", lv, { option: op, reason: params.reason, error: e });
            if (e) return `Not done. ${e}`;
            const o = option(lv, op);
            return `Done. ${lv} is now "${o?.label}". Budget left: ${remaining(designRef.current)} of ${BUDGET}.`;
          },
        },
        onConnect: ({ conversationId }) => {
          setStatus("live");
          track("s4", "voice_connected", conversationId, { conversationId });
        },
        onDisconnect: (d) => {
          setStatus("ended");
          track("s4", "voice_disconnected", null, { details: d });
        },
        onError: (message) => {
          setErr(String(message));
          track("s4", "voice_error", null, { message });
        },
        onMessage: ({ message, role }) => addTurn(role === "agent" ? "agent" : "user", message),
        onModeChange: ({ mode }) => setSpeaking(mode === "speaking"),
      });
    } catch (e) {
      setErr("Couldn't connect to the voice conversation. You can switch to typing instead.");
      setStatus("idle");
      track("s4", "voice_start_failed", null, { error: String(e) });
    }
  }

  async function end(reason: string) {
    track("s4", "conversation_end", null, { reason, seconds: elapsed() });
    try {
      await convo.current?.endSession();
    } catch {}
    setStatus("ended");
  }

  // ---- text ----
  const [input, setInput] = useState("");
  const [waiting, setWaiting] = useState(false);
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);

  function startText() {
    setStatus("live");
    startedAt.current = Date.now();
    history.current = [{ role: "assistant", content: PLANNER_OPENING }];
    addTurn("agent", PLANNER_OPENING);
  }

  async function sendText() {
    const text = input.trim();
    if (!text || waiting) return;
    setInput("");
    addTurn("user", text);
    const notes = pendingNotes.current.splice(0).join("\n");
    history.current.push({ role: "user", content: (notes ? notes + "\n" : "") + text });
    setWaiting(true);
    try {
      const r = await fetch("/api/plan-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, researcherNotes, design: designRef.current, messages: history.current, elapsed: elapsed() }),
      });
      const { reply, actions, ended } = await r.json();
      const failures: string[] = [];
      for (const a of actions || []) {
        if (!a.ok) {
          failures.push(a.error);
          continue;
        }
        const e = applyChange(a.lever, a.option, "planner");
        if (e) failures.push(e);
      }
      history.current.push({ role: "assistant", content: reply });
      addTurn("agent", reply);
      if (failures.length) pendingNotes.current.push(`[Your last change did not go through: ${failures.join(" ")}]`);
      if (ended) setTimeout(() => end("agent_ended"), 1200);
    } finally {
      setWaiting(false);
    }
  }

  function finish(how: "conversation" | "self_serve" = "conversation") {
    const result: DesignResult = { turns, changes, support: supportLog, final: designRef.current, how };
    track("s4", "stage4_complete", null, result);
    flush();
    onDone(result);
  }

  const budgetLeft = remaining(design);
  const shown = Math.max(0, left - (LIMIT_S - 180));
  const mm = `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, "0")}`;

  const headEl = (
      <div className="design-head">
        <p className="eyebrow">Conversation 2 of 2 · Hypothetical plan</p>
        <h2>Rework the plan with {PLANNER.name}</h2>
        <p className="muted">
          {PLANNER.name} is an AI planner, not a developer. You have {BUDGET} points to change the plan: improvements cost points, and some
          downgrades give points back. Talk it through with {PLANNER.name}, or just change things yourself and finish. Move the slider whenever your view changes.
        </p>
      </div>
  );
  const budgetEl = (
          <div className="budget">
            <div className="budget-top">
              <b>{budgetLeft}</b> of {BUDGET} points left
            </div>
            <div className="budget-track">
              <span className="budget-fill" style={{ transform: `scaleX(${Math.max(0, budgetLeft) / BUDGET})` }} />
            </div>
            {note && <p className="budget-note">{note}</p>}
          </div>
  );
  const supportEl = (
          <div className="support">
            <label htmlFor="support">How do you feel about this version of the plan?</label>
            <input
              id="support"
              type="range"
              min={0}
              max={6}
              step={1}
              value={support ?? 3}
              className={support === null ? "untouched" : ""}
              onChange={(e) => moveSupport(Number(e.target.value))}
            />
            <div className="support-ends">
              <span>Strongly oppose</span>
              <b>{support === null ? "Move the slider" : SUPPORT[support]}</b>
              <span>Strongly support</span>
            </div>
          </div>
  );
  const leversEl = (
          <div className="levers">
            {LEVERS.map((l) => {
              const changed = design[l.id] !== l.plan;
              return (
                <div key={l.id} data-lever={l.id} className={`lever ${changed ? "changed" : ""} ${flash === l.id ? "flash" : ""}`}>
                  <div className="lever-head">
                    <span>{l.label}</span>
                    {changed && <em>changed</em>}
                  </div>
                  <div className="lever-opts">
                    {l.options.map((o) => {
                      const on = design[l.id] === o.id;
                      return (
                        <button
                          key={o.id}
                          className={`lopt ${on ? "on" : ""}`}
                          title={o.detail}
                          onClick={() => residentPick(l.id, o.id)}
                          aria-pressed={on}
                        >
                          <span className="lopt-label">{o.label}</span>
                          <span className={`cost ${o.cost > 0 ? "plus" : o.cost < 0 ? "minus" : ""}`}>
                            {o.id === l.plan ? "plan" : o.cost > 0 ? `−${o.cost} pts` : `+${-o.cost} pts`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
  );
  const chatEl = (
    <>
          {mode === "loading" && <p>Getting ready…</p>}
          {status === "idle" && mode === "voice" && (
            <div className="start">
              <button className="primary big" onClick={startVoice}>
                Start talking to {PLANNER.name}
              </button>
              <button className="link" onClick={() => setMode("text")}>
                I&apos;d rather type
              </button>
              <div className="skip-talk">
                <span className="muted small">Or skip the conversation: adjust the plan yourself, set the slider, then</span>
                <button className="opt" onClick={() => finish("self_serve")}>
                  Finish without talking
                </button>
              </div>
            </div>
          )}
          {status === "idle" && mode === "text" && (
            <div className="start">
              <button className="primary big" onClick={startText}>
                Start with {PLANNER.name}
              </button>
              <div className="skip-talk">
                <span className="muted small">Or skip the conversation: adjust the plan yourself, set the slider, then</span>
                <button className="opt" onClick={() => finish("self_serve")}>
                  Finish without talking
                </button>
              </div>
            </div>
          )}
          {status === "connecting" && <p>Connecting…</p>}
          {(status === "live" || status === "ended") && (
            <>
              {status === "live" && (
                <div className="live">
                  {mode === "voice" && <span className={`orb ${speaking ? "speaking" : ""}`} aria-hidden />}
                  <span>{mode === "voice" ? (speaking ? `${PLANNER.name} is speaking` : "Listening…") : "Chatting"}</span>
                  <span className="timer">{mm}</span>
                  <button className="link" onClick={() => end("user")}>
                    End
                  </button>
                </div>
              )}
              <div className="chat" ref={scrollRef}>
                {turns.map((t, i) => (
                  <div key={i} className={`bubble ${t.role}`}>
                    {t.role === "agent" && <span className="who">{PLANNER.name}</span>}
                    {t.text}
                  </div>
                ))}
                {waiting && (
                  <div className="bubble agent typing">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
              </div>
              {mode === "text" && status === "live" && (
                <div className="ask-row chat-bar">
                  <input
                    className="chat-in"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendText()}
                    placeholder="Type your reply"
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
              <button className="primary" onClick={() => finish("conversation")}>
                Finish
              </button>
            </div>
          )}
    </>
  );
  const changedLevers = LEVERS.filter((l) => design[l.id] !== l.plan);

  if (isPhone) {
    const lastAgent = [...turns].reverse().find((t) => t.role === "agent");
    const lastUser = [...turns].reverse().find((t) => t.role === "user");
    return (
      <div className="phone-design">
        {headEl}
        <div className="pd-bar">
          <div className="pd-top">
            <div className="pd-pic">
              <DCPicture p={designToProfile(design)} id="design-m" />
            </div>
            <div className="pd-points">
              <b>{budgetLeft}</b>
              <span>of {BUDGET} points left</span>
            </div>
          </div>
          {supportEl}
        </div>

        <div className="pd-changes">
          <div className="pd-changes-head">
            <span className="lbl">Your changes</span>
            <button className="link" onClick={() => { setSheet(true); track("s4", "sheet_open"); }}>
              Change something
            </button>
          </div>
          {changedLevers.length === 0 ? (
            <p className="muted small">Nothing changed yet. This is the plan as written.</p>
          ) : (
            <ul>
              {changedLevers.map((l) => (
                <li key={l.id} className={flash === l.id ? "flash" : ""}>
                  <span>{l.label}</span>
                  <span>
                    <s className="was">{option(l.id, l.plan)?.label}</s> {option(l.id, design[l.id])?.label}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {note && <p className="budget-note">{note}</p>}
        </div>

        <section className={`pd-convo ${mode === "text" && status === "live" ? "texting" : ""}`}>
          {mode === "voice" && status !== "idle" && status !== "ended" ? (
            <div className="pd-voice">
              <div className="live">
                <span className={`orb ${speaking ? "speaking" : ""}`} aria-hidden />
                <span>{speaking ? `${PLANNER.name} is speaking` : "Listening…"}</span>
                <span className="timer">{mm}</span>
                <button className="link" onClick={() => end("user")}>
                  End
                </button>
              </div>
              {lastAgent && <p className="caption agent">{lastAgent.text}</p>}
              {lastUser && <p className="caption user">You: {lastUser.text}</p>}
            </div>
          ) : (
            chatEl
          )}
        </section>

        {toast && <div className="pd-toast" role="status">{toast}</div>}

        {sheet && (
          <div className="pd-sheet-wrap" onClick={() => setSheet(false)}>
            <div className="pd-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="pd-sheet-head">
                <b>
                  {budgetLeft} of {BUDGET} points left
                </b>
                <button className="primary small" onClick={() => setSheet(false)}>
                  Done
                </button>
              </div>
              {leversEl}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="design-wrap">
      {headEl}
      <div className="design-grid">
        <aside className="plan-panel">
          <DCPicture p={designToProfile(design)} id="design" />
          {budgetEl}
          {supportEl}
          {leversEl}
        </aside>
        <section className="design-chat card">{chatEl}</section>
      </div>
    </div>
  );
}
