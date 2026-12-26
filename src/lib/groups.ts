/**
 * Supersets, tri-sets and giant sets: exercises done back to back, resting only after each round.
 * An exercise that is `linked` belongs with the one before it.
 */
type Linked = { linked?: boolean | null };

export function groupsOf<T extends Linked>(list: T[]): T[][] {
  const out: T[][] = [];
  for (const e of list) if (e.linked && out.length) out[out.length - 1].push(e); else out.push([e]);
  return out;
}
/** Back to one list. Whatever comes first in a group starts it. */
export const ungroup = <T extends Linked>(groups: T[][]): T[] => groups.flatMap((g) => g.map((e, i) => (!!e.linked === i > 0 ? e : { ...e, linked: i > 0 })));
export const groupName = (n: number) => (n === 2 ? "Superset" : n === 3 ? "Tri-set" : "Giant set");

/** Moves an exercise inside its group, or one on its own past its neighbour, whole groups included. Null when it can't. */
export function moveOne<T extends Linked>(list: T[], item: T, by: 1 | -1): T[] | null {
  const groups = groupsOf(list), g = groups.findIndex((x) => x.includes(item)), inside = groups[g]?.length > 1;
  const row: unknown[] = inside ? groups[g] : groups, at = inside ? groups[g].indexOf(item) : g;
  if (g < 0 || !row[at + by]) return null;
  [row[at], row[at + by]] = [row[at + by], row[at]];
  return ungroup(groups);
}
export function moveGroup<T extends Linked>(list: T[], first: T, by: 1 | -1): T[] | null {
  const groups = groupsOf(list), g = groups.findIndex((x) => x.includes(first));
  if (g < 0 || !groups[g + by]) return null;
  [groups[g], groups[g + by]] = [groups[g + by], groups[g]];
  return ungroup(groups);
}
/** Without some of its exercises. The next one takes over when the first of a group goes. */
export const without = <T extends Linked>(list: T[], gone: (e: T) => boolean) => ungroup(groupsOf(list).map((g) => g.filter((e) => !gone(e))).filter((g) => g.length));
/** Takes one exercise out of its group and puts it right after. */
export const release = <T extends Linked>(list: T[], item: T) => ungroup(groupsOf(list).flatMap((g) => (g.includes(item) ? [g.filter((e) => e !== item), [item]].filter((x) => x.length) : [g])));

/** The sets of one exercise by round. A drop set belongs to the round before it. */
export function roundsOf<R extends { kind?: string }>(rows: R[]): R[][] {
  const out: R[][] = [];
  for (const r of rows) if (r.kind === "drop" && out.length) out[out.length - 1].push(r); else out.push([r]);
  return out;
}
/** Every set of a group in the order it is trained: a round of each exercise, then the next round. */
export function inOrder<T extends { rows: { kind?: string }[] }>(group: T[]): { entry: T; row: T["rows"][number] }[] {
  const rounds = group.map((e) => roundsOf<T["rows"][number]>(e.rows)), most = Math.max(...rounds.map((r) => r.length));
  return Array.from({ length: most }, (_, i) => group.flatMap((entry, e) => (rounds[e][i] ?? []).map((row) => ({ entry, row })))).flat();
}

/** Sets that are kept when a workout is finished. A group whose first exercise was skipped must not join the one before it. */
export function keepSets<S extends { exercisePosition: number; linked?: boolean }>(all: S[], keep: (s: S) => boolean): S[] {
  const linked = new Map<number, boolean>(), kept = new Set(all.filter(keep).map((s) => s.exercisePosition));
  let started = false;
  for (const p of [...new Set(all.map((s) => s.exercisePosition))].sort((a, b) => a - b)) {
    if (!all.find((s) => s.exercisePosition === p)!.linked) started = false;
    linked.set(p, started);
    if (kept.has(p)) started = true;
  }
  return all.filter(keep).map((s) => ({ ...s, linked: linked.get(s.exercisePosition)! }));
}
