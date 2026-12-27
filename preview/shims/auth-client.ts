import { go } from "./navigation";
import { persist, reset, state } from "./store";
const methods = (password: boolean, google: string | null, apple: string | null = null) => { state.methods = { password, google, apple }; persist(); return { error: null as any }; };
const set = (signedIn: boolean) => { state.signedIn = signedIn; persist(); return { error: null as any }; };
export const authClient = {
  signUp: { email: async (o: { name: string; email: string }) => { state.user = { ...state.user, name: o.name, email: o.email }; methods(true, null); return set(true); } },
  // The preview has no Google or Apple to go to, so it comes straight back signed in.
  signIn: { email: async (_: unknown) => set(true), social: async (o: { provider: string; callbackURL: string }) => { const a = o.provider === "apple"; methods(false, a ? null : "g", a ? "a" : null); set(true); go(o.callbackURL); return { error: null as any }; } },
  linkSocial: async (o: { provider: string; callbackURL: string }) => { const m = state.methods; methods(m.password, o.provider === "apple" ? m.google : "g", o.provider === "apple" ? "a" : m.apple); go(o.callbackURL); return { error: null as any }; }, unlinkAccount: async (o: { accountId: string }) => { const m = state.methods; return methods(m.password, o.accountId === "g" ? null : m.google, o.accountId === "a" ? null : m.apple); },
  signOut: async () => set(false), changePassword: async (_: unknown) => ({ error: null as any }),
  deleteUser: async (_: unknown) => { reset(); return set(false); },
};
