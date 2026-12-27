import Link from "next/link";
import { badgeText, type Badge, type Rewards } from "@/lib/rewards";
import { Icon } from "./icon";
import { Ring } from "./ring";

export const LevelRing = ({ rewards, size }: { rewards: Rewards; size: "small" | "large" }) => (
  <Ring value={rewards.part} size={size === "large" ? 148 : 60} stroke={size === "large" ? 10 : 5}>
    <span className="flex flex-col items-center"><span className={`figure ${size === "large" ? "text-6xl" : "text-3xl"}`}>{rewards.level}</span>{size === "large" && <span className="text-sm text-muted">Level</span>}</span>
  </Ring>
);

/** The next badge someone is closest to. */
export const nearest = (badges: Badge[]) => badges.filter((b) => b.next).sort((a, b) => b.count / b.next! - a.count / a.next!)[0];

/** The way to the Rewards page from Progress. */
export function RewardsCard({ rewards }: { rewards: Rewards }) {
  const next = nearest(rewards.badges);
  return (
    <Link href="/rewards" className="panel flex items-center gap-4 p-edge transition hover:bg-raised">
      <LevelRing rewards={rewards} size="small" />
      <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">Level {rewards.level}</span><span className="block text-sm text-muted">{rewards.points.toLocaleString("en")} points. {next && `Next badge: ${badgeText(next, next.next!)}.`}</span></span>
      <Icon name="next" className="size-5 shrink-0 text-muted" />
    </Link>
  );
}

/** What a finished workout earned. */
export function Earned({ points, badges }: { points: number; badges: Badge[] }) {
  return (
    <Link href="/rewards" className="panel flex items-center gap-4 p-edge transition hover:bg-raised">
      <span className="figure shrink-0 text-4xl">+{points}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{badges.length ? badges.length === 1 ? "New badge" : `${badges.length} new badges` : "Points for this workout"}</span>
        <span className="block text-sm text-muted">{badges.length ? badges.map((b) => badgeText(b, b.reached!)).join(", ") : "See your level and badges"}</span></span>
      <Icon name="next" className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
