"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Block, DEVELOPER, PLAN_TITLE } from "@/lib/plan";
import { Stage2Summary } from "@/lib/profile";
import { track } from "@/lib/track";
import Dictate from "./Dictate";

type Reaction = { trust?: "trust" | "distrust"; feel?: "worries" | "reassures" };
type Highlight = { blockId: string; text: string; tag: string };
type QA = { blockId: string; q: string; a: string | null; dictated: boolean; selection?: string };

const TAGS = [
  { key: "trust", label: "I trust this" },
  { key: "distrust", label: "I don't trust this" },
  { key: "worries", label: "This worries me" },
  { key: "reassures", label: "This reassures me" },
] as const;

export default function Stage2({
  blocks,
  intro,
  scores,
  onDone,
}: {
  blocks: Block[];
  intro: { key: string; headline: string; sub: string };
  scores: Record<string, number>;
  onDone: (s: Stage2Summary) => void;
}) {
  const [reactions, setReactions] = useState<Record<string, Reaction>>({});
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [qas, setQas] = useState<QA[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [asking, setAsking] = useState<{ blockId: string; selection?: string } | null>(null);
  const [pop, setPop] = useState<{ x: number; y: number; text: string; blockId: string } | null>(null);
  const dwell = useRef<Record<string, number>>({});
  const visibleSince = useRef<Record<string, number>>({});
  const maxScroll = useRef(0);
  const started = useRef(Date.now());

  useEffect(() => {
    track("s2", "page_shown", null, { order: blocks.map((b) => b.id), intro: intro.key, scores });
    const io = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.block!;
          if (e.isIntersecting) visibleSince.current[id] = now;
          else if (visibleSince.current[id]) {
            dwell.current[id] = (dwell.current[id] || 0) + (now - visibleSince.current[id]);
            delete visibleSince.current[id];
          }
        }
      },
      { threshold: 0.6 }
    );
    document.querySelectorAll("[data-block]").forEach((el) => io.observe(el));
    const onScroll = () => {
      const d = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight;
      if (d > maxScroll.current + 0.1) {
        maxScroll.current = Math.min(1, Math.round(d * 10) / 10);
        track("s2", "scroll_depth", null, { depth: maxScroll.current });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const tick = setInterval(() => track("s2", "dwell_snapshot", null, { dwell: currentDwell() }), 15000);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function currentDwell() {
    const now = Date.now();
    const d = { ...dwell.current };
    for (const [id, t] of Object.entries(visibleSince.current)) d[id] = (d[id] || 0) + (now - t);
    return d;
  }

  function react(blockId: string, key: string) {
    const cur = { ...(reactions[blockId] || {}) };
    if (key === "trust" || key === "distrust") cur.trust = cur.trust === key ? undefined : key;
    else cur.feel = cur.feel === key ? undefined : (key as Reaction["feel"]);
    track("s2", "reaction", blockId, { key, state: cur });
    setReactions((r) => ({ ...r, [blockId]: cur }));
  }

  function onSelect(blockId: string) {
    const sel = window.getSelection();
    const text = sel?.toString().trim() || "";
    if (text.length < 3 || !sel?.rangeCount) {
      setPop(null);
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setPop({ x: rect.left + rect.width / 2, y: rect.top + window.scrollY - 8, text: text.slice(0, 300), blockId });
    track("s2", "select_text", blockId, { text: text.slice(0, 300) });
  }

  function tagSelection(tag: string) {
    if (!pop) return;
    if (tag === "ask") {
      setAsking({ blockId: pop.blockId, selection: pop.text });
    } else {
      setHighlights((h) => [...h, { blockId: pop.blockId, text: pop.text, tag }]);
      track("s2", "highlight", pop.blockId, { text: pop.text, tag });
    }
    setPop(null);
    window.getSelection()?.removeAllRanges();
  }

  async function submitQuestion(q: string, dictated: boolean) {
    if (!asking) return;
    const { blockId, selection } = asking;
    const entry: QA = { blockId, q, a: null, dictated, selection };
    setQas((x) => [...x, entry]);
    setAsking(null);
    track("s2", "question", blockId, { q, dictated, selection });
    try {
      const r = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, blockId, selection }),
      });
      const { answer } = await r.json();
      setQas((x) => x.map((e) => (e === entry ? { ...e, a: answer } : e)));
      track("s2", "answer_shown", blockId, { q, answer });
    } catch {
      setQas((x) => x.map((e) => (e === entry ? { ...e, a: "Sorry, we couldn't load an answer just now." } : e)));
    }
  }

  function finish() {
    const titleOf = (id: string) => blocks.find((b) => b.id === id)?.title ?? id;
    const pickR = (pred: (r: Reaction) => boolean) => Object.entries(reactions).filter(([, r]) => pred(r)).map(([id]) => titleOf(id));
    const d = currentDwell();
    const summary: Stage2Summary = {
      trusted: pickR((r) => r.trust === "trust"),
      distrusted: pickR((r) => r.trust === "distrust"),
      worried: pickR((r) => r.feel === "worries"),
      reassured: pickR((r) => r.feel === "reassures"),
      questions: qas.map((q) => q.q),
      highlights: highlights.map((h) => ({ text: h.text, tag: TAGS.find((t) => t.key === h.tag)?.label ?? h.tag })),
      mostTime: Object.entries(d)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id]) => titleOf(id)),
    };
    track("s2", "stage2_complete", null, { summary, dwell: d, reactions, highlights, qas, ms: Date.now() - started.current, maxScroll: maxScroll.current });
    onDone(summary);
  }

  const byBlock = useMemo(() => {
    const m: Record<string, { h: Highlight[]; q: QA[] }> = {};
    for (const b of blocks) m[b.id] = { h: [], q: [] };
    highlights.forEach((h) => m[h.blockId]?.h.push(h));
    qas.forEach((q) => m[q.blockId]?.q.push(q));
    return m;
  }, [blocks, highlights, qas]);

  return (
    <div className="plan" onMouseDown={(e) => !(e.target as HTMLElement).closest(".pop") && setPop(null)}>
      <header className="plan-hero">
        <p className="eyebrow">{DEVELOPER.name} · Proposal</p>
        <h1>{intro.headline}</h1>
        <p>{intro.sub}</p>
        <p className="hypo">{PLAN_TITLE}. This is a hypothetical proposal written for research purposes.</p>
      </header>

      <div className="howto">
        <strong>Tell us what you think as you read.</strong> Use the buttons under each section, or select any words to tag them
        or ask about them. Nothing you say is shared with the developer by name.
      </div>

      {blocks.map((b) => {
        const r = reactions[b.id] || {};
        return (
          <section key={b.id} className="block" data-block={b.id}>
            <div className="block-head">
              <h3>{b.title}</h3>
              {b.stat && (
                <div className="stat">
                  <b>{b.stat.value}</b>
                  <span>{b.stat.label}</span>
                </div>
              )}
            </div>
            <p className="claim" onMouseUp={() => onSelect(b.id)} onTouchEnd={() => setTimeout(() => onSelect(b.id), 50)}>
              {b.claim}
            </p>
            {open[b.id] ? (
              <p className="detail" onMouseUp={() => onSelect(b.id)} onTouchEnd={() => setTimeout(() => onSelect(b.id), 50)}>
                {b.detail}
              </p>
            ) : (
              <button
                className="link"
                onClick={() => {
                  setOpen((o) => ({ ...o, [b.id]: true }));
                  track("s2", "expand", b.id);
                }}
              >
                Read more
              </button>
            )}
            <div className="tags">
              {TAGS.map((t) => {
                const on = r.trust === t.key || r.feel === t.key;
                return (
                  <button key={t.key} className={`tag tag-${t.key} ${on ? "on" : ""}`} onClick={() => react(b.id, t.key)} aria-pressed={on}>
                    {t.label}
                  </button>
                );
              })}
              <button className="tag tag-ask" onClick={() => { setAsking({ blockId: b.id }); track("s2", "ask_open", b.id); }}>
                Ask about this
              </button>
            </div>
            {byBlock[b.id].h.length > 0 && (
              <ul className="hl">
                {byBlock[b.id].h.map((h, i) => (
                  <li key={i} className={`tag-${h.tag}`}>
                    “{h.text}” <em>{TAGS.find((t) => t.key === h.tag)?.label}</em>
                  </li>
                ))}
              </ul>
            )}
            {asking?.blockId === b.id && (
              <AskBox selection={asking.selection} onCancel={() => { setAsking(null); track("s2", "ask_cancel", b.id); }} onSubmit={submitQuestion} />
            )}
            {byBlock[b.id].q.map((q, i) => (
              <div key={i} className="qa">
                <p className="qa-q">You asked: {q.q}</p>
                <p className="qa-a">{q.a ?? "…"}</p>
                <span className="qa-by">{DEVELOPER.spokesperson}, {DEVELOPER.role}</span>
              </div>
            ))}
          </section>
        );
      })}

      <div className="nav end">
        <p className="muted">When you've read as much as you want, continue to a short conversation about the plan.</p>
        <button className="primary" onClick={finish}>
          Continue
        </button>
      </div>

      {pop && (
        <div className="pop" style={{ left: pop.x, top: pop.y }}>
          {TAGS.map((t) => (
            <button key={t.key} onClick={() => tagSelection(t.key)} className={`tag-${t.key}`}>
              {t.label}
            </button>
          ))}
          <button onClick={() => tagSelection("ask")}>Ask</button>
        </div>
      )}
    </div>
  );
}

function AskBox({ selection, onSubmit, onCancel }: { selection?: string; onSubmit: (q: string, dictated: boolean) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [dictated, setDictated] = useState(false);
  return (
    <div className="ask">
      {selection && <p className="muted">About: “{selection}”</p>}
      <textarea
        autoFocus
        rows={2}
        value={text}
        placeholder="Type your question, or press the mic and speak. For example: what do you mean by that?"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="ask-row">
        <Dictate
          onText={(t) => {
            setText((x) => (x ? x + " " : "") + t);
            setDictated(true);
          }}
        />
        <span className="spacer" />
        <button className="link" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary small" disabled={!text.trim()} onClick={() => onSubmit(text.trim(), dictated)}>
          Ask
        </button>
      </div>
    </div>
  );
}
