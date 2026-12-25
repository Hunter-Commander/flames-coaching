import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { getUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/today");
  return <AuthFrame>{children}</AuthFrame>;
}
