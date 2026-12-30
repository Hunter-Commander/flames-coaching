"use client";
import { useEffect, useSyncExternalStore } from "react";
import { canVibrate, cue, isOn, turn, wake, watch, type Sense } from "@/lib/feedback";
import { askForAlerts, canAlert, clearAlert, resumeRest } from "@/lib/rest";

/** A light tick under every button and link in the app, and the rest timer that runs on behind every screen. */
export function TapFeedback() {
  useEffect(() => {
    resumeRest();
    const back = () => { if (document.visibilityState === "visible") clearAlert(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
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

const useDevice = <T,>(read: () => T, server: T) => useSyncExternalStore(watch, read, () => server);

export function Switch({ title, text, on, works = true, onClick }: { title: string; text: string; on: boolean; works?: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on && works} aria-label={title} disabled={!works} className="flex min-h-11 w-full items-center justify-between gap-4 text-left" onClick={onClick}>
      <span><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{text}</span></span>
      <span aria-hidden className={`relative h-8 w-13 shrink-0 rounded-full transition-colors ${on && works ? "bg-accent" : "well"} ${works ? "" : "opacity-40"}`}><span className={`absolute left-1 top-1 size-6 rounded-full transition-transform motion-reduce:transition-none ${on && works ? "translate-x-5 bg-on-accent" : "bg-muted"}`} /></span>
    </button>
  );
}

const alertText = {
  yes: "A notification when your rest is over while you're in another app.", ask: "A notification when your rest is over while you're in another app.",
  blocked: "Notifications are blocked for this site. Allow them in your browser's settings first.", no: "This browser can't show notifications.",
  apple: "iPhones pause web apps in the background, so no alert can come through. Your timer keeps the right time.",
};

export function FeedbackSwitches() {
  const sound = useDevice(() => isOn("sound"), true), haptics = useDevice(() => isOn("haptics"), true), buzzes = useDevice(canVibrate, true);
  const wanted = useDevice(() => isOn("alert"), false), alerts = useDevice(canAlert, "ask");
  const flip = (sense: Sense, on: boolean) => { turn(sense, !on); if (!on) cue("go", sense); };
  return (
    <div className="flex flex-col gap-4">
      <Switch title="Sound" text="Beeps for the last 3 seconds of a rest, and a chime when it's over." on={sound} onClick={() => flip("sound", sound)} />
      <Switch title="Vibration" text={buzzes ? "A buzz with each beep, and a light tick when you tap." : "This browser can't vibrate. iPhones don't allow it for websites."} on={haptics} works={buzzes} onClick={() => flip("haptics", haptics)} />
      <Switch title="Alert outside the app" text={alertText[alerts]} on={wanted && alerts === "yes"} works={alerts === "yes" || alerts === "ask"}
        onClick={async () => { const on = wanted && alerts === "yes"; turn("alert", on ? false : await askForAlerts()); }} />
    </div>
  );
}
