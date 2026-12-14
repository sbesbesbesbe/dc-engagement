// Stage 1 questionnaire: demographics, screener, conjoint, trade-offs, concerns.

export type Option = { value: string; label: string };
export type SingleQ = { id: string; kind: "single"; text: string; options: Option[]; note?: string };
export type MultiQ = { id: string; kind: "multi"; text: string; options: Option[]; max: number; exclusive?: string };
export type TradeQ = { id: string; kind: "trade"; text: string; a: string; b: string; topic: string };
export type Question = SingleQ | MultiQ | TradeQ;

const o = (...labels: string[]): Option[] =>
  labels.map((l) => ({ value: l.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), label: l }));

export const DEMOGRAPHICS: Question[] = [
  { id: "age", kind: "single", text: "How old are you?", options: o("18 to 29", "30 to 44", "45 to 64", "65 or older") },
  { id: "gender", kind: "single", text: "Which best describes you?", options: o("Man", "Woman", "Another way", "Prefer not to say") },
  {
    id: "education",
    kind: "single",
    text: "What is the highest level of education you have completed?",
    options: o("High school or less", "Some college or associate degree", "Bachelor's degree", "Postgraduate degree"),
  },
  {
    id: "parish",
    kind: "single",
    text: "Where do you live?",
    options: o("Pointe Coupee Parish", "A neighbouring parish", "Elsewhere in Louisiana", "Outside Louisiana"),
  },
  {
    id: "tenure",
    kind: "single",
    text: "How long have you lived in your local area?",
    options: o("Less than 2 years", "2 to 10 years", "More than 10 years", "All my life"),
  },
  {
    id: "party",
    kind: "single",
    text: "Generally speaking, do you think of yourself as a...",
    options: o("Republican", "Democrat", "Independent", "Something else"),
  },
  {
    id: "vote2024",
    kind: "single",
    text: "Who did you vote for in the 2024 presidential election?",
    options: o("Donald Trump", "Kamala Harris", "Someone else", "Did not vote"),
  },
];

export const SCREENER: Question[] = [
  {
    id: "heard",
    kind: "single",
    text: "How much, if anything, have you heard about plans to build a data center in Pointe Coupee Parish?",
    options: o("A lot", "A little", "Nothing at all"),
  },
  {
    id: "support_pre",
    kind: "single",
    text: "Based on what you know, would you support or oppose a large data center being built in Pointe Coupee Parish?",
    options: o("Strongly support", "Somewhat support", "Somewhat oppose", "Strongly oppose", "Don't know"),
  },
];

// ---------- Conjoint ----------

export type AttrLevel = { value: string; label: string; rank: number };
export type Attribute = {
  id: string;
  label: string;
  levels: AttrLevel[];
  // Higher rank = what we would expect most residents to prefer. Used only to
  // summarise each respondent's choices, never to shape what they see.
  ordinal: boolean;
};

