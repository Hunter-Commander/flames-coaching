// Renders the app's real pages in the browser. Server pages are async functions, so we can call them directly.
import { startTransition, useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import AppLayout from "@/app/(app)/layout";
import AuthLayout from "@/app/(auth)/layout";
import Home from "@/app/page";
import NotFound from "@/app/not-found";
import SignIn from "@/app/(auth)/sign-in/page";
import SignUp from "@/app/(auth)/sign-up/page";
import Today from "@/app/(app)/today/page";
import Plans from "@/app/(app)/plans/page";
import NewPlan from "@/app/(app)/plans/new/page";
import EditPlan from "@/app/(app)/plans/[id]/page";
import Exercises from "@/app/(app)/exercises/page";
import ExercisePage from "@/app/(app)/exercises/[slug]/page";
import WorkoutPage from "@/app/(app)/workout/[id]/page";
import ViewPlan from "@/app/(app)/plans/[id]/view/page";
import ProgramDay from "@/app/(app)/programs/[id]/day/page";
import Programs from "@/app/(app)/programs/page";
import ProgramPage from "@/app/(app)/programs/[id]/page";
import Progress from "@/app/(app)/progress/page";
import FoodPage from "@/app/(app)/food/page";
import Targets from "@/app/(app)/food/targets/page";
import History from "@/app/(app)/history/page";
import Coach from "@/app/(app)/coach/page";
import Clients from "@/app/(app)/coach/clients/page";
import ClientPage from "@/app/(app)/coach/clients/[id]/page";
import Assign from "@/app/(app)/coach/assign/page";
import InviteClient from "@/app/(app)/coach/invite/page";
import Join from "@/app/join/[code]/page";
import Settings from "@/app/(app)/settings/page";
import { searchFoods } from "@/lib/foods";
import { searchExercises, summarize } from "@/lib/exercises";
import { Missing, Redirect, current, currentTick, go, subscribe } from "./shims/navigation";
import { persist, reset, state } from "./shims/store";

const realFetch = window.fetch.bind(window);
window.fetch = (async (url: any, init: any) => String(url).startsWith("/api/exercises")
  ? Response.json(searchExercises({ q: new URLSearchParams(String(url).split("?")[1]).get("q") ?? "" }).slice(0, 40).map(summarize))
  : String(url).startsWith("/api/foods") ? Response.json(searchFoods(new URLSearchParams(String(url).split("?")[1]).get("q") ?? ""))
  : realFetch(url, init)) as typeof fetch;

type Page = (props: any) => any;
const routes: [RegExp, Page, Page | null][] = [
  [/^\/$/, Home, null], [/^\/sign-in$/, SignIn, AuthLayout], [/^\/sign-up$/, SignUp, AuthLayout],
  [/^\/today$/, Today, AppLayout], [/^\/plans$/, Plans, AppLayout], [/^\/plans\/new$/, NewPlan, AppLayout],
  [/^\/plans\/(?<id>[^/]+)$/, EditPlan, AppLayout], [/^\/exercises$/, Exercises, AppLayout],
  [/^\/exercises\/(?<slug>[^/]+)$/, ExercisePage, AppLayout], [/^\/workout\/(?<id>[^/]+)$/, WorkoutPage, AppLayout],
  [/^\/plans\/(?<id>[^/]+)\/view$/, ViewPlan, AppLayout], [/^\/programs\/(?<id>[^/]+)\/day$/, ProgramDay, AppLayout], [/^\/programs$/, Programs, AppLayout], [/^\/programs\/(?<id>[^/]+)$/, ProgramPage, AppLayout], [/^\/progress$/, Progress, AppLayout],
  [/^\/food$/, FoodPage, AppLayout], [/^\/food\/targets$/, Targets, AppLayout],
  [/^\/coach$/, Coach, AppLayout], [/^\/coach\/clients$/, Clients, AppLayout], [/^\/coach\/clients\/(?<id>[^/]+)$/, ClientPage, AppLayout], [/^\/coach\/invite$/, InviteClient, AppLayout], [/^\/coach\/assign$/, Assign, AppLayout], [/^\/join\/(?<code>[^/]+)$/, Join, null],
  [/^\/history$/, History, AppLayout], [/^\/settings$/, Settings, AppLayout],
];

async function render(full: string) {
  const [path, query] = full.split("#")[0].split("?");
  const route = routes.find(([re]) => re.test(path));
  if (!route) return <NotFound />;
  const [re, Page, Layout] = route;
  try {
    const page = <div key={path} style={{ display: "contents" }}>{await Page({
      params: Promise.resolve(path.match(re)!.groups ?? {}), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))),
    })}</div>;
    return Layout ? await Layout({ children: page }) : page;
  } catch (e) {
    if (e instanceof Redirect) { go(e.to); return null; }
    if (e instanceof Missing) return <NotFound />;
    console.error(e);
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 text-center">
        <h1>This screen didn&apos;t load</h1><p className="text-muted">Resetting the sample data usually fixes it.</p>
        <button className="btn-blue" onClick={() => { reset(); go("/today"); }}>Reset sample data</button>
      </div>
    );
  }
}

function Preview() {
  const tick = useSyncExternalStore(subscribe, currentTick);
  const [tree, setTree] = useState<React.ReactNode>(null);
  useEffect(() => {
    let live = true;
    render(current()).then((t) => { if (live && t) startTransition(() => setTree(t)); });
    return () => { live = false; };
  }, [tick]);
  return tree;
}

// The frame around the preview (shell.html) sends these.
addEventListener("message", ({ data }) => {
  if (data?.view === "reset") { reset(); go("/today"); }
  else if (data?.view) { state.signedIn = data.view === "app"; persist(); go(state.signedIn ? "/today" : "/"); }
});
// A page that embeds this may not allow forms, and then the browser drops the tap without a word. So submit them here.
document.addEventListener("click", (e) => {
  const button = (e.target as Element).closest?.("button"), form = button?.form;
  if (!button || !form || button.type !== "submit" || button.disabled || e.defaultPrevented) return;
  e.preventDefault();
  if (form.noValidate || form.reportValidity()) form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: button }));
});
createRoot(document.getElementById("root")!).render(<Preview />);
