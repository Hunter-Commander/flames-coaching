"use client";
import { useState } from "react";
import { Icon } from "./icon";
import { Tabs, TabsList, TabsPanel, TabsTab } from "./tabs";

/** A day with more than one workout shows one at a time, starting with the first that isn't done. */
export function DayWorkouts({ names, done, children }: { names: string[]; done: boolean[]; children: React.ReactNode[] }) {
  const [at, setAt] = useState(Math.max(0, done.indexOf(false)));
  return (
    <Tabs value={at} onValueChange={setAt} className="flex flex-col gap-3">
      <TabsList label={`${names.length} workouts this day`}>
        {names.map((name, i) => (
          <TabsTab key={i} value={i}>
            {done[i] && <Icon name="check" className="size-4" weight={3} />}<span className="truncate">{name}</span>{done[i] && <span className="sr-only">, done</span>}
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanel value={at}>{children[at]}</TabsPanel>
    </Tabs>
  );
}
