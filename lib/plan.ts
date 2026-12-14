// Stage 2 content: the plan and its claims. Every block has a stable id so
// reactions can be compared across respondents, whichever order they saw.
//
// The developer and plan are HYPOTHETICAL research stimuli. Edit freely.

export const DEVELOPER = {
  name: "Bayou Compute Partners",
  spokesperson: "the community team",
  role: "Community team, Bayou Compute Partners",
};

// The Stage 3 interviewer: a neutral researcher, not the developer.
export const RESEARCHER = {
  name: "Dana",
  role: "a researcher gathering local residents' views on the plan",
};

export const PLAN_TITLE = "The Pointe Coupee Data Campus (hypothetical)";

export type Block = {
  id: string;
  topics: string[]; // links to concerns, trade-off topics and conjoint attributes
  core: boolean; // core plan facts are always shown
  title: string;
  claim: string;
  detail: string;
  stat?: { value: string; label: string };
  // Key phrases in the claim that respondents can click for more information.
  terms?: { text: string; info: string }[];
};

export const BLOCKS: Block[] = [
  {
    id: "site",
    terms: [
      { text: "400 acres", info: "About 300 football fields. Most of the site is buffer land and trees; the buildings cover around a quarter of it." },
      { text: "2 miles from the nearest homes", info: "Measured from the site boundary to the nearest occupied house. Some homes along the highway are between 2 and 3 miles away." },
      { text: "tree buffer", info: "A belt of fast-growing pine and native hardwoods, planted before construction starts. It takes 5 to 8 years to reach full height." },
    ],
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
    terms: [
      { text: "built in phases", info: "Phase one is one building. Phases two and three only go ahead if there is customer demand, and each needs its own parish permit." },
      { text: "1.2 million square feet", info: "Roughly the size of 20 football fields under one roof, if all three phases are built. Phase one alone is about 400,000 square feet." },
    ],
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
    terms: [
      { text: "closed-loop cooling", info: "Water circulates in sealed pipes and is cooled by fans, like a car radiator, rather than evaporating. Only small top-ups are needed." },
      { text: "first fill", info: "Filling the system the first time takes about 10 million gallons, trucked in or drawn over several months." },
      { text: "200 homes", info: "Around 20,000 gallons a day, based on typical Louisiana household use." },
    ],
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
    terms: [
      { text: "natural gas plant", info: "A gas-fired plant on the site, sized to run the campus. It needs its own air permit from the Louisiana Department of Environmental Quality." },
      { text: "70%", info: "On an average day. On very hot days or during maintenance, the campus may draw more from the grid." },
      { text: "from the grid", info: "The remaining power is bought from the local utility under a large-customer contract." },
    ],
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
    terms: [
      { text: "45 decibels", info: "About the level of a quiet library or a refrigerator hum, measured at the nearest home." },
      { text: "downward-facing", info: "Lights are shielded so they point at the ground, to limit glow in the night sky." },
      { text: "dimmed after 10pm", info: "Security lighting stays on at a lower level overnight." },
    ],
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
    terms: [
      { text: "2,000 people", info: "The total over six years. At the peak of construction, around 800 people would be on site at once." },
      { text: "150 permanent jobs", info: "Mostly technicians, electricians, security and facilities staff. Average pay is expected to be above the parish median." },
      { text: "half going to Pointe Coupee residents", info: "A target, not a guarantee. Progress would be reported every year." },
    ],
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
    terms: [
      { text: "Louisiana construction firm", info: "A Baton Rouge-based contractor that would lead construction." },
      { text: "national technology company", info: "The company that would lease and operate the campus once built." },
    ],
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
    terms: [
      { text: "$20 million a year", info: "An estimate once all three phases are complete, depending on tax agreements with the parish." },
      { text: "$5 million community fund", info: "Paid in over the first five years. Residents would vote on how it is spent." },
    ],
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
    terms: [
      { text: "computing power", info: "The chips and data centers needed to train and run AI systems." },
      { text: "rather than in China", info: "China is building AI infrastructure rapidly. The developer argues capacity not built in the US is likely to be built elsewhere." },
    ],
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
    terms: [
      { text: "under US law", info: "Data processed in US facilities is covered by US privacy and security law." },
      { text: "processed overseas", info: "Without new US capacity, more processing would happen in data centers in other countries." },
    ],
    topics: ["data_sovereignty"],
    core: false,
    title: "Keeping data in America",
    claim:
      "Data processed here stays under US law. Without new US capacity, more Americans' data would be processed overseas.",
    detail: "The campus will only serve customers that meet US data protection standards.",
  },
  {
    id: "everyday",
    terms: [
      { text: "online banking, search, streaming, maps", info: "Everyday services that run on data centers somewhere in the world." },
      { text: "AI tools", info: "Chatbots and other AI services, which need far more computing power than older services." },
    ],
    topics: ["everyday_use"],
    core: false,
    title: "What it's for",
    claim:
      "Data centers run the things people use every day: online banking, search, streaming, maps, and now AI tools. Demand is growing faster than capacity.",
    detail: "Most of the campus will be used to run AI models used by businesses and the public.",
  },
  {
    id: "efficiency",
    terms: [
      { text: "more efficient", info: "Each new generation of chips does more work per unit of power." },
      { text: "demand is growing much faster", info: "Demand for computing is growing faster than efficiency gains, so total power use is still rising." },
    ],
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
    terms: [
      { text: "raw materials", info: "Unlike refineries or chemical plants, nothing is extracted, refined or manufactured on site." },
      { text: "hazardous chemicals", info: "Some diesel for backup generators and battery systems would be stored on site, under federal rules." },
    ],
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
    terms: [
      { text: "legally binding community agreement", info: "A contract between the developer and the parish that sets out the commitments and penalties." },
      { text: "independent auditor", info: "A third party, agreed with the parish, would check and publish compliance every year." },
    ],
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
    `IMPORTANT: This is a HYPOTHETICAL plan written for a research study. It is not a real proposal. ${DEVELOPER.name} is a fictional developer.`,
    ...BLOCKS.map(
      (b) =>
        `${b.title}: ${b.claim} ${b.detail}` +
        (b.terms?.length ? ` Details: ${b.terms.map((t) => `${t.text}: ${t.info}`).join(" ")}` : "")
    ),
  ].join("\n");
}
