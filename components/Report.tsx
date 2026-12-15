"use client";

import { useEffect, useMemo, useState } from "react";
import DCPicture from "./DCPicture";
import { Stage1Answers, Signals, Stage2Summary } from "@/lib/profile";
import { conjointStats, chosenProfilesText } from "@/lib/analysis";
import { ATTRIBUTES, CONCERN_OPTIONS, TRADEOFFS, levelLabel, N_TASKS, N_VARY } from "@/lib/survey";
import { track } from "@/lib/track";
import type { Report as ReportT } from "@/app/api/report/route";
import type { DesignResult } from "./Stage4";
import { LEVERS, BUDGET, option, remaining, designToProfile } from "@/lib/design";

type Turn = { role: "agent" | "user"; text: string; t: number };
const SUPPORT_LABELS = ["Strongly oppose", "Oppose", "Lean oppose", "Unsure", "Lean support", "Support", "Strongly support"];

export default function Report({
  s1,
  sig,
  s2,
  turns,
  brief,
  design,
}: {
  s1: Stage1Answers;
  sig: Signals;
  s2: Stage2Summary | null;
  turns: Turn[];
  brief: string;
  design: DesignResult | null;
}) {
  const stats = useMemo(() => conjointStats(s1), [s1]);
  const [report, setReport] = useState<ReportT | null>(null);
  const [err, setErr] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setErr("");
    const payload = {
      survey: s1.single,
      top_worries: sig.concerns.map((c) => CONCERN_OPTIONS.find((o) => o.value === c)?.label ?? c),
      tradeoffs: TRADEOFFS.map((t) => ({
        topic: t.text,
        chose: s1.trade[t.id] === "a" ? t.a : s1.trade[t.id] === "b" ? t.b : "neither / don't know",
      })),
      conjoint_tasks: chosenProfilesText(s1),
      conjoint_attribute_importance: stats.attrs.map((a) => ({ attribute: a.label, importance: Math.round(a.importance * 100) / 100, preferred_level: a.preferred })),
      plan_page: s2,
      conversation: turns.map((t) => `${t.role === "agent" ? "Researcher" : "Respondent"}: ${t.text}`).join("\n"),
      design_session: design
        ? {
            final_design: LEVERS.map((l) => ({ setting: l.label, plan: option(l.id, l.plan)?.label, final: option(l.id, design.final[l.id])?.label })),
            points_left: remaining(design.final),
            budget: BUDGET,
            changes_in_order: design.changes.map((c) => ({
              by: c.by,
              setting: LEVERS.find((l) => l.id === c.lever)?.label,
              from: option(c.lever, c.from)?.label,
              to: option(c.lever, c.to)?.label,
              seconds_in: c.t,
            })),
            support_slider: design.support.map((p) => ({ seconds_in: p.t, value: SUPPORT_LABELS[p.value] })),
            mode: design.how === "self_serve" ? "adjusted the plan alone, without talking to the planner" : "worked with the planner",
            planner_conversation: design.turns.map((t) => `${t.role === "agent" ? "Planner" : "Respondent"}: ${t.text}`).join("\n"),
          }
        : null,
    };
    fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => {
        if (d.report) {
          setReport(d.report);
          track("report", "report_generated", null, { report: d.report, conjoint: stats });
        } else setErr(d.error || "Couldn't generate the analysis.");
      })
      .catch(() => setErr("Couldn't generate the analysis."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const maxImp = Math.max(0.01, ...stats.attrs.map((a) => a.importance));

  return (
    <div className="report">
      <header className="report-head">
        <p className="eyebrow">Researcher view · demo only</p>
        <h1>What this respondent told us</h1>
        <p className="muted">In a live study respondents would not see this page. It shows the individual-level analysis the data supports.</p>
      </header>

      {!report && !err && <div className="card loading">Analysing the survey, plan page and conversation…</div>}
      {err && (
        <div className="card error">
          <p style={{ margin: 0 }}>The written analysis didn&apos;t come through: {err}</p>
          <button className="link" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </button>
        </div>
      )}

      {report && (
        <section className="card summary">
          <p className="headline">{report.headline}</p>
          <div className="pills">
            {report.core_concern && (
              <div>
                <span className="lbl">Core concern</span>
                <span className="pill core">{report.core_concern}</span>
              </div>
            )}
            {!!report.underlying_values?.length && (
              <div>
                <span className="lbl">Underlying values</span>
                {report.underlying_values.map((x) => (
                  <span key={x} className="pill value">{x}</span>
                ))}
              </div>
            )}
            {!!report.open_to?.length && (
              <div>
                <span className="lbl">Open to</span>
                {report.open_to.map((x) => (
                  <span key={x} className="pill open">{x}</span>
                ))}
              </div>
            )}
            {!!report.immovable_on?.length && (
              <div>
                <span className="lbl">Immovable on</span>
                {report.immovable_on.map((x) => (
                  <span key={x} className="pill fixed">{x}</span>
                ))}
              </div>
            )}
          </div>
          {report.value_ladder && <p className="ladder">{report.value_ladder}</p>}
        </section>
      )}

      <section className="card">
        <h2>1. What drove their site choices</h2>
        <div className="two-col">
          <div>
            <p className="lbl">What mattered (how strongly each attribute tracked their choices)</p>
            <div className="bars">
              {stats.attrs.map((a) => (
                <div key={a.id} className="bar-row">
                  <span className="bar-label">{a.label}</span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ transform: `scaleX(${a.importance / maxImp})` }} />
                  </span>
                </div>
              ))}
            </div>
            <p className="muted small">Based on {s1.choices.length} choices, so indicative only.</p>
          </div>
          <div>
            <p className="lbl">Their preferred design, built from their choices</p>
            <DCPicture p={stats.ideal} id="ideal" />
            <dl className="ideal">
              {stats.attrs.slice(0, 5).map((a) => (
                <div key={a.id}>
                  <dt>{a.label}</dt>
                  <dd>{levelLabel(a.id, stats.ideal[a.id])}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        {report?.conjoint && <p className="analysis">{report.conjoint}</p>}
      </section>

      <section className="card">
        <h2>2. How they read the plan</h2>
        {s2 && (
          <div className="facts">
            <Fact n={s2.explored?.length ?? 0} label="phrases explored" />
            <Fact n={s2.distrusted.length} label="things not believed" />
            <Fact n={s2.worried.length} label="things that worried them" />
            <Fact n={s2.questions.length} label="questions asked" />
          </div>
        )}
        {s2?.hardestToBelieve && (
          <p className="small">
            <b>Hardest to believe:</b> {s2.hardestToBelieve}. <b>Most worrying:</b> {s2.mostWorrying}.
          </p>
        )}
        {!!s2?.whys?.length && (
          <div className="whys">
            <p className="lbl">In their own words, straight after reacting</p>
            <ul>
              {s2.whys.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        {report?.plan && <p className="analysis">{report.plan}</p>}
      </section>

      <section className="card">
        <h2>3. What they said in conversation</h2>
        {report?.conversation && <p className="analysis">{report.conversation}</p>}
        {!!report?.quotes?.length && (
          <div className="quotes">
            {report.quotes.map((q, i) => (
              <blockquote key={i}>“{q}”</blockquote>
            ))}
          </div>
        )}
        {turns.length > 0 && (
          <>
            <button className="link" onClick={() => setShowTranscript((x) => !x)}>
              {showTranscript ? "Hide transcript" : "Show full transcript"}
            </button>
            {showTranscript && (
              <div className="transcript">
                {turns.map((t, i) => (
                  <p key={i} className={t.role}>
                    <b>{t.role === "agent" ? "Researcher" : "Respondent"}:</b> {t.text}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {design && (
        <section className="card">
          <h2>4. What they would trade</h2>
          <div className="two-col">
            <div>
              <p className="lbl">Their reworked plan</p>
              <DCPicture p={designToProfile(design.final)} id="final-design" />
              <p className="small">
                {remaining(design.final)} of {BUDGET} points left · {design.changes.length} changes ({design.changes.filter((c) => c.by === "resident").length}{" "}
                by them, {design.changes.filter((c) => c.by === "planner").length} by the planner)
                {design.how === "self_serve" ? " · skipped the conversation" : ""}
              </p>
            </div>
            <div>
              <p className="lbl">Changed from the plan</p>
              <dl className="ideal">
                {LEVERS.filter((l) => design.final[l.id] !== l.plan).map((l) => (
                  <div key={l.id}>
                    <dt>{l.label}</dt>
                    <dd>
                      <s className="was">{option(l.id, l.plan)?.label}</s> {option(l.id, design.final[l.id])?.label}
                    </dd>
                  </div>
                ))}
              </dl>
              {design.support.length > 0 && (
                <>
                  <p className="lbl" style={{ marginTop: 12 }}>Support as the plan changed</p>
                  <div className="spark">
                    {design.support.map((p, i) => (
                      <span key={i} title={`${SUPPORT_LABELS[p.value]} at ${p.t}s`} style={{ height: `${12 + p.value * 9}px` }} className={p.value >= 4 ? "pos" : p.value <= 2 ? "neg" : ""} />
                    ))}
                  </div>
                  <p className="small muted">
                    From {SUPPORT_LABELS[design.support[0].value].toLowerCase()} to {SUPPORT_LABELS[design.support[design.support.length - 1].value].toLowerCase()}
                  </p>
                </>
              )}
            </div>
          </div>
          {report?.design && <p className="analysis">{report.design}</p>}
        </section>
      )}

      {report?.triangulation && (
        <section className="card">
          <h2>Do the three reads agree?</h2>
          <p className="analysis">{report.triangulation}</p>
        </section>
      )}

      {report?.overall && (
        <section className="card overall-card">
          <h2>Overall</h2>
          <p className="analysis">{report.overall}</p>
        </section>
      )}

      <details className="card brief">
        <summary>What the AI researcher was told about them before the conversation</summary>
        <pre>{brief}</pre>
      </details>

      <p className="muted small">Survey answers, every click and the conversation are saved for analysis. Conjoint design: {ATTRIBUTES.length} attributes, {N_TASKS} pairs, {N_VARY} attributes varying per pair.</p>
    </div>
  );
}

function Fact({ n, label }: { n: number; label: string }) {
  return (
    <div className="fact">
      <b>{n}</b>
      <span>{label}</span>
    </div>
  );
}
