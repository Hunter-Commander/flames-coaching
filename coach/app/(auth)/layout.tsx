import { AuthFrame } from "@/components/auth-frame";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthFrame area="Coach">{children}</AuthFrame>;
}
