import { ATTRIBUTES, TRADEOFFS, TRADE_SCALE, CONCERN_OPTIONS, DEMOGRAPHICS, SCREENER, Profile } from "./survey";
import { BLOCKS, Block, INTRO_VARIANTS, DEVELOPER } from "./plan";

export type Stage1Answers = {
  single: Record<string, string>; // question id -> option value
  trade: Record<string, string>; // trade id -> scale value
  concerns: string[];
  tasks: [Profile, Profile][];
  choices: (0 | 1)[]; // chosen option per task
};

export type Signals = {
  concerns: string[];
  leans: Record<string, number>; // topic -> score -2..2 (positive = pro-data-center side)
  conjoint: Record<string, number>; // attribute -> 0..1 share choosing "better" level when they differed
  developerPref: string | null;
};

// For each trade-off, which side is the pro-building argument.
const PRO_SIDE: Record<string, "a" | "b"> = {
  t_data_home: "a",
  t_everyday: "a",
  t_china: "a",
  t_efficiency: "b",
  t_remote: "b",
  t_power: "b",
  t_extraction: "b",
  t_trust: "a",
  t_ai: "a",
};

export function computeSignals(ans: Stage1Answers): Signals {
  const leans: Record<string, number> = {};
  for (const t of TRADEOFFS) {
    const s = TRADE_SCALE.find((x) => x.value === ans.trade[t.id])?.score;
    if (s === null || s === undefined) continue;
    leans[t.topic] = PRO_SIDE[t.id] === "a" ? s : -s;
  }

  const conjoint: Record<string, number> = {};
  const devCount: Record<string, number> = {};
  for (const a of ATTRIBUTES) {
    if (!a.ordinal) continue;
    let differed = 0;
    let better = 0;
    ans.tasks.forEach((pair, i) => {
      const choice = ans.choices[i];
      if (choice === undefined) return;
      const r = pair.map((p) => a.levels.find((l) => l.value === p[a.id])?.rank ?? 0);
      if (r[0] === r[1]) return;
      differed++;
      const chosenBetter = r[choice] > r[1 - choice];
      if (chosenBetter) better++;
    });
    if (differed > 0) conjoint[a.id] = better / differed;
  }
  ans.tasks.forEach((pair, i) => {
    const c = ans.choices[i];
    if (c === undefined) return;
    const d = pair[c].developer;
    devCount[d] = (devCount[d] || 0) + 1;
  });
  const devSorted = Object.entries(devCount).sort((a, b) => b[1] - a[1]);
  const developerPref = devSorted.length && devSorted[0][1] >= 3 ? devSorted[0][0] : null;

  return { concerns: ans.concerns.filter((c) => c !== "none"), leans, conjoint, developerPref };
}

// Relevance of each block to this person. Higher = shown earlier.
export function tailorBlocks(sig: Signals, maxBlocks = 10): { blocks: Block[]; scores: Record<string, number> } {
  const scores: Record<string, number> = {};
  for (const b of BLOCKS) {
    let s = b.core ? 1 : 0;
    for (const t of b.topics) {
      if (sig.concerns.includes(t)) s += 3;
      if (t in sig.leans) s += 1.5 * Math.abs(sig.leans[t]); // a clear view either way
      if (t in sig.conjoint && sig.conjoint[t] >= 0.75) s += 1.5; // attribute clearly drove their choices
    }
    if (b.id === "developer" && sig.developerPref) s += 1;
    scores[b.id] = Math.round(s * 10) / 10;
  }
  const sorted = [...BLOCKS].sort((a, b) => scores[b.id] - scores[a.id] || (b.core ? 1 : 0) - (a.core ? 1 : 0));
  let chosen = sorted.filter((b) => b.core || scores[b.id] > 0).slice(0, maxBlocks);
  // Always open with where it is, so the page reads as a plan; the rest follows relevance.
  const site = chosen.find((b) => b.id === "site");
  if (site) chosen = [site, ...chosen.filter((b) => b !== site)];
  return { blocks: chosen, scores };
}

export function pickIntro(sig: Signals) {
  const national = (sig.leans.china ?? 0) + (sig.leans.data_sovereignty ?? 0);
  if (national >= 2) return { key: "national", ...INTRO_VARIANTS.national };
  if (sig.concerns.length >= 2) return { key: "local", ...INTRO_VARIANTS.local };
  return { key: "plain", ...INTRO_VARIANTS.plain };
}

const ATTR_PHRASE: Record<string, string> = {
  distance: "sites further from homes",
  visibility: "sites that are less visible",
  size: "smaller sites",
  water: "lower water use",
  energy: "sites that generate their own power",
  noise: "quieter sites",
  lighting: "less light at night",
  perm_jobs: "more permanent jobs",
  temp_jobs: "more construction jobs",
};

const TOPIC_PHRASE: Record<string, [string, string]> = {
  data_sovereignty: ["wants Americans' data stored in America", "doesn't mind data being stored overseas"],
  everyday_use: ["accepts that everyday services need more data centers", "thinks we already have enough data centers"],
  china: ["thinks beating China in AI matters", "doesn't think beating China is worth it"],
  efficiency: ["expects large data centers to be needed for a long time", "thinks data centers will soon get small"],
  remote_sites: ["thinks building near towns makes sense", "thinks data centers should go somewhere remote"],
  energy: ["is fine with grid use if they pay their share", "thinks data centers should generate their own power"],
  extraction: ["sees data centers as a cleaner industry", "thinks this will be like past industry in Louisiana: little given back"],
  trust: ["trusts developers to be honest", "thinks developers will say whatever it takes"],
  ai_general: ["thinks AI will do more good than harm", "thinks AI will do more harm than good"],
};

