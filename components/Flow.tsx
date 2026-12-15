"use client";

import { useEffect, useState } from "react";
import Stage1 from "./Stage1";
import Stage2 from "./Stage2";
import Stage3 from "./Stage3";
import Report from "./Report";
import Stage4, { DesignResult } from "./Stage4";
import { Stage1Answers, Signals, Stage2Summary, buildBrief, computeSignals, pickIntro, tailorBlocks } from "@/lib/profile";
import { initTracker, track, flush } from "@/lib/track";
import { conjointStats } from "@/lib/analysis";
import { Block } from "@/lib/plan";

type S = "intro" | "s1" | "s2" | "s3" | "s4" | "report";

export default function Flow() {
  const [stage, setStage] = useState<S>("intro");
  const [pid, setPid] = useState<string | null>(null);
  const [s1, setS1] = useState<Stage1Answers | null>(null);
  const [sig, setSig] = useState<Signals | null>(null);
  const [tailored, setTailored] = useState<{ blocks: Block[]; scores: Record<string, number>; intro: ReturnType<typeof pickIntro> } | null>(null);
  const [brief, setBrief] = useState("");
  const [s2sum, setS2sum] = useState<Stage2Summary | null>(null);
  const [turns, setTurns] = useState<{ role: "agent" | "user"; text: string; t: number }[]>([]);
  const [designResult, setDesignResult] = useState<DesignResult | null>(null);
  const [VOICE_ON, setVoiceOn] = useState(false);
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c) => setVoiceOn(!!c.voice))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("pid") || params.get("PID") || params.get("rid");
    const sid = crypto.randomUUID();
    setPid(p);
    initTracker(sid, p);
    track("meta", "session_start", null, {
      ua: navigator.userAgent,
      w: window.innerWidth,
      h: window.innerHeight,
      ref: document.referrer,
      params: Object.fromEntries(params.entries()),
    });
  }, []);

  useEffect(() => {
    track("meta", "stage", stage);
    window.scrollTo({ top: 0 });
  }, [stage]);

  function doneS1(a: Stage1Answers) {
    const signals = computeSignals(a);
    const cs = conjointStats(a);
    signals.importance = Object.fromEntries(cs.attrs.map((x) => [x.id, x.importance]));
    signals.idealSite = cs.ideal;
    const t = tailorBlocks(signals);
    const intro = pickIntro(signals);
    setS1(a);
    setSig(signals);
    setTailored({ ...t, intro });
    track("s1", "stage1_complete", null, { answers: a, signals });
    flush();
    setStage("s2");
  }

  function doneS2(sum: Stage2Summary) {
    setS2sum(sum);
    const b = buildBrief(s1!, sig!, sum);
    setBrief(b);
    flush();
    setStage("s3");
  }

  function doneS3(t: { role: "agent" | "user"; text: string; t: number }[]) {
    setTurns(t);
    setStage("s4");
  }

  function doneS4(r: DesignResult) {
    setDesignResult(r);
    const url = process.env.NEXT_PUBLIC_COMPLETE_URL;
    if (url) {
      window.location.href = url.replace("{pid}", encodeURIComponent(pid || ""));
      return;
    }
    setStage("report");
  }

  const researcherNotes = turns.map((t) => `${t.role === "agent" ? "Dana" : "Resident"}: ${t.text}`).join("\n").slice(-4000);

  return (
    <main className={stage === "s2" || stage === "report" ? "wide" : stage === "s4" ? "widest" : ""}>
      {stage === "intro" && (
        <div className="card intro">
          <p className="eyebrow">Research study</p>
          <h1>Your views on a proposed data center in Pointe Coupee</h1>
          <p>
            This study has four short parts and takes about 15 minutes. First, some questions about you and your views. Then you&apos;ll read
            a proposal and tell us what you make of it. Then two short {VOICE_ON ? "spoken" : "chat"} conversations with AIs: one about what you think of the plan, and one where you rework it.
          </p>
          <p className="muted">
            Your answers are anonymous and used for research only. The proposal you will read is hypothetical: it is not a real plan, and it is set in Pointe Coupee only to make it feel concrete. {VOICE_ON ? "The last part uses your microphone if you agree; you can type instead." : ""}
          </p>
          <button
            className="primary big"
            onClick={() => {
              track("meta", "consent", null, { agreed: true });
              setStage("s1");
            }}
          >
            I agree, start
          </button>
        </div>
      )}
      {stage === "s1" && <Stage1 onDone={doneS1} />}
      {stage === "s2" && tailored && <Stage2 blocks={tailored.blocks} scores={tailored.scores} intro={tailored.intro} onDone={doneS2} />}
      {stage === "s3" && <Stage3 brief={brief} onDone={doneS3} />}
      {stage === "s4" && <Stage4 brief={brief} researcherNotes={researcherNotes} onDone={doneS4} />}
      {stage === "report" && s1 && sig && <Report s1={s1} sig={sig} s2={s2sum} turns={turns} brief={brief} design={designResult} />}
    </main>
  );
}