export const ATTRIBUTES: Attribute[] = [
  {
    id: "distance",
    label: "Distance from nearest homes",
    ordinal: true,
    levels: [
      { value: "quarter_mile", label: "A quarter of a mile", rank: 0 },
      { value: "one_mile", label: "1 mile", rank: 1 },
      { value: "three_miles", label: "3 miles", rank: 2 },
      { value: "ten_miles", label: "10 miles", rank: 3 },
    ],
  },
  {
    id: "visibility",
    label: "Where you would see it",
    ordinal: true,
    levels: [
      { value: "from_homes", label: "From many homes and gardens nearby", rank: 0 },
      { value: "main_road", label: "From the main road through town", rank: 1 },
      { value: "drive_out", label: "Only if you drive out of town", rank: 2 },
      { value: "hidden", label: "Screened by trees, not visible from roads", rank: 3 },
    ],
  },
  {
    id: "size",
    label: "Size",
    ordinal: true,
    levels: [
      { value: "very_large", label: "Very large (about 20 football fields)", rank: 0 },
      { value: "medium", label: "Medium (about 5 football fields)", rank: 1 },
      { value: "small", label: "Small (about 1 football field)", rank: 2 },
    ],
  },
  {
    id: "design",
    label: "Design",
    ordinal: false,
    levels: [
      { value: "grey_box", label: "Plain grey warehouse", rank: 0 },
      { value: "landscaped", label: "Warehouse surrounded by trees and landscaping", rank: 1 },
      { value: "architect", label: "Modern, architect-designed building", rank: 1 },
    ],
  },
  {
    id: "water",
    label: "Water use the developer says it will need",
    ordinal: true,
    levels: [
      { value: "w10000", label: "As much as 10,000 homes", rank: 0 },
      { value: "w1000", label: "As much as 1,000 homes", rank: 1 },
      { value: "closed_loop", label: "Almost none (closed-loop cooling)", rank: 2 },
    ],
  },
  {
    id: "energy",
    label: "Where its power comes from",
    ordinal: true,
    levels: [
      { value: "grid_all", label: "All from the local power grid", rank: 0 },
      { value: "grid_part", label: "Partly the local grid, partly its own plant", rank: 1 },
      { value: "own", label: "Generates all its own power on site", rank: 2 },
    ],
  },
  {
    id: "noise",
    label: "Noise",
    ordinal: true,
    levels: [
      { value: "mile", label: "A hum some say is audible up to a mile away", rank: 0 },
      { value: "quarter", label: "Audible up to a quarter of a mile away", rank: 1 },
      { value: "quiet", label: "Not audible beyond the site fence", rank: 2 },
    ],
  },
  {
    id: "lighting",
    label: "Lighting at night",
    ordinal: true,
    levels: [
      { value: "bright", label: "Brightly lit all night", rank: 0 },
      { value: "minimal", label: "Minimal, downward-facing lighting", rank: 1 },
    ],
  },
  {
    id: "developer",
    label: "Who is building it",
    ordinal: false,
    levels: [
      { value: "local", label: "A Louisiana company", rank: 0 },
      { value: "national", label: "A large national tech company", rank: 0 },
      { value: "foreign", label: "A foreign investor", rank: 0 },
    ],
  },
  {
    id: "perm_jobs",
    label: "Permanent jobs",
    ordinal: true,
    levels: [
      { value: "j20", label: "20", rank: 0 },
      { value: "j100", label: "100", rank: 1 },
      { value: "j300", label: "300", rank: 2 },
    ],
  },
  {
    id: "temp_jobs",
    label: "Construction jobs (about 2 years)",
    ordinal: true,
    levels: [
      { value: "t200", label: "200", rank: 0 },
      { value: "t1000", label: "1,000", rank: 1 },
      { value: "t3000", label: "3,000", rank: 2 },
    ],
  },
];

// Partial-profile design: each pair differs on only N_VARY attributes and is
// identical on the rest. Fewer differences per pair means less reading, so we
// can ask more pairs (N_TASKS) and get a steadier read on each person. Which
// attributes vary is balanced across the pairs so each varies about equally often.
export const N_TASKS = 8;
export const N_VARY = 4;

export type Profile = Record<string, string>; // attribute id -> level value

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function plausible(p: Profile) {
  // A site a quarter of a mile from homes cannot be hidden from roads or only
  // visible when driving out of town; one 10 miles away is not visible from homes.
  if (p.distance === "quarter_mile" && (p.visibility === "hidden" || p.visibility === "drive_out")) p.visibility = pick(["from_homes", "main_road"]);
  if (p.distance === "ten_miles" && p.visibility === "from_homes") p.visibility = pick(["main_road", "drive_out", "hidden"]);
  return p;
}

function randomProfile(): Profile {
  const p: Profile = {};
  for (const a of ATTRIBUTES) p[a.id] = pick(a.levels).value;
  return plausible(p);
}

export function makeTasks(n = N_TASKS, vary = N_VARY): [Profile, Profile][] {
  const ids = ATTRIBUTES.map((a) => a.id);
  let pool: string[] = [];
  const tasks: [Profile, Profile][] = [];
  let guard = 0;
  while (tasks.length < n && guard++ < 500) {
    // Draw the attributes to vary from a balanced pool, without repeats in a pair.
    const chosen: string[] = [];
    while (chosen.length < vary) {
      if (!pool.length) pool = shuffle(ids);
      const i = pool.findIndex((id) => !chosen.includes(id));
      if (i < 0) {
        pool = shuffle(ids).concat(pool);
        continue;
      }
      chosen.push(pool.splice(i, 1)[0]);
    }
    const a = randomProfile();
    const b: Profile = { ...a };
    for (const id of chosen) {
      const levels = ATTRIBUTES.find((x) => x.id === id)!.levels.filter((l) => l.value !== a[id]);
      b[id] = pick(levels).value;
    }
    plausible(b);
    if (JSON.stringify(a) !== JSON.stringify(b)) tasks.push([a, b]);
  }
  return tasks;
}