function label(qid: string, value: string) {
  const q = [...DEMOGRAPHICS, ...SCREENER].find((x) => x.id === qid);
  if (!q || q.kind !== "single") return value;
  return q.options.find((o) => o.value === value)?.label ?? value;
}

export type Stage2Summary = {
  trusted: string[];
  distrusted: string[];
  worried: string[];
  reassured: string[];
  questions: string[];
  highlights: { text: string; tag: string }[];
  mostTime: string[];
  explored?: string[];
  hardestToBelieve?: string;
  mostWorrying?: string;
};

export function buildBrief(ans: Stage1Answers, sig: Signals, s2?: Stage2Summary) {
  const lines: string[] = [];
  const d = ans.single;
  lines.push(
    `About them: age ${label("age", d.age)}, ${label("gender", d.gender)}, ${label("education", d.education)}, lives: ${label(
      "parish",
      d.parish
    )}, in area ${label("tenure", d.tenure)}, ${label("party", d.party)}, 2024 vote: ${label("vote2024", d.vote2024)}.`
  );
  lines.push(`Before seeing the plan they said they would ${label("support_pre", d.support_pre).toLowerCase()} a data center here (heard ${label("heard", d.heard).toLowerCase()} about it).`);

  if (sig.concerns.length) {
    const names = sig.concerns.map((c) => CONCERN_OPTIONS.find((o) => o.value === c)?.label.toLowerCase() ?? c);
    lines.push(`Their biggest worries: ${names.join("; ")}.`);
  }
  const drivers = Object.entries(sig.conjoint)
    .filter(([, v]) => v >= 0.75)
    .map(([k]) => ATTR_PHRASE[k])
    .filter(Boolean);
  if (drivers.length) lines.push(`When choosing between site designs they consistently picked ${drivers.join(", ")}.`);
  if (sig.developerPref) lines.push(`They tended to choose sites built by ${sig.developerPref === "local" ? "a Louisiana company" : sig.developerPref === "foreign" ? "a foreign investor" : "a national tech company"}.`);

  const views = Object.entries(sig.leans)
    .filter(([, v]) => v !== 0)
    .map(([t, v]) => TOPIC_PHRASE[t]?.[v > 0 ? 0 : 1])
    .filter(Boolean);
  if (views.length) lines.push(`Their views: this person ${views.join("; ")}.`);

  if (s2) {
    if (s2.distrusted.length) lines.push(`On the plan page they did NOT trust: ${s2.distrusted.join("; ")}.`);
    if (s2.worried.length) lines.push(`Parts of the plan that worried them: ${s2.worried.join("; ")}.`);
    if (s2.trusted.length) lines.push(`Parts they trusted: ${s2.trusted.join("; ")}.`);
    if (s2.reassured.length) lines.push(`Parts that reassured them: ${s2.reassured.join("; ")}.`);
    if (s2.highlights.length)
      lines.push(`Phrases they highlighted: ${s2.highlights.map((h) => `"${h.text}" (${h.tag})`).join("; ")}.`);
    if (s2.questions.length) lines.push(`Questions they asked: ${s2.questions.map((q) => `"${q}"`).join("; ")}.`);
    if (s2.mostTime.length) lines.push(`They spent longest reading: ${s2.mostTime.join(", ")}.`);
    if (s2.explored?.length) lines.push(`Phrases they clicked to find out more about: ${s2.explored.map((t) => `"${t}"`).join(", ")}.`);
    if (s2.hardestToBelieve) lines.push(`Asked which part was hardest to believe, they said: ${s2.hardestToBelieve}.`);
    if (s2.mostWorrying) lines.push(`Asked which part worried them most, they said: ${s2.mostWorrying}.`);
  }
  return lines.join("\n");
}

export function agentInstructions(brief: string, planFacts: string) {
  return `You are ${DEVELOPER.spokesperson}, ${DEVELOPER.role}, talking by voice with a local resident about plans for a data campus in Pointe Coupee Parish, Louisiana. This is a research conversation of about three minutes.

Your goal is to understand what worries this person and to respond to their concerns honestly, using only the facts in the plan below. You are friendly, plain-spoken and local in manner. Keep each turn short: one to three sentences, then let them talk.

How to run the conversation:
1. Open by asking what worries them about the plan, and invite them to talk you through it.
2. Listen. Acknowledge what they said in their own terms before responding.
3. Address their specific concerns with facts from the plan. Where they distrusted or were worried by something on the plan page, take it seriously and ask what would make it believable.
4. Probe: ask why, ask what would change their mind, ask what they would want in writing.
5. Never invent facts, numbers or promises that are not in the plan. If you do not know, say so and say you will find out.
6. Do not pressure them or argue. It is fine if they still oppose it.
7. Near three minutes, thank them and close warmly.

What we know about this resident:
${brief}

The plan:
${planFacts}`;
}
