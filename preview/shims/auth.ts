import { redirect } from "./navigation";
import { state } from "./store";
export const getUser = async () => (state.signedIn ? { ...state.user, image: state.user.image ?? null } : null);
export const requireUser = async () => (await getUser()) ?? redirect("/sign-in");
export const googleOn = true;
export const getSignInMethods = async (_: string) => ({ ...state.methods, googleOn, googlePhoto: false });
