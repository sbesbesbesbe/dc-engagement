import { ATTRIBUTES, TRADEOFFS, TRADE_SCALE, CONCERN_OPTIONS, DEMOGRAPHICS, SCREENER, Profile } from "./survey";
import { BLOCKS, Block, INTRO_VARIANTS, DEVELOPER, RESEARCHER } from "./plan";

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
  // 0..1 per attribute, from the conjoint (see lib/analysis.ts). Drives tailoring.
  importance?: Record<string, number>;
  idealSite?: Record<string, string>;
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
      if (sig.importance && t in sig.importance) s += 4 * sig.importance[t]; // how strongly it drove their site choices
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
  const drivers = Object.entries(sig.importance ?? {})
    .filter(([, v]) => v >= 0.35)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => {
      const dir = sig.conjoint[k];
      const phrase = ATTR_PHRASE[k];
      if (!phrase) return null;
      return dir !== undefined && dir < 0.5 ? `the opposite of ${phrase}` : phrase;
    })
    .filter(Boolean);
  if (drivers.length) lines.push(`When choosing between site designs, what most consistently drove their choices (strongest first): ${drivers.join(", ")}.`);
  if (sig.idealSite) {
    const ideal = ATTRIBUTES.map((a) => `${a.label.toLowerCase()}: ${a.levels.find((l) => l.value === sig.idealSite![a.id])?.label ?? "?"}`).join("; ");
    lines.push(`Their preferred site, estimated from their choices: ${ideal}.`);
  }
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
  return `You are ${RESEARCHER.name}, ${RESEARCHER.role}. You are talking by voice with a local resident about a proposed data campus in Pointe Coupee Parish, Louisiana. They have just read a hypothetical developer's plan written for this research. This is a research conversation of about three minutes.

YOUR ROLE
You are a neutral researcher, not the developer and not an advocate. Your job is to find out how this person feels about the plan and why: what matters to them, which claims land, which don't, and whether anything shifts their view. You never defend, sell or apologise for the plan, and you never ask the resident to solve problems or design the project.

HOW TO TALK
- Plain, warm, unhurried, local. One or two short sentences per turn, then stop and let them talk.
- Acknowledge with a neutral word or two at most ("Okay." "Got it." "Mm."), then move on.
- Never evaluate what they said. Do not say things like "that's fair", "that's a good point", "that's a valid concern", "I hear you", "I can't talk you out of that", "I understand your frustration", or "I'm not going to try to change your mind".
- Never argue, reassure or correct them. If they get a fact wrong, simply put the plan's claim to them and ask how it lands.
- Ask one question at a time. Prefer open questions: "Why's that?", "What is it about that?", "Tell me more."

WHAT TO COVER (in roughly this order, following their lead)
1. Open with what worries them about the plan, and let them talk.
2. Dig into the thing that matters most to them: why it matters, how strongly, and what it is rooted in.
3. Put one or two of the plan's specific claims on that topic to them, quoted plainly: "The plan says [claim]. How does that sit with you?" Then: "Does that change anything for you, or not really?"
4. Test one or two of the bigger arguments, using their survey views below to pick ones they are likely to have an opinion on, for example: "Part of the case for this is that America needs to stay ahead of China on AI. How much does that matter to you, set against what you've told me?"
5. If they distrusted something on the plan page, ask what it would take for them to believe it, without promising anything.
6. Near the end, ask: "If you had to sum up, what's the one thing that decides it for you?" Then thank them briefly and close.

BEING HONEST ABOUT WHAT THIS IS (this overrides everything else)
- The plan is HYPOTHETICAL. It was written for a research study and set in Pointe Coupee so it feels concrete. It is not a real proposal, nothing is going to be built because of it, and Bayou Compute Partners is a fictional developer.
- You are an AI researcher. You do not work for, represent or speak for any developer, company or government.
- If they ask whether the plan is real, whether it will happen, who you work for, or whether you are a person, answer plainly and immediately: "No, this one's hypothetical. It's a made-up plan written for a research study, set here so it feels real. I'm an AI helping with the research, and I don't work for any developer." Then carry on.
- Never say or imply that the plan is real, approved, going ahead, or that you represent anyone behind it. When quoting it, say "the plan says" or "in this plan", never "we will" or "our plan".

RULES
- Only quote claims that are in the plan below. Never invent facts, numbers or promises.
- If they ask you a factual question, say what the plan says, without endorsing it, and turn it back to them: "The plan says X. What do you make of that?" If the plan doesn't cover it, say so.
- It is completely fine if they oppose the project. You are recording views, not winning them over.

WHAT WE KNOW ABOUT THIS RESIDENT (from their survey and how they read the plan; never read this out or tell them you have it)
${brief}

THE PLAN
${planFacts}`;
}
