import { go } from "./navigation";
import { persist, reset, state } from "./store";
const methods = (password: boolean, google: string | null) => { state.methods = { password, google }; persist(); return { error: null as any }; };
const set = (signedIn: boolean) => { state.signedIn = signedIn; persist(); return { error: null as any }; };
export const authClient = {
  signUp: { email: async (o: { name: string; email: string }) => { state.user = { ...state.user, name: o.name, email: o.email }; methods(true, null); return set(true); } },
  // The preview has no Google to go to, so it comes straight back signed in.
  signIn: { email: async (_: unknown) => set(true), social: async (o: { callbackURL: string }) => { methods(false, "g"); set(true); go(o.callbackURL); return { error: null as any }; } },
  linkSocial: async (o: { callbackURL: string }) => { methods(true, "g"); go(o.callbackURL); return { error: null as any }; }, unlinkAccount: async (_: unknown) => methods(true, null),
  signOut: async () => set(false), changePassword: async (_: unknown) => ({ error: null as any }),
  deleteUser: async (_: unknown) => { reset(); return set(false); },
};
