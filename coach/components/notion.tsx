"use client";
import { useEffect, useRef, useState } from "react";
import { Switch } from "@/components/feedback";
import { ConfirmSheet } from "@/components/submit";
import { notionProblems } from "@/lib/notion-problems";
import { plural } from "@/lib/schedule";
import { useRun } from "@/lib/use-run";
import { connectNotion, copyToNotion, disconnectNotion, findNotionPages, pickNotionPage, setNotionOption } from "~/lib/notion-actions";

type Status = { workspace: string | null; page: { title: string; url: string } | null; problem: keyof typeof notionProblems | null; synced: string | null; left: number; log: boolean; weekly: boolean };

export function NotionSettings({ status }: { status: Status | null }) {
  return (
    <section id="notion" aria-labelledby="notion-title" className="panel flex scroll-mt-4 flex-col gap-4 p-edge">
      <div>
        <h2 id="notion-title">Notion</h2>
        {!status?.page && <p className="mt-1 text-sm text-muted">Each client gets their own page in your Notion when they join. The workouts you make for them go inside it and change when you change them. So does a log of the workouts they finish.</p>}
      </div>
      {!status ? <Connect /> : status.page ? <Connected status={status} page={status.page} /> : <Choose workspace={status.workspace} />}
    </section>
  );
}

function Connect() {
  const { busy, run, error } = useRun();
  const [token, setToken] = useState("");
  return (
    <>
      <ol className="flex list-decimal flex-col gap-2 pl-5 marker:text-muted">
        <li>In Notion, make a page for your clients, such as &quot;Clients&quot;.</li>
        <li>Open <a className="link" href="https://app.notion.com/developers" target="_blank" rel="noreferrer">Notion&apos;s developer page</a> and choose New connection. Give it a name and pick API token.</li>
        <li>In its Configuration tab, copy the token.</li>
        <li>Back on your page, open the ••• menu, choose Connections and add the one you made.</li>
      </ol>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => connectNotion(token)); }}>
        <label className="flex flex-col gap-1.5">Notion token
          <input className="field" type="password" autoComplete="off" spellCheck={false} placeholder="ntn_" value={token} onChange={(e) => setToken(e.target.value)} required />
          <span className="text-sm text-muted">We store it encrypted and never show it again.</span>
        </label>
        {error}
        <button className="btn-primary sm:self-start" disabled={busy || !token.trim()}>{busy ? "Connecting…" : "Connect Notion"}</button>
      </form>
    </>
  );
}

