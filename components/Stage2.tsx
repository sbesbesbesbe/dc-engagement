"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Block, DEVELOPER } from "@/lib/plan";
import { Stage2Summary } from "@/lib/profile";
import { track } from "@/lib/track";
import Dictate from "./Dictate";

type Belief = "believe" | "disbelieve" | "unsure";
type Feel = "worries" | "reassures" | "neither";
type TermState = { belief?: Belief; feel?: Feel };
type QA = { blockId: string; term?: string; q: string; a: string | null; dictated: boolean; suggested: boolean };

const SUGGESTED = ["What does this mean?", "How do you know?", "What happens if this goes wrong?", "Who checks this?"];

const key = (blockId: string, term: string) => `${blockId}::${term}`;

type WhyPrompt = { blockId: string; about: string; reaction: string; question: string; state: "open" | "answered" | "skipped"; answer?: string };
type WhyAnswer = { blockId: string; about: string; reaction: string; question: string; answer: string; dictated: boolean };
const WHY_MAX = 4;
const WHY_QUESTIONS: Record<string, string> = {
  disbelieve: "What makes you doubt that?",
  worries: "What worries you about it?",
  believe: "What makes that believable to you?",
  reassures: "What is it about that that reassures you?",
};
const REACTION_LABEL: Record<string, string> = {
  disbelieve: "didn't believe it",
  worries: "worried them",
  believe: "believed it",
  reassures: "reassured them",
};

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
  const [openTerm, setOpenTerm] = useState<{ blockId: string; term: string } | null>(null);
  const [termState, setTermState] = useState<Record<string, TermState>>({});
  const [blockBelief, setBlockBelief] = useState<Record<string, Belief>>({});
  const [opened, setOpened] = useState<string[]>([]);
  const [qas, setQas] = useState<QA[]>([]);
  const [phase, setPhase] = useState<"read" | "wrap">("read");
  // "Why?" follow-ups: rationed, asked right after a reaction, at most one per phrase or section.
  const [whyFor, setWhyFor] = useState<Record<string, WhyPrompt>>({});
  const [whys, setWhys] = useState<WhyAnswer[]>([]);
  const whyCount = useRef(0);
  const [hardest, setHardest] = useState<string | null>(null);
  const [worst, setWorst] = useState<string | null>(null);
  const dwell = useRef<Record<string, number>>({});
  const visibleSince = useRef<Record<string, number>>({});
  const maxScroll = useRef(0);
  const started = useRef(Date.now());
  const termOpenedAt = useRef(0);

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

  function clickTerm(blockId: string, term: string) {
    if (openTerm && openTerm.blockId === blockId && openTerm.term === term) {
      closeTerm();
      return;
    }
    if (openTerm) track("s2", "term_close", openTerm.blockId, { term: openTerm.term, ms: Date.now() - termOpenedAt.current });
    setOpenTerm({ blockId, term });
    termOpenedAt.current = Date.now();
    const k = key(blockId, term);
    if (!opened.includes(k)) setOpened((o) => [...o, k]);
    track("s2", "term_open", blockId, { term });
  }

  function closeTerm() {
    if (openTerm) track("s2", "term_close", openTerm.blockId, { term: openTerm.term, ms: Date.now() - termOpenedAt.current });
    setOpenTerm(null);
  }

  function setTerm(blockId: string, term: string, patch: TermState) {
    const k = key(blockId, term);
    const next = { ...(termState[k] || {}), ...patch };
    setTermState((s) => ({ ...s, [k]: next }));
    track("s2", "term_reaction", blockId, { term, ...patch });
    const reaction = (patch.belief ?? patch.feel) as string;
    maybeAskWhy(k, blockId, `"${term}"`, reaction);
  }

  function maybeAskWhy(locKey: string, blockId: string, about: string, reaction: string) {
    if (whyFor[locKey]) return;
    const question = WHY_QUESTIONS[reaction];
    if (!question) return;
    const negative = reaction === "disbelieve" || reaction === "worries";
    if (whyCount.current >= WHY_MAX) return;
    if (!negative && (whyCount.current >= WHY_MAX - 1 || Math.random() > 0.35)) return;
    whyCount.current++;
    setWhyFor((w) => ({ ...w, [locKey]: { blockId, about, reaction, question, state: "open" } }));
    track("s2", "why_prompt_shown", blockId, { about, reaction, question, n: whyCount.current });
  }

  function answerWhy(locKey: string, answer: string, dictated: boolean) {
    const w = whyFor[locKey];
    if (!w) return;
    setWhyFor((x) => ({ ...x, [locKey]: { ...w, state: "answered", answer } }));
    setWhys((x) => [...x, { blockId: w.blockId, about: w.about, reaction: w.reaction, question: w.question, answer, dictated }]);
    track("s2", "why_answer", w.blockId, { about: w.about, reaction: w.reaction, question: w.question, answer, dictated });
  }

  function skipWhy(locKey: string) {
    const w = whyFor[locKey];
    if (!w) return;
    setWhyFor((x) => ({ ...x, [locKey]: { ...w, state: "skipped" } }));
    track("s2", "why_skip", w.blockId, { about: w.about, reaction: w.reaction });
  }

  function setBlock(blockId: string, b: Belief) {
    const next = blockBelief[blockId] === b ? undefined : b;
    setBlockBelief((s) => {
      const c = { ...s };
      if (next) c[blockId] = next;
      else delete c[blockId];
      return c;
    });
    track("s2", "block_reaction", blockId, { belief: next ?? null });
    if (next) maybeAskWhy(`block::${blockId}`, blockId, `the section "${blocks.find((x) => x.id === blockId)?.title}"`, next);
  }

  async function ask(blockId: string, term: string | undefined, q: string, dictated: boolean, suggested: boolean) {
    const entry: QA = { blockId, term, q, a: null, dictated, suggested };
    setQas((x) => [...x, entry]);
    track("s2", "question", blockId, { term, q, dictated, suggested });
    try {
      const r = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, blockId, selection: term }),
      });
      const { answer } = await r.json();
      setQas((x) => x.map((e) => (e === entry ? { ...e, a: answer } : e)));
      track("s2", "answer_shown", blockId, { term, q, answer });
    } catch {
      setQas((x) => x.map((e) => (e === entry ? { ...e, a: "Sorry, we couldn't load an answer just now." } : e)));
    }
  }

  function finish() {
    const titleOf = (id: string) => blocks.find((b) => b.id === id)?.title ?? id;
    const termEntries = Object.entries(termState).map(([k, v]) => {
      const [bid, term] = k.split("::");
      return { label: `"${term}" (${titleOf(bid)})`, ...v };
    });
    const blockList = (b: Belief) => Object.entries(blockBelief).filter(([, v]) => v === b).map(([id]) => titleOf(id));
    const d = currentDwell();
    const summary: Stage2Summary = {
      trusted: [...blockList("believe"), ...termEntries.filter((t) => t.belief === "believe").map((t) => t.label)],
      distrusted: [...blockList("disbelieve"), ...termEntries.filter((t) => t.belief === "disbelieve").map((t) => t.label)],
      worried: termEntries.filter((t) => t.feel === "worries").map((t) => t.label),
      reassured: termEntries.filter((t) => t.feel === "reassures").map((t) => t.label),
      questions: qas.map((q) => q.q + (q.term ? ` (about "${q.term}")` : "")),
      highlights: [],
      mostTime: Object.entries(d)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id]) => titleOf(id)),
      explored: opened.map((k) => k.split("::")[1]),
      whys: whys.map((w) => `About ${w.about} (${REACTION_LABEL[w.reaction] ?? w.reaction}): ${w.answer}`),
      hardestToBelieve: hardest ? (hardest === "none" ? "nothing" : titleOf(hardest)) : undefined,
      mostWorrying: worst ? (worst === "none" ? "nothing" : titleOf(worst)) : undefined,
    };
    track("s2", "stage2_complete", null, {
      summary,
      dwell: d,
      termState,
      blockBelief,
      opened,
      qas,
      whys,
      hardest,
      worst,
      ms: Date.now() - started.current,
      maxScroll: maxScroll.current,
    });
    onDone(summary);
  }

  if (phase === "wrap") {
    const Choice = ({ value, set, current }: { value: string; set: (v: string) => void; current: string | null }) => (
      <button className={`opt ${current === value ? "on" : ""}`} onClick={() => set(value)}>
        {value === "none" ? "None of it" : blocks.find((b) => b.id === value)?.title}
      </button>
    );
    return (
      <div className="card">
        <p className="eyebrow">Before you move on</p>
        <h2>Which part of the plan do you find hardest to believe?</h2>
        <div className="opts grid2">
          {[...blocks.map((b) => b.id), "none"].map((v) => (
            <Choice key={v} value={v} current={hardest} set={(x) => { setHardest(x); track("s2", "answer", "hardest_to_believe", { value: x }); }} />
          ))}
        </div>
        <h2 style={{ marginTop: 28 }}>And which part, if any, worries you most?</h2>
        <div className="opts grid2">
          {[...blocks.map((b) => b.id), "none"].map((v) => (
            <Choice key={v} value={v} current={worst} set={(x) => { setWorst(x); track("s2", "answer", "most_worrying", { value: x }); }} />
          ))}
        </div>
        <div className="nav">
          <button className="link" onClick={() => { setPhase("read"); track("s2", "back_to_plan"); }}>
            Back to the plan
          </button>
          <span className="spacer" />
          <button className="primary" disabled={!hardest || !worst} onClick={finish}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  const exploredSections = new Set(opened.map((k) => k.split("::")[0])).size;

  return (
    <div className="plan">
      <header className="plan-hero">
        <p className="eyebrow">Hypothetical proposal · written for research</p>
        <h1>{intro.headline}</h1>
        <p>{intro.sub}</p>
        <p className="hypo-banner">
          <strong>This is not a real proposal.</strong> It&apos;s a made-up plan written for a research study, set in Pointe Coupee so it
          feels concrete. {DEVELOPER.name} is a fictional developer and nothing will be built because of this page.
        </p>
      </header>

      <div className="guide">
        <div>
          <strong>Explore the plan your way.</strong> Tap any <span className="term demo">underlined phrase</span> to find out more, ask a
          question, or tell us whether you believe it. Skip anything you&apos;re not interested in.
        </div>
        <div className="guide-count">
          {exploredSections} of {blocks.length} sections explored
        </div>
      </div>

      {blocks.map((b) => {
        const open = openTerm?.blockId === b.id ? b.terms?.find((t) => t.text === openTerm.term) : undefined;
        const ts = open ? termState[key(b.id, open.text)] || {} : {};
        const blockQas = qas.filter((q) => q.blockId === b.id && (!open || q.term === open.text || !q.term));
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
            <p className="claim">{renderClaim(b, opened, openTerm, clickTerm)}</p>

            {open && (
              <div className="term-panel">
                <div className="term-panel-head">
                  <b>{open.text}</b>
                  <button className="link" onClick={closeTerm}>
                    Close
                  </button>
                </div>
                <p>{open.info}</p>
                <div className="term-qs">
                  <div>
                    <span className="lbl">Do you believe this?</span>
                    {(["believe", "disbelieve", "unsure"] as Belief[]).map((v) => (
                      <button key={v} className={`chip ${ts.belief === v ? `on c-${v}` : ""}`} onClick={() => setTerm(b.id, open.text, { belief: v })}>
                        {v === "believe" ? "Yes" : v === "disbelieve" ? "No" : "Not sure"}
                      </button>
                    ))}
                  </div>
                  <div>
                    <span className="lbl">How does it make you feel?</span>
                    {(["worries", "reassures", "neither"] as Feel[]).map((v) => (
                      <button key={v} className={`chip ${ts.feel === v ? `on c-${v}` : ""}`} onClick={() => setTerm(b.id, open.text, { feel: v })}>
                        {v === "worries" ? "Worried" : v === "reassures" ? "Reassured" : "Neither"}
                      </button>
                    ))}
                  </div>
                </div>
                {whyFor[key(b.id, open.text)] && (
                  <WhyBox
                    w={whyFor[key(b.id, open.text)]}
                    onAnswer={(a, d) => answerWhy(key(b.id, open.text), a, d)}
                    onSkip={() => skipWhy(key(b.id, open.text))}
                  />
                )}
                <span className="lbl">Ask the developer a question</span>
                <div className="sugg">
                  {SUGGESTED.map((q) => (
                    <button key={q} className="chip" onClick={() => ask(b.id, open.text, q, false, true)}>
                      {q}
                    </button>
                  ))}
                </div>
                <AskBox onSubmit={(q, dictated) => ask(b.id, open.text, q, dictated, false)} />
              </div>
            )}

            {blockQas.map((q, i) => (
              <div key={i} className="qa">
                <p className="qa-q">
                  You asked{q.term ? ` about “${q.term}”` : ""}: {q.q}
                </p>
                <p className="qa-a">{q.a ?? "…"}</p>
                <span className="qa-by">
                  {DEVELOPER.role} (fictional)
                </span>
              </div>
            ))}

            <div className="overall">
              <span className="lbl">Overall, do you believe this section?</span>
              {(["believe", "disbelieve", "unsure"] as Belief[]).map((v) => (
                <button key={v} className={`chip ${blockBelief[b.id] === v ? `on c-${v}` : ""}`} onClick={() => setBlock(b.id, v)}>
                  {v === "believe" ? "Yes" : v === "disbelieve" ? "No" : "Not sure"}
                </button>
              ))}
            </div>
            {whyFor[`block::${b.id}`] && (
              <WhyBox w={whyFor[`block::${b.id}`]} onAnswer={(a, d) => answerWhy(`block::${b.id}`, a, d)} onSkip={() => skipWhy(`block::${b.id}`)} />
            )}
          </section>
        );
      })}

      <div className="nav end">
        <button className="primary" onClick={() => { closeTerm(); setPhase("wrap"); track("s2", "to_wrap"); }}>
          I&apos;ve finished reading
        </button>
      </div>
    </div>
  );
}

