/** Sounds and vibration. The sounds are made on the spot, so there is nothing to download and they work offline. */
export type Sense = "sound" | "haptics";
type Tone = [hz: number, at: number, seconds: number, volume: number];

const cues = {
  tap: { buzz: 8 },
  done: { buzz: 30, tones: [[440, 0, 0.07, 0.22], [660, 0.06, 0.12, 0.22]] },
  /** The last three seconds of a rest. */
  count: { buzz: 45, tones: [[880, 0, 0.13, 0.5]] },
  /** Rest over: higher and longer, so it can't be taken for the countdown. */
  go: { buzz: [220, 90, 220, 90, 320], tones: [[1320, 0, 0.16, 0.5], [1320, 0.2, 0.16, 0.5], [1760, 0.4, 0.5, 0.55]] },
  record: { buzz: [60, 40, 60, 40, 140], tones: [[523, 0, 0.12, 0.3], [659, 0.1, 0.12, 0.3], [784, 0.2, 0.12, 0.3], [1047, 0.3, 0.45, 0.35]] },
  finish: { buzz: [80, 60, 200], tones: [[392, 0, 0.18, 0.28], [523, 0.15, 0.18, 0.28], [659, 0.3, 0.6, 0.32]] },
} satisfies Record<string, { buzz: number | number[]; tones?: Tone[] }>;
export type Cue = keyof typeof cues;

// Kept on the device: a phone at the gym and a laptop at work rarely want the same.
const key = (sense: Sense) => `barload-${sense}`;
const listeners = new Set<() => void>();
const memory: Partial<Record<Sense, boolean>> = {};
export function isOn(sense: Sense) {
  if (memory[sense] === undefined) try { memory[sense] = localStorage.getItem(key(sense)) !== "off"; } catch { memory[sense] = true; }
  return memory[sense]!;
}
export function turn(sense: Sense, on: boolean) {
  memory[sense] = on;
  try { localStorage.setItem(key(sense), on ? "on" : "off"); } catch {}
  if (!on && sense === "haptics" && canVibrate()) navigator.vibrate(0);
  listeners.forEach((f) => f());
}
export const watch = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const canVibrate = () => typeof navigator !== "undefined" && "vibrate" in navigator;

let audio: AudioContext | undefined;
/** Browsers only allow sound after a tap, and phones pause it after a call, so every tap wakes it up again. */
export const wake = () => { if (audio && audio.state !== "running") audio.resume().catch(() => {}); };

function play(tones: Tone[]) {
  try {
    if (!audio) {
      // Play over someone's music instead of stopping it.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      audio = new AudioContext();
    }
    wake();
    const ctx = audio, now = ctx.currentTime + 0.01;
    for (const [hz, at, seconds, volume] of tones) {
      const tone = ctx.createOscillator(), level = ctx.createGain();
      tone.type = "triangle";
      tone.frequency.value = hz;
      // Fades in and out, because a tone that starts or stops dead clicks.
      level.gain.setValueAtTime(0.0001, now + at);
      level.gain.exponentialRampToValueAtTime(volume, now + at + 0.012);
      level.gain.exponentialRampToValueAtTime(0.0001, now + at + seconds);
      tone.connect(level).connect(ctx.destination);
      tone.start(now + at);
      tone.stop(now + at + seconds + 0.02);
    }
  } catch {} // No sound on this device.
}

export function cue(name: Cue, only?: Sense) {
  const { buzz, tones } = cues[name] as { buzz: number | number[]; tones?: Tone[] };
  if (only !== "sound" && isOn("haptics") && canVibrate()) navigator.vibrate(buzz);
  if (only !== "haptics" && tones && isOn("sound")) play(tones);
}

/** Counts out the last three seconds before `end`, then calls time. Returns a way to cancel. */
export function countdown(end: number, onBeat: (left: number) => void) {
  const timers = [3, 2, 1, 0].flatMap((left) => {
    const due = end - left * 1000, wait = due - Date.now();
    return wait < 0 ? [] : [setTimeout(() => {
      // A phone that was asleep runs these late. An old beep would only confuse.
      if (Date.now() - due < 900) cue(left ? "count" : "go");
      onBeat(left);
    }, wait)];
  });
  return () => timers.forEach(clearTimeout);
}
