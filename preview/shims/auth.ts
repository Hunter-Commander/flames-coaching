import { redirect } from "./navigation";
import { state } from "./store";
export const getUser = async () => (state.signedIn ? { ...state.user } : null);
export const requireUser = async () => (await getUser()) ?? redirect("/sign-in");
import type { Way } from "@/lib/sign-in-ways";
export const ways: Way[] = ["google", "apple"];
export const getSignInMethods = async (_: string) => ({ ...state.methods, ways });