function renderClaim(
  b: Block,
  opened: string[],
  openTerm: { blockId: string; term: string } | null,
  onClick: (blockId: string, term: string) => void
) {
  const terms = b.terms || [];
  if (!terms.length) return b.claim;
  const parts: (string | { text: string })[] = [];
  let rest = b.claim;
  // Split the claim around each term, in order of appearance.
  const ordered = [...terms].sort((x, y) => b.claim.indexOf(x.text) - b.claim.indexOf(y.text));
  for (const t of ordered) {
    const i = rest.indexOf(t.text);
    if (i < 0) continue;
    if (i > 0) parts.push(rest.slice(0, i));
    parts.push({ text: t.text });
    rest = rest.slice(i + t.text.length);
  }
  if (rest) parts.push(rest);
  return parts.map((p, i) =>
    typeof p === "string" ? (
      <Fragment key={i}>{p}</Fragment>
    ) : (
      <button
        key={i}
        className={`term ${opened.includes(key(b.id, p.text)) ? "seen" : ""} ${openTerm?.blockId === b.id && openTerm.term === p.text ? "active" : ""}`}
        onClick={() => onClick(b.id, p.text)}
      >
        {p.text}
      </button>
    )
  );
}

function AskBox({ onSubmit }: { onSubmit: (q: string, dictated: boolean) => void }) {
  const [text, setText] = useState("");
  const [dictated, setDictated] = useState(false);
  return (
    <div className="ask">
      <div className="ask-row">
        <input
          className="chat-in"
          value={text}
          placeholder="Or type your own question"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              onSubmit(text.trim(), dictated);
              setText("");
              setDictated(false);
            }
          }}
        />
        <Dictate
          onText={(t) => {
            setText((x) => (x ? x + " " : "") + t);
            setDictated(true);
          }}
        />
        <button
          className="primary small"
          disabled={!text.trim()}
          onClick={() => {
            onSubmit(text.trim(), dictated);
            setText("");
            setDictated(false);
          }}
        >
          Ask
        </button>
      </div>
    </div>
  );
}

function WhyBox({ w, onAnswer, onSkip }: { w: WhyPrompt; onAnswer: (a: string, dictated: boolean) => void; onSkip: () => void }) {
  const [text, setText] = useState("");
  const [dictated, setDictated] = useState(false);
  if (w.state === "skipped") return null;
  if (w.state === "answered")
    return (
      <div className="why done">
        <span className="lbl">{w.question}</span> <span>“{w.answer}”</span>
      </div>
    );
  return (
    <div className="why">
      <p className="why-q">{w.question}</p>
      <div className="ask-row">
        <input
          className="chat-in"
          value={text}
          autoFocus
          placeholder="A few words is fine"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && text.trim() && onAnswer(text.trim(), dictated)}
        />
        <Dictate
          onText={(t) => {
            setText((x) => (x ? x + " " : "") + t);
            setDictated(true);
          }}
        />
        <button className="primary small" disabled={!text.trim()} onClick={() => onAnswer(text.trim(), dictated)}>
          Send
        </button>
      </div>
      <button className="link skip" onClick={onSkip}>
        Skip
      </button>
    </div>
  );
}
