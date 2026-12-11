"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ATTRIBUTES,
  CONCERNS,
  DEMOGRAPHICS,
  SCREENER,
  TRADEOFFS,
  TRADEOFF_INTRO,
  TRADE_SCALE,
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
    track("s1", "conjoint_design", null, { tasks });
  }, [tasks]);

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
          <p className="muted">Look at both carefully. They differ in several ways.</p>
          <div className="pair">
            {tasks[step.i].map((p, j) => (
              <button
                key={j}
                className={`proposal ${choices[step.i] === j ? "on" : ""}`}
                onClick={() => {
                  const c = [...choices];
                  c[step.i] = j as 0 | 1;
                  setChoices(c);
                  track("s1", "conjoint_choice", `task_${step.i}`, { chosen: j, profile: p, ms: Date.now() - shownAt.current });
                }}
              >
                <span className="proposal-name">Proposal {j === 0 ? "A" : "B"}</span>
                <DCPicture p={p} id={`${step.i}-${j}`} />
                <dl>
                  {ATTRIBUTES.map((a) => (
                    <div key={a.id}>
                      <dt>{a.label}</dt>
                      <dd>{levelLabel(a.id, p[a.id])}</dd>
                    </div>
                  ))}
                </dl>
              </button>
            ))}
          </div>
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
            <div className="stmt">
              <span>First</span>
              {TRADEOFFS[step.i].a}
            </div>
            <div className="stmt">
              <span>Second</span>
              {TRADEOFFS[step.i].b}
            </div>
          </div>
          <div className="scale">
            {TRADE_SCALE.map((s) => (
              <button
                key={s.value}
                className={`opt ${trade[TRADEOFFS[step.i].id] === s.value ? "on" : ""}`}
                onClick={() => {
                  const id = TRADEOFFS[step.i].id;
                  setTrade((t) => ({ ...t, [id]: s.value }));
                  track("s1", "answer", id, { value: s.value, ms: Date.now() - shownAt.current });
                  setTimeout(next, 250);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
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
