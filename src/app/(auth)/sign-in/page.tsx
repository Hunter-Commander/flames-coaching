import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/coaching";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <><h1>Sign in</h1><AuthForm mode="in" next={safeNext((await searchParams).next)} /></>;
}
