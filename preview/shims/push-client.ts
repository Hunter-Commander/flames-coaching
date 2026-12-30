// A preview can't send anything to a phone, so the switch says where it works.
export type PushState = "on" | "off" | "blocked" | "iphone" | "no";
export const pushState = async (_: string): Promise<PushState> => "off";
export const turnOnPush = async (_: string) => ({ ok: false as const, error: "Notifications work in the real app, not in this preview." });
export const turnOffPush = turnOnPush.bind(null, "");
export const keepPush = async (_: string) => {};
export const showCount = (_: number) => {};
