import { AuthForm } from "@/components/auth-form";
export const metadata = { title: "Create an account" };
export default function Page() {
  return <><h1>Create an account</h1><AuthForm mode="up" /></>;
}
