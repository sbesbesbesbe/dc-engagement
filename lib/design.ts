// Stage 4: the design session. The respondent and an AI planner rework the
// (hypothetical) plan within a points budget. Improvements cost points;
// downgrades give points back. Option "plan" is what the plan page described.

import { Profile } from "./survey";

export type Option = { id: string; label: string; detail: string; cost: number };
export type Lever = { id: string; label: string; plan: string; options: Option[] };

export const BUDGET = 10;

export const LEVERS: Lever[] = [
  {
    id: "distance",
    label: "Distance from homes",
    plan: "two",
    options: [
      { id: "one", label: "1 mile", detail: "Closer site, cheaper land and grid connection", cost: -2 },
      { id: "two", label: "2 miles", detail: "As in the plan", cost: 0 },
      { id: "five", label: "5 miles", detail: "Further out, longer roads and power lines", cost: 3 },
      { id: "ten", label: "10 miles", detail: "Remote site, much higher build cost", cost: 5 },
    ],
  },
  {
    id: "screening",
    label: "Screening",
    plan: "buffer",
    options: [
      { id: "buffer", label: "300ft tree buffer", detail: "As in the plan; seen from the highway", cost: 0 },
      { id: "berm", label: "Earth berm and deep woodland", detail: "Not visible from any road", cost: 2 },
    ],
  },
  {
    id: "size",
    label: "Size",
    plan: "phased",
    options: [
      { id: "phased", label: "Up to 3 buildings", detail: "As in the plan, phased over six years", cost: 0 },
      { id: "single", label: "One building only", detail: "Capped at a third of the size, for good", cost: 4 },
    ],
  },
  {
    id: "water",
    label: "Water",
    plan: "closed",
    options: [
      { id: "evap", label: "Evaporative cooling", detail: "Cheaper to run; water of about 2,000 homes", cost: -2 },
      { id: "closed", label: "Closed-loop cooling", detail: "As in the plan; water of about 200 homes", cost: 0 },
      { id: "air", label: "Air cooling", detail: "Almost no water, but more power and fans", cost: 3 },
    ],
  },
  {
    id: "power",
    label: "Power",
    plan: "mix",
    options: [
      { id: "grid", label: "Mostly from the grid", detail: "No on-site plant; heavy draw on the local grid", cost: -3 },
      { id: "mix", label: "70% own gas and solar", detail: "As in the plan", cost: 0 },
      { id: "own", label: "100% own solar and batteries", detail: "No grid draw, no gas plant", cost: 4 },
    ],
  },
  {
    id: "noise",
    label: "Noise at nearest home",
    plan: "45",
    options: [
      { id: "55", label: "55 decibels", detail: "Like a running dishwasher", cost: -2 },
      { id: "45", label: "45 decibels", detail: "As in the plan; a quiet library", cost: 0 },
      { id: "35", label: "35 decibels", detail: "Effectively inaudible", cost: 3 },
    ],
  },
  {
    id: "lighting",
    label: "Lighting",
    plan: "dimmed",
    options: [
      { id: "dimmed", label: "Dimmed after 10pm", detail: "As in the plan", cost: 0 },
      { id: "dark", label: "Dark-sky standard", detail: "Minimal lighting all night", cost: 1 },
    ],
  },
  {
    id: "jobs",
    label: "Local jobs",
    plan: "target",
    options: [
      { id: "target", label: "Target of half local", detail: "As in the plan; a target, not a guarantee", cost: 0 },
      { id: "guarantee", label: "100 local jobs guaranteed", detail: "Written into the agreement", cost: 3 },
    ],
  },
  {
    id: "fund",
    label: "Community fund",
    plan: "five",
    options: [
      { id: "none", label: "No fund", detail: "Taxes only", cost: -3 },
      { id: "five", label: "$5 million", detail: "As in the plan", cost: 0 },
      { id: "fifteen", label: "$15 million", detail: "Three times the plan", cost: 4 },
    ],
  },
  {
    id: "oversight",
    label: "Oversight",
    plan: "auditor",
    options: [
      { id: "standard", label: "Standard permits only", detail: "No community agreement", cost: -2 },
      { id: "auditor", label: "Binding agreement and auditor", detail: "As in the plan", cost: 0 },
      { id: "board", label: "Residents' board with a veto", detail: "Locals can block future expansion", cost: 2 },
    ],
  },
];

export type Design = Record<string, string>; // lever id -> option id

export const PLAN_DESIGN: Design = Object.fromEntries(LEVERS.map((l) => [l.id, l.plan]));

export function lever(id: string) {
  return LEVERS.find((l) => l.id === id);
}
export function option(leverId: string, optionId: string) {
  return lever(leverId)?.options.find((o) => o.id === optionId);
}

export function spent(d: Design) {
  return LEVERS.reduce((acc, l) => acc + (option(l.id, d[l.id])?.cost ?? 0), 0);
}
export function remaining(d: Design) {
  return BUDGET - spent(d);
}

// Validate a change; returns an error message or null.
export function checkChange(d: Design, leverId: string, optionId: string): string | null {
  const l = lever(leverId);
  if (!l) return `Unknown lever "${leverId}". Levers: ${LEVERS.map((x) => x.id).join(", ")}.`;
  const o = option(leverId, optionId);
  if (!o) return `Unknown option "${optionId}" for ${leverId}. Options: ${l.options.map((x) => x.id).join(", ")}.`;
  const next = { ...d, [leverId]: optionId };
  if (remaining(next) < 0) return `Not enough budget: that would leave ${remaining(next)} points. Something else would have to give.`;
  return null;
}

export function describeDesign(d: Design) {
  return LEVERS.map((l) => {
    const o = option(l.id, d[l.id])!;
    const changed = d[l.id] !== l.plan;
    return `${l.label}: ${o.label}${changed ? " (changed from the plan)" : ""}`;
  }).join("\n");
}

export function menuText() {
  return LEVERS.map(
    (l) =>
      `${l.id} (${l.label}): ` +
      l.options.map((o) => `${o.id} = ${o.label}, ${o.cost > 0 ? `costs ${o.cost}` : o.cost < 0 ? `gives back ${-o.cost}` : "no cost"}${o.id === l.plan ? " [plan]" : ""}`).join("; ")
  ).join("\n");
}

// Map the design onto the illustration's attributes.
export function designToProfile(d: Design): Profile {
  return {
    distance: d.distance === "one" ? "one_mile" : d.distance === "two" ? "two_miles" : d.distance === "five" ? "five_miles" : "ten_miles",
    visibility: d.screening === "berm" ? "hidden" : "drive_out",
    size: d.size === "single" ? "medium" : "very_large",
    design: "landscaped",
    water: d.water === "evap" ? "w1000" : d.water === "air" ? "closed_loop" : "w1000",
    energy: d.power === "grid" ? "grid_all" : d.power === "own" ? "own" : "grid_part",
    noise: d.noise === "55" ? "mile" : d.noise === "35" ? "quiet" : "quarter",
    lighting: d.lighting === "dark" ? "minimal" : "minimal",
    developer: "national",
    perm_jobs: "j100",
    temp_jobs: "t1000",
  };
}