export function levelLabel(attrId: string, value: string) {
  return ATTRIBUTES.find((a) => a.id === attrId)?.levels.find((l) => l.value === value)?.label ?? value;
}

// ---------- Trade-offs ----------

export const TRADEOFF_INTRO =
  "Which statement comes closer to your view, even if neither is exactly right? Tap one.";

export const TRADEOFFS: TradeQ[] = [
  {
    id: "t_data_home",
    kind: "trade",
    topic: "data_sovereignty",
    text: "Where data is stored",
    a: "I want Americans' data stored in data centers in America, even if that means building more of them here.",
    b: "I don't mind my data being stored overseas if it means fewer data centers need to be built in the US.",
  },
  {
    id: "t_everyday",
    kind: "trade",
    topic: "everyday_use",
    text: "Everyday use",
    a: "Things I use every day, like online banking, search and streaming, depend on data centers, so we need to build more.",
    b: "We already have enough data centers to run the things people use every day.",
  },
  {
    id: "t_china",
    kind: "trade",
    topic: "china",
    text: "The AI race",
    a: "It's important that America beats China in AI, even if that means building data centers in places like Pointe Coupee.",
    b: "Beating China on AI isn't worth building big data centers in communities like ours.",
  },
  {
    id: "t_efficiency",
    kind: "trade",
    topic: "efficiency",
    text: "The future of data centers",
    a: "Technology keeps getting more efficient, so soon data centers will be small and we won't need giant ones.",
    b: "Demand for computing keeps growing, so we'll need large data centers for the foreseeable future.",
  },
  {
    id: "t_remote",
    kind: "trade",
    topic: "remote_sites",
    text: "Where they should go",
    a: "Data centers should be built somewhere remote, like the desert, offshore or even under the sea, not near towns.",
    b: "It makes sense to build data centers near towns, where the power, roads and workers already are.",
  },
  {
    id: "t_power",
    kind: "trade",
    topic: "energy",
    text: "Power",
    a: "Data centers should have to generate their own power rather than draw from the local grid.",
    b: "It's fine for data centers to use the local grid, as long as they pay their fair share.",
  },
  {
    id: "t_extraction",
    kind: "trade",
    topic: "extraction",
    text: "Louisiana's experience",
    a: "Louisiana has hosted plenty of big industry and got little back; data centers will be the same.",
    b: "Data centers are a cleaner kind of industry than what Louisiana has hosted before.",
  },
  {
    id: "t_trust",
    kind: "trade",
    topic: "trust",
    text: "Trust",
    a: "I trust companies building data centers to be honest about their impact on the local area.",
    b: "Companies building data centers will say whatever it takes to get approval.",
  },
  {
    id: "t_ai",
    kind: "trade",
    topic: "ai_general",
    text: "AI",
    a: "AI will do more good than harm for people like me.",
    b: "AI will do more harm than good for people like me.",
  },
];

// Trade-offs are a direct pick of one statement. Score +1 (first) or -1 (second).
export const TRADE_SCALE: { value: string; label: string; score: number | null }[] = [
  { value: "a", label: "First statement", score: 1 },
  { value: "b", label: "Second statement", score: -1 },
  { value: "dk", label: "Neither / don't know", score: null },
];

// ---------- Concerns ----------

export const CONCERN_OPTIONS: Option[] = [
  { value: "water", label: "How much water it uses" },
  { value: "energy", label: "Strain on the local power grid" },
  { value: "noise", label: "Noise" },
  { value: "lighting", label: "Light at night" },
  { value: "looks", label: "How it looks and how close it is to homes" },
  { value: "construction", label: "Traffic and disruption during construction" },
  { value: "property", label: "Property values" },
  { value: "jobs", label: "Few jobs going to local people" },
  { value: "outsiders", label: "Profits going to companies from elsewhere" },
  { value: "environment", label: "Pollution and the environment" },
  { value: "trust", label: "Not being told the truth about it" },
  { value: "none", label: "None of these" },
];

export const CONCERNS: MultiQ = {
  id: "concerns",
  kind: "multi",
  text: "Which of these, if any, would worry you most about a data center being built near you? Pick up to three.",
  options: CONCERN_OPTIONS,
  max: 3,
  exclusive: "none",
};
