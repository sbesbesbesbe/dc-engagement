import { ATTRIBUTES, Profile, levelLabel } from "./survey";
import { Stage1Answers } from "./profile";

// Individual-level conjoint read. With 8 partial-profile pairs per person this is indicative
// only: it shows which attributes consistently tracked their choices, not
// precise utilities. Attributes that rarely differed get shrunk towards zero.

export type AttrStat = {
  id: string;
  label: string;
  importance: number; // 0..1, consistency with which the attribute tracked their choices
  preferred: string | null; // level label with the highest win rate
  levels: { label: string; shown: number; chosen: number; winRate: number | null }[];
};

export function conjointStats(a: Stage1Answers): { attrs: AttrStat[]; ideal: Profile } {
  const ideal: Profile = {};
  const attrs: AttrStat[] = ATTRIBUTES.map((attr) => {
    const levels = attr.levels.map((l) => ({ value: l.value, label: l.label, shown: 0, chosen: 0, winRate: null as number | null }));
    a.tasks.forEach((pair, i) => {
      const c = a.choices[i];
      if (c === undefined) return;
      if (pair[0][attr.id] === pair[1][attr.id]) return; // no information when both options match
      pair.forEach((p, j) => {
        const lv = levels.find((l) => l.value === p[attr.id]);
        if (!lv) return;
        lv.shown++;
        if (j === c) lv.chosen++;
      });
    });
    levels.forEach((l) => (l.winRate = l.shown ? l.chosen / l.shown : null));
    const rated = levels.filter((l) => l.winRate !== null);
    let importance = 0;
    let bestValue: string | null = null;
    if (attr.ordinal) {
      // Of the tasks where the two options differed on this attribute, how often
      // did they pick the option with the "better" level? Consistency in either
      // direction counts, shrunk towards zero when there are few such tasks.
      let differed = 0;
      let better = 0;
      a.tasks.forEach((pair, i) => {
        const c = a.choices[i];
        if (c === undefined) return;
        const r = pair.map((p) => attr.levels.find((l) => l.value === p[attr.id])?.rank ?? 0);
        if (r[0] === r[1]) return;
        differed++;
        if (r[c] > r[1 - c]) better++;
      });
      if (differed) {
        const share = better / differed;
        importance = Math.abs(2 * share - 1) * (differed / (differed + 2));
        const ranks = attr.levels.map((l) => l.rank);
        const target = share > 0.5 ? Math.max(...ranks) : share < 0.5 ? Math.min(...ranks) : null;
        if (target !== null) bestValue = attr.levels.find((l) => l.rank === target)!.value;
      }
    } else if (rated.length >= 2) {
      const n = rated.reduce((acc, l) => acc + l.shown, 0) / 2;
      const spread = Math.max(...rated.map((l) => l.winRate!)) - Math.min(...rated.map((l) => l.winRate!));
      importance = spread * (n / (n + 4)); // nominal attributes are noisier, so shrink harder
    }
    if (!bestValue) {
      const best = [...rated].sort((x, y) => (y.winRate! - x.winRate!) || (y.shown - x.shown))[0];
      bestValue = best ? best.value : attr.levels[Math.floor(attr.levels.length / 2)].value;
    }
    ideal[attr.id] = bestValue;
    const best = levels.find((l) => l.value === bestValue);
    return {
      id: attr.id,
      label: attr.label,
      importance,
      preferred: best ? best.label : null,
      levels: levels.map(({ label, shown, chosen, winRate }) => ({ label, shown, chosen, winRate })),
    };
  });
  // Keep the ideal picture plausible, as the conjoint did.
  if (ideal.distance === "quarter_mile" && (ideal.visibility === "hidden" || ideal.visibility === "drive_out")) ideal.visibility = "main_road";
  if (ideal.distance === "ten_miles" && ideal.visibility === "from_homes") ideal.visibility = "drive_out";
  attrs.sort((x, y) => y.importance - x.importance);
  return { attrs, ideal };
}

export function chosenProfilesText(a: Stage1Answers) {
  return a.tasks
    .map((pair, i) => {
      const c = a.choices[i];
      const fmt = (p: Profile) => ATTRIBUTES.map((at) => `${at.label}: ${levelLabel(at.id, p[at.id])}`).join("; ");
      return `Task ${i + 1}. Chose ${c === 0 ? "A" : "B"}.\n  A: ${fmt(pair[0])}\n  B: ${fmt(pair[1])}`;
    })
    .join("\n");
}
