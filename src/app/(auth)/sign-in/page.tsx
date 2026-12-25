import { AuthForm } from "@/components/auth-form";
export const metadata = { title: "Sign in" };
export default function Page() {
  return <><h1>Sign in</h1><AuthForm mode="in" /></>;
}
