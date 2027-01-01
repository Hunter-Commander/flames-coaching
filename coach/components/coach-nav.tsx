"use client";
import { usePathname } from "next/navigation";
import { LinkTabs } from "@/components/tabs";

export function CoachNav() {
  const path = usePathname(), routines = path.startsWith("/plans"), neither = path.startsWith("/settings") || path === "/notifications";
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 edge-bottom px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:static sm:bg-none sm:p-0">
      <LinkTabs label="Main" className="float mx-auto max-w-54 sm:mx-0 sm:max-w-none" items={[
        { href: "/clients", label: "Clients", icon: "coach", on: !routines && !neither },
        { href: "/plans", label: "Routines", icon: "exercises", on: routines },
      ]} />
    </div>
  );
}
