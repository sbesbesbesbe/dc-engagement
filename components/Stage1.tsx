"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ATTRIBUTES,
  CONCERNS,
  DEMOGRAPHICS,
  SCREENER,
  TRADEOFFS,
  TRADEOFF_INTRO,
  makeTasks,
  levelLabel,
  SingleQ,
  Profile,
} from "@/lib/survey";
import { Stage1Answers } from "@/lib/profile";
import { track } from "@/lib/track";
import DCPicture from "./DCPicture";

type Step =
  | { kind: "group"; title: string; qs: SingleQ[] }
  | { kind: "conjoint"; i: number }
  | { kind: "trade"; i: number }
  | { kind: "concerns" };

export default function Stage1({ onDone }: { onDone: (a: Stage1Answers) => void }) {
  const tasks = useMemo<[Profile, Profile][]>(() => makeTasks(), []);
  // Randomised once per respondent and held for all tasks: attribute order,
  // picture above or below the attributes, and which trade-off statement shows first.
  const layout = useMemo(
    () => ({
      attrOrder: shuffle(ATTRIBUTES.map((a) => a.id)),
      picTop: Math.random() < 0.5,
      tradeFlip: Object.fromEntries(TRADEOFFS.map((t) => [t.id, Math.random() < 0.5])) as Record<string, boolean>,
    }),
    []
  );
  const steps = useMemo<Step[]>(
    () => [
      { kind: "group", title: "About you", qs: DEMOGRAPHICS as SingleQ[] },
      { kind: "group", title: "Your area", qs: SCREENER as SingleQ[] },
      ...tasks.map((_, i) => ({ kind: "conjoint" as const, i })),
      ...TRADEOFFS.map((_, i) => ({ kind: "trade" as const, i })),
      { kind: "concerns" },
    ],
    [tasks]
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [single, setSingle] = useState<Record<string, string>>({});
  const [trade, setTrade] = useState<Record<string, string>>({});
  const [choices, setChoices] = useState<(0 | 1)[]>([]);
  const [concerns, setConcerns] = useState<string[]>([]);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    track("s1", "conjoint_design", null, { tasks, layout });
  }, [tasks, layout]);

  useEffect(() => {
    shownAt.current = Date.now();
    window.scrollTo({ top: 0 });
  }, [stepIdx]);

  const step = steps[stepIdx];
  const progress = Math.round((stepIdx / steps.length) * 100);

  function next() {
    const ms = Date.now() - shownAt.current;
    track("s1", "step_complete", stepKey(step), { ms });
    if (stepIdx + 1 < steps.length) setStepIdx(stepIdx + 1);
    else {
      const answers: Stage1Answers = { single, trade, concerns, tasks, choices };
      onDone(answers);
    }
  }

  function choose(i: number, j: 0 | 1, layoutUsed: string) {
    const c = [...choices];
    c[i] = j;
    setChoices(c);
    track("s1", "conjoint_choice", `task_${i}`, { chosen: j, profile: tasks[i][j], layout: layoutUsed, ms: Date.now() - shownAt.current });
  }

  function pickTrade(id: string, value: string) {
    setTrade((t) => ({ ...t, [id]: value }));
    track("s1", "answer", id, { value, shownFirst: layout.tradeFlip[id] ? "b" : "a", ms: Date.now() - shownAt.current });
    setTimeout(next, 300);
  }

  function answerSingle(q: SingleQ, v: string) {
    setSingle((s) => ({ ...s, [q.id]: v }));
    track("s1", "answer", q.id, { value: v });
  }

  return (
    <div className="card">
      <div className="progress" aria-hidden>
        <div style={{ ["--p" as string]: progress / 100 }} />
      </div>

      {step.kind === "group" && (
        <>
          <h2>{step.title}</h2>
          {step.qs.map((q) => (
            <fieldset key={q.id} className="q">
              <legend>{q.text}</legend>
              <div className="opts">
                {q.options.map((op) => (
                  <label key={op.value} className={`opt ${single[q.id] === op.value ? "on" : ""}`}>
                    <input type="radio" name={q.id} checked={single[q.id] === op.value} onChange={() => answerSingle(q, op.value)} />
                    {op.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="nav">
            <button className="primary" disabled={step.qs.some((q) => !single[q.id])} onClick={next}>
              Next
            </button>
          </div>
        </>
      )}

      {step.kind === "conjoint" && (
        <>
          <p className="eyebrow">
            Comparing proposals {step.i + 1} of {tasks.length}
          </p>
          <h2>If a data center were built near you, which of these two would you rather see built?</h2>
          <p className="muted">The two proposals differ only in the ways shown.</p>
          <div className="pair">
            {tasks[step.i].map((p, j) => (
              <button
                key={j}
                className={`proposal ${choices[step.i] === j ? "on" : ""}`}
                onClick={() => choose(step.i, j as 0 | 1, "desktop")}
              >
                <span className="proposal-name">Proposal {j === 0 ? "A" : "B"}</span>
                {layout.picTop && <DCPicture p={p} id={`${step.i}-${j}`} />}
                <dl>
                  {layout.attrOrder
                    .filter((id) => tasks[step.i][0][id] !== tasks[step.i][1][id])
                    .map((id) => {
                      const a = ATTRIBUTES.find((x) => x.id === id)!;
                      return (
                        <div key={a.id}>
                          <dt>{a.label}</dt>
                          <dd>{levelLabel(a.id, p[a.id])}</dd>
                        </div>
                      );
                    })}
                </dl>
                {!layout.picTop && <DCPicture p={p} id={`${step.i}-${j}`} />}
              </button>
            ))}
          </div>

          {/* Phone layout: one comparison table, A and B side by side */}
          {(() => {
            const pair = tasks[step.i];
            const rows = layout.attrOrder.filter((id) => pair[0][id] !== pair[1][id]);
            const sel = choices[step.i];
            const pics = (
              <div className="cmp-pics">
                {pair.map((p, j) => (
                  <button key={j} className={`cmp-pic ${sel === j ? "on" : ""}`} onClick={() => choose(step.i, j as 0 | 1, "phone")}>
                    <DCPicture p={p} id={`m${step.i}-${j}`} />
                  </button>
                ))}
              </div>
            );
            return (
              <div className="compare">
                <div className="cmp-names">
                  <span className={sel === 0 ? "on" : ""}>Proposal A</span>
                  <span className={sel === 1 ? "on" : ""}>Proposal B</span>
                </div>
                {layout.picTop && pics}
                {rows.map((id) => {
                  const a = ATTRIBUTES.find((x) => x.id === id)!;
                  return (
                    <div key={id} className="cmp-row">
                      <div className="cmp-label">{a.label}</div>
                      <div className="cmp-vals">
                        {pair.map((p, j) => (
                          <span key={j} className={sel === j ? "on" : ""}>
                            {levelLabel(id, p[id])}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {!layout.picTop && pics}
                <div className="cmp-choose">
                  {[0, 1].map((j) => (
                    <button key={j} className={`opt ${sel === j ? "on" : ""}`} onClick={() => choose(step.i, j as 0 | 1, "phone")}>
                      Choose {j === 0 ? "A" : "B"}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          <div className="nav">
            <button className="primary" disabled={choices[step.i] === undefined} onClick={next}>
              Next
            </button>
          </div>
        </>
      )}

      {step.kind === "trade" && (
        <>
          <p className="eyebrow">
            Your views {step.i + 1} of {TRADEOFFS.length}
          </p>
          <h2>{TRADEOFF_INTRO}</h2>
          <div className="trade">
            {(layout.tradeFlip[TRADEOFFS[step.i].id] ? (["b", "a"] as const) : (["a", "b"] as const)).map((side) => {
              const t = TRADEOFFS[step.i];
              return (
                <button
                  key={side}
                  className={`stmt ${trade[t.id] === side ? "on" : ""}`}
                  onClick={() => pickTrade(t.id, side)}
                >
                  {t[side]}
                </button>
              );
            })}
          </div>
          <button className={`link dk ${trade[TRADEOFFS[step.i].id] === "dk" ? "on" : ""}`} onClick={() => pickTrade(TRADEOFFS[step.i].id, "dk")}>
            Neither / don&apos;t know
          </button>
        </>
      )}

      {step.kind === "concerns" && (
        <>
          <h2>{CONCERNS.text}</h2>
          <div className="opts grid2">
            {CONCERNS.options.map((op) => {
              const on = concerns.includes(op.value);
              return (
                <label key={op.value} className={`opt ${on ? "on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      let c: string[];
                      if (on) c = concerns.filter((x) => x !== op.value);
                      else if (op.value === CONCERNS.exclusive) c = [op.value];
                      else c = [...concerns.filter((x) => x !== CONCERNS.exclusive), op.value].slice(-CONCERNS.max);
                      setConcerns(c);
                      track("s1", "answer", "concerns", { value: c });
                    }}
                  />
                  {op.label}
                </label>
              );
            })}
          </div>
          <div className="nav">
            <button className="primary" disabled={!concerns.length} onClick={next}>
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function stepKey(s: Step) {
  if (s.kind === "group") return `group_${s.title}`;
  if (s.kind === "conjoint") return `conjoint_${s.i}`;
  if (s.kind === "trade") return TRADEOFFS[s.i].id;
  return "concerns";
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
