/** Other companies people can sign in with. */
export type Way = "google" | "apple";
export const wayNames: Record<Way, string> = { google: "Google", apple: "Apple" };
export const isWay = (by?: string): by is Way => by === "google" || by === "apple";
