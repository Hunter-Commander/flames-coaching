/** Unfinished input, kept on the device until it's safely saved, so a closed app or a lost signal costs nothing. */
const PREFIX = "barload-draft-";
export type Draft<T> = { at: number; value: T };

export function readDraft<T>(key: string, maxHours: number): T | null {
  try {
    const draft = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as Draft<T> | null;
    if (draft && Date.now() - draft.at < maxHours * 36e5) return draft.value;
    localStorage.removeItem(PREFIX + key);
  } catch {}
  return null;
}
export function writeDraft<T>(key: string, value: T) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value } satisfies Draft<T>)); } catch {} // Full or blocked storage: carry on without.
}
export function dropDraft(key: string) { try { localStorage.removeItem(PREFIX + key); } catch {} }
/** On sign-out, so nothing is left for the next person on this device. */
export function clearDrafts() {
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key); } catch {}
}
