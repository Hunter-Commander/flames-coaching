import { persist, reset, state } from "./store";
const set = (signedIn: boolean) => { state.signedIn = signedIn; persist(); return { error: null as any }; };
export const authClient = {
  signUp: { email: async (_: unknown) => set(true) }, signIn: { email: async (_: unknown) => set(true) },
  signOut: async () => set(false), changePassword: async (_: unknown) => ({ error: null as any }),
  deleteUser: async (_: unknown) => { reset(); return set(false); },
};
