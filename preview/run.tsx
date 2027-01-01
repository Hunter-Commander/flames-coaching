// Renders an app's real pages in the browser. Server pages are async functions, so we can call them directly.
import { Fragment, startTransition, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { Missing, Redirect, current, currentTick, go, home, subscribe } from "./shims/navigation";
import { Opening, startOpening } from "@/components/opening";
import { persist, reset, state, showSamples } from "./shims/store";
import { findExercises, summarize } from "@/lib/exercises";
import { searchFoods } from "@/lib/foods";

const listExercises = (p: URLSearchParams) => {
  const { found, close } = findExercises({ q: p.get("q") ?? "", muscle: p.get("muscle") ?? undefined });
  return Response.json(found.slice(0, 60).map(summarize), { headers: close ? { "X-Closest": "1" } : {} });
};
const realFetch = window.fetch.bind(window);
window.fetch = (async (url: any, init: any) => String(url).startsWith("/api/exercises")
  ? listExercises(new URLSearchParams(String(url).split("?")[1]))
  : String(url).startsWith("/api/foods") ? Response.json(searchFoods(new URLSearchParams(String(url).split("?")[1]).get("q") ?? ""))
  : realFetch(url, init)) as typeof fetch;

export type Page = (props: any) => any;
export type Routes = [RegExp, Page, Page | null][];

export function run(routes: Routes, NotFound: Page) {
  async function render(full: string) {
    const [path, query] = full.split("#")[0].split("?");
    const route = routes.find(([re]) => re.test(path));
    if (!route) return <NotFound />;
    const [re, Page, Layout] = route;
    try {
      const page = <Fragment key={path}>{await Page({
        params: Promise.resolve(path.match(re)!.groups ?? {}), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))),
      })}</Fragment>;
      return Layout ? await Layout({ children: page }) : page;
    } catch (e) {
      if (e instanceof Redirect) { go(e.to); return null; }
      if (e instanceof Missing) return <NotFound />;
      console.error(e);
      return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 text-center">
          <h1>This screen didn&apos;t load</h1><p className="text-muted">Starting again usually fixes it. It clears what you added in this preview.</p>
          <button className="btn-primary" onClick={() => { reset(); go("/"); }}>Start again</button>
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
    const ready = !!tree;
    useLayoutEffect(() => { if (ready) startOpening(); }, [ready]);
    return <><Opening script={false} />{tree}</>;
  }

  // The frame around the preview (shell.html) sends these.
  addEventListener("message", ({ data }) => {
    if (data?.view === "reset") { reset(); go(state.signedIn ? home : "/"); }
    else if (data?.view === "samples") { showSamples(); go(home); }
    else if (data?.view) { state.signedIn = data.view === "app"; persist(); go(state.signedIn ? home : "/"); }
  });
  // A page that embeds this may not allow forms, and then the browser drops the tap without a word. So submit them here.
  document.addEventListener("click", (e) => {
    const button = (e.target as Element).closest?.("button"), form = button?.form;
    if (!button || !form || button.type !== "submit" || button.disabled || e.defaultPrevented) return;
    e.preventDefault();
    if (form.noValidate || form.reportValidity()) form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: button }));
  });
  if (!state.signedIn && current() === home) go("/");
  createRoot(document.getElementById("root")!).render(<Preview />);
}
