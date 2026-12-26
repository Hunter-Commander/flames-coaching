"use client";
import { useEffect, useSyncExternalStore } from "react";
import { canVibrate, cue, isOn, turn, wake, watch, type Sense } from "@/lib/feedback";

/** A light tick under every button and link in the app. */
export function TapFeedback() {
  useEffect(() => {
    // Capture runs first, so a button with a cue of its own replaces the tick.
    const tap = (e: MouseEvent) => {
      wake();
      const on = (e.target as Element).closest?.("a[href], button, [role=button], summary, select, input[type=checkbox], input[type=radio]");
      if (e.isTrusted && on && !on.matches(":disabled")) cue("tap", "haptics");
    };
    document.addEventListener("click", tap, true);
    return () => document.removeEventListener("click", tap, true);
  }, []);
  return null;
}

const useOn = (sense: Sense) => useSyncExternalStore(watch, () => isOn(sense), () => true);

function Switch({ sense, title, text }: { sense: Sense; title: string; text: string }) {
  const on = useOn(sense), works = useSyncExternalStore(watch, () => sense === "sound" || canVibrate(), () => true);
  return (
    <button type="button" role="switch" aria-checked={on && works} aria-label={title} disabled={!works} className="flex min-h-11 w-full items-center justify-between gap-4 text-left"
      onClick={() => { turn(sense, !on); if (!on) cue("go", sense); }}>
      <span><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{works ? text : "This browser can't vibrate. iPhones don't allow it for websites."}</span></span>
      <span aria-hidden className={`relative h-8 w-13 shrink-0 rounded-full transition-colors ${on && works ? "bg-accent" : "well"} ${works ? "" : "opacity-40"}`}><span className={`absolute left-1 top-1 size-6 rounded-full transition-transform motion-reduce:transition-none ${on && works ? "translate-x-5 bg-on-accent" : "bg-muted"}`} /></span>
    </button>
  );
}

export const FeedbackSwitches = () => (
  <div className="flex flex-col gap-4">
    <Switch sense="sound" title="Sound" text="Beeps for the last 3 seconds of a rest, and a chime when it's over." />
    <Switch sense="haptics" title="Vibration" text="A buzz with each beep, and a light tick when you tap." />
  </div>
);
