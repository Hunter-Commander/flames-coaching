import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/coaching";
export const metadata = { title: "Create an account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <><h1>Create an account</h1><AuthForm mode="up" next={safeNext((await searchParams).next)} /></>;
}
