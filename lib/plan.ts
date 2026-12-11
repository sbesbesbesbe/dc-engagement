// Stage 2 content: the plan and its claims. Every block has a stable id so
// reactions can be compared across respondents, whichever order they saw.
//
// The developer and plan are HYPOTHETICAL research stimuli. Edit freely.

export const DEVELOPER = {
  name: "Bayou Compute Partners",
  spokesperson: "Dana Fontenot",
  role: "Community Liaison, Bayou Compute Partners",
};

export const PLAN_TITLE = "The Pointe Coupee Data Campus";

export type Block = {
  id: string;
  topics: string[]; // links to concerns, trade-off topics and conjoint attributes
  core: boolean; // core plan facts are always shown
  title: string;
  claim: string;
  detail: string;
  stat?: { value: string; label: string };
};

export const BLOCKS: Block[] = [
  {
    id: "site",
    topics: ["looks", "distance", "visibility", "size", "design", "property"],
    core: true,
    title: "Where it will be",
    claim:
      "The campus will sit on 400 acres of former farmland, about 2 miles from the nearest homes, behind a planted tree buffer at least 300 feet deep.",
    detail:
      "Most residents will only see it when driving out of town on the highway. Buildings will be finished in muted green and brown, and no building will be taller than a three-storey house.",
    stat: { value: "2 miles", label: "to the nearest homes" },
  },
  {
    id: "size",
    topics: ["size", "looks"],
    core: true,
    title: "How big it is",
    claim:
      "Three single-storey buildings will be built in phases over six years, totalling about 1.2 million square feet.",
    detail:
      "Phase one is one building. The second and third are only built if demand is there. Each phase needs its own parish permit.",
  },
  {
    id: "water",
    topics: ["water", "environment"],
    core: true,
    title: "Water",
    claim:
      "The campus uses closed-loop cooling, recycling the same water. After the first fill, it will use about as much water as 200 homes.",
    detail:
      "No water will be drawn from the Mississippi or False River. Water use will be published monthly on a public dashboard.",
    stat: { value: "~200 homes", label: "equivalent water use" },
  },
  {
    id: "power",
    topics: ["energy", "environment"],
    core: true,
    title: "Power",
    claim:
      "The campus will build its own natural gas plant and solar farm, covering about 70% of its needs. The rest will come from the grid.",
    detail:
      "The developer will pay for any grid upgrades needed to connect, so the cost is not passed to local households. Over time the aim is to cover all needs on site.",
    stat: { value: "70%", label: "of power generated on site" },
  },
  {
    id: "noise_light",
    topics: ["noise", "lighting"],
    core: true,
    title: "Noise and light",
    claim:
      "Cooling equipment will be enclosed so that noise at the nearest home stays below 45 decibels, about the level of a quiet library. Lighting will be downward-facing and dimmed after 10pm.",
    detail:
      "Independent noise monitors will be placed at the site boundary and at the nearest homes, with readings published online.",
    stat: { value: "45 dB", label: "maximum at nearest home" },
  },
  {
    id: "jobs",
    topics: ["jobs", "perm_jobs", "temp_jobs"],
    core: true,
    title: "Jobs",
    claim:
      "About 2,000 people will work on construction over six years, and around 150 permanent jobs will run the campus, with a target of half going to Pointe Coupee residents.",
    detail:
      "Permanent roles include technicians, electricians, security and facilities staff. A training programme will run with the local community college.",
    stat: { value: "150", label: "permanent jobs" },
  },
  {
    id: "developer",
    topics: ["developer", "outsiders", "trust"],
    core: true,
    title: "Who is building it",
    claim:
      "Bayou Compute Partners is a partnership between a Louisiana construction firm and a national technology company, which will operate the campus.",
    detail:
      "Local subcontractors will be given first refusal on construction packages under $5 million.",
  },
  {
    id: "community",
    topics: ["outsiders", "property", "jobs", "construction"],
    core: false,
    title: "Community commitments",
    claim:
      "The campus is expected to pay over $20 million a year in parish taxes once complete, alongside a $5 million community fund decided by local residents.",
    detail:
      "Construction traffic will use a dedicated access road off the highway, not residential streets.",
  },
  {
    id: "china",
    topics: ["china"],
    core: false,
    title: "Why it matters for America",
    claim:
      "Whoever builds the computing power leads in AI. Projects like this keep that capacity in America rather than in China.",
    detail:
      "The US and China are both racing to build AI infrastructure. Every campus built here is one that is not built abroad.",
  },
  {
    id: "data_home",
    topics: ["data_sovereignty"],
    core: false,
    title: "Keeping data in America",
    claim:
      "Data processed here stays under US law. Without new US capacity, more Americans' data would be processed overseas.",
    detail: "The campus will only serve customers that meet US data protection standards.",
  },
  {
    id: "everyday",
    topics: ["everyday_use"],
    core: false,
    title: "What it's for",
    claim:
      "Data centers run the things people use every day: online banking, search, streaming, maps, and now AI tools. Demand is growing faster than capacity.",
    detail: "Most of the campus will be used to run AI models used by businesses and the public.",
  },
  {
    id: "efficiency",
    topics: ["efficiency", "remote_sites"],
    core: false,
    title: "Won't they just get smaller?",
    claim:
      "Chips are getting more efficient, but demand is growing much faster. Efficiency gains are why the campus needs less water and power per task than older sites, not a reason it won't be needed.",
    detail:
      "Ideas like underwater or space-based data centers have been trialled, but they cannot yet be built at this scale or maintained easily.",
  },
  {
    id: "cleaner",
    topics: ["extraction", "environment"],
    core: false,
    title: "A different kind of industry",
    claim:
      "Unlike refineries or chemical plants, a data center does not process raw materials, store hazardous chemicals or discharge into rivers.",
    detail:
      "The on-site gas plant will meet federal emissions standards, and the developer has committed to adding battery storage and more solar over time.",
  },
  {
    id: "oversight",
    topics: ["trust"],
    core: false,
    title: "Holding us to it",
    claim:
      "Every commitment on this page will be written into a legally binding community agreement with the parish, monitored by an independent auditor.",
    detail: "If commitments on water, noise or local hiring are missed, the developer pays penalties into the community fund.",
  },
];

export const INTRO_VARIANTS: Record<string, { headline: string; sub: string }> = {
  national: {
    headline: "Building America's AI future in Pointe Coupee",
    sub: "A new data campus that keeps America's computing power, and its data, at home.",
  },
  local: {
    headline: "A data campus designed around Pointe Coupee",
    sub: "Here is what we plan to build, where, and how we will limit the impact on the people who live here.",
  },
  plain: {
    headline: "Plans for a data campus in Pointe Coupee",
    sub: "What we plan to build, why, and what it means for the parish.",
  },
};

export function planFactsText() {
  return [
    `Developer: ${DEVELOPER.name} (hypothetical, for research). Spokesperson: ${DEVELOPER.spokesperson}.`,
    ...BLOCKS.map((b) => `${b.title}: ${b.claim} ${b.detail}`),
  ].join("\n");
}