function Choose({ workspace }: { workspace: string | null }) {
  const look = useRun(), pick = useRun(), leave = useRun();
  const [pages, setPages] = useState<{ id: string; title: string }[] | null>(null), [link, setLink] = useState("");
  const find = () => look.run(async () => { const r = await findNotionPages(); if (r.ok) setPages(r.pages); return r; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(find, []);
  const busy = look.busy || pick.busy || leave.busy;
  return (
    <>
      <p role="status">{workspace ? `Connected to ${workspace}.` : "Connected."} {look.busy || (!pages && !look.error) ? "Looking for your page…" : pages?.length ? "Choose the page your clients go in." : pages ? "No page is shared with your connection yet. In Notion, open your page, choose the ••• menu, then Connections, and add it." : ""}</p>
      {look.error}
      {!!pages?.length && <ul className="flex flex-col gap-2">{pages.map((p) => <li key={p.id}><button className="btn-quiet w-full !justify-start text-left" disabled={busy} onClick={() => pick.run(() => pickNotionPage(p.id))}><span className="min-w-0 break-words">{p.title}</span></button></li>)}</ul>}
      <form className="flex flex-col gap-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); pick.run(() => pickNotionPage(link)); }}>
        <label className="flex flex-col gap-1.5">{pages?.length ? "Not in the list? Paste its link" : "Or paste the page's link"}
          <input className="field" type="url" inputMode="url" autoComplete="off" value={link} onChange={(e) => setLink(e.target.value)} required />
        </label>
        {pick.error}
        <div className="flex flex-wrap gap-pair"><button className="btn-quiet !min-h-11" disabled={busy || !link.trim()}>Use this page</button><button type="button" className="btn-quiet !min-h-11" disabled={busy} onClick={find}>Look again</button></div>
      </form>
      {leave.error}
      <button type="button" className="btn-text self-start !px-0" disabled={busy} onClick={() => leave.run(disconnectNotion)}>Use a different token</button>
    </>
  );
}

function Connected({ status, page }: { status: Status; page: { title: string; url: string } }) {
  const leave = useRun(), option = useRun(), sheet = useRef<HTMLDialogElement>(null);
  const [copying, setCopying] = useState(false), [failed, setFailed] = useState(false), alive = useRef(true);
  const copy = async (check: boolean) => {
    setCopying(true);
    setFailed(false);
    try {
      // Another run may be at it already. Its progress counts too, so this only gives up when nothing moves.
      for (let before = Infinity, stuck = 0, first = check; alive.current; first = false) {
        const r = await copyToNotion(first);
        if (!r.left || r.problem) break;
        stuck = r.left < before ? 0 : stuck + 1;
        before = r.left;
        if (stuck > 20) break;
        if (stuck) await new Promise((done) => setTimeout(done, 3000));
      }
    } catch { setFailed(true); }
    if (alive.current) setCopying(false);
  };
  useEffect(() => {
    alive.current = true;
    // The first copy starts by itself, and one that was cut short goes on here.
    if (status.left && !status.problem) copy(false);
    return () => { alive.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const turn = (what: "log" | "weekly", on: boolean) => { if (!option.busy && !copying) option.run(() => setNotionOption(what, on), () => copy(false)); };
  return (
    <>
      <p role="status">{copying ? (status.left ? `Copying. ${plural(status.left, "page")} left.` : "Checking your pages…") : status.problem || failed ? "Not up to date." : status.left ? `${plural(status.left, "page")} still to copy.` : status.synced ? `Up to date, last copied ${status.synced}.` : "Up to date."}<span className="mt-1 block text-sm text-muted">Everything goes in {page.title}{status.workspace ? `, in ${status.workspace}` : ""}. New clients and changed workouts are copied by themselves.</span></p>
      {!copying && (failed || status.problem) && <p role="alert" className="text-danger">{failed ? "Couldn't reach the server. Check your connection and try again." : notionProblems[status.problem!]}</p>}
      <div className="flex flex-col gap-4 border-t border-line pt-4">
        <Switch title="Training log" text="Every workout a client finishes, with weights and reps. Hidden ones stay out." on={status.log} onClick={() => turn("log", !status.log)} />
        <Switch title="Weekly summary" text="Each Monday on the client's page: workouts done, planned ones missed, personal bests." on={status.weekly} onClick={() => turn("weekly", !status.weekly)} />
        {option.error}
      </div>
      {leave.error}
      <div className="flex flex-wrap gap-pair border-t border-line pt-4">
        <a className="btn-quiet !min-h-11" href={page.url} target="_blank" rel="noreferrer">Open in Notion</a>
        <button type="button" className="btn-quiet !min-h-11" disabled={copying || leave.busy} onClick={() => copy(true)}>{copying ? "Copying…" : "Copy now"}</button>
        <button type="button" className="btn-text !min-h-11 !px-0" disabled={leave.busy} onClick={() => sheet.current?.showModal()}>Disconnect</button>
      </div>
      <ConfirmSheet ref={sheet} title="Disconnect Notion?" text="Nothing new is copied after this. The pages already in your Notion stay there." button={<button className="btn-primary w-full" disabled={leave.busy} onClick={() => leave.run(disconnectNotion, () => sheet.current?.close())}>Disconnect</button>} />
    </>
  );
}
