"use client";

import { useEffect, useMemo, useState } from "react";
import DCPicture from "./DCPicture";
import { Stage1Answers, Signals, Stage2Summary } from "@/lib/profile";
import { conjointStats, chosenProfilesText } from "@/lib/analysis";
import { ATTRIBUTES, CONCERN_OPTIONS, TRADEOFFS, levelLabel, N_TASKS, N_VARY } from "@/lib/survey";
import { track } from "@/lib/track";
import type { Report as ReportT } from "@/app/api/report/route";

type Turn = { role: "agent" | "user"; text: string; t: number };

export default function Report({
  s1,
  sig,
  s2,
  turns,
  brief,
}: {
  s1: Stage1Answers;
  sig: Signals;
  s2: Stage2Summary | null;
  turns: Turn[];
  brief: string;
}) {
  const stats = useMemo(() => conjointStats(s1), [s1]);
  const [report, setReport] = useState<ReportT | null>(null);
  const [err, setErr] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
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
  }, []);

  const maxImp = Math.max(0.01, ...stats.attrs.map((a) => a.importance));

  return (
    <div className="report">
      <header className="report-head">
        <p className="eyebrow">Researcher view · demo only</p>
        <h1>What this respondent told us</h1>
        <p className="muted">In a live study respondents would not see this page. It shows the individual-level analysis the data supports.</p>
      </header>

      {!report && !err && <div className="card loading">Analysing the survey, plan page and conversation…</div>}
      {err && <div className="card error">{err}</div>}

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
