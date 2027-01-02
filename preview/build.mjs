// Builds database-free previews: Flames Coaching into preview/dist and the coach app into preview/dist-coach. Run with: npm run preview
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";

const at = (p) => resolve(import.meta.dirname, p);
const shim = (name) => at(`shims/${name}`);
const swaps = {
  "next/link": shim("link.tsx"), "next/navigation": shim("navigation.tsx"),
  "@/lib/auth": shim("auth.ts"), "@/lib/mail": shim("mail.ts"), "@/lib/auth-client": shim("auth-client.ts"),
  "@/lib/actions": shim("actions.ts"), "@/lib/queries": shim("queries.ts"),
  "@/lib/food-actions": shim("food-actions.ts"), "@/lib/food-queries": shim("food-queries.ts"),
  "~/lib/actions": shim("desk-actions.ts"), "~/lib/queries": shim("desk-queries.ts"),
  "@/lib/alert-queries": shim("alert-queries.ts"), "~/lib/alert-actions": shim("alert-actions.ts"), "~/lib/push-client": shim("push-client.ts"),
  "@/lib/notion": shim("notion.ts"), "~/lib/notion-actions": shim("notion-actions.ts"),
  "@/lib/photo-actions": shim("photo-actions.ts"),
  "next/headers": shim("headers.ts"),
  "@/lib/check-in-actions": shim("check-in-actions.ts"), "@/lib/check-in-queries": shim("check-in-queries.ts"),
  "@/lib/intake-actions": shim("intake-actions.ts"), "@/lib/intake-queries": shim("intake-queries.ts"),
  "@/lib/coach-actions": shim("coach-actions.ts"), "@/lib/coach-queries": shim("coach-queries.ts"),
};
const apps = [
  { app: "client", name: "Flames Coaching app", title: "Flames Coaching preview", entry: "main.tsx", dist: "dist", tsconfig: "../tsconfig.json", styles: "../src/app/globals.css",
    about: "Clickable phone preview of Flames Coaching, a workout log web app in a phone frame, with a wide-screen option. Starts blank, like a new account, and can be filled with made-up sample data. Follow a multi-week program, tick off sets in a table beside last time's numbers, log meals and macros against daily targets, follow a coach, search more than 2,800 exercises by muscle, grip or angle, and see weekly volume, body weight and strength charts. Black and white design with slate and sage accents. Also: fitness tracker, gym log." },
  { app: "coach", name: "Flames Coach app", title: "Flames Coach preview", entry: "coach.tsx", dist: "dist-coach", tsconfig: "../coach/tsconfig.json", styles: "../coach/app/globals.css",
    about: "Clickable phone preview of Flames Coach, the web app for fitness coaches that sits beside Flames Coaching in a phone frame. Starts blank, like a new account, and can be filled with made-up sample clients. Invite clients, see who needs a check-in, follow their workouts, comment, build routines and assign them for certain days and weeks, and set daily calorie and macro targets. Black and white design with slate and sage accents. Also: personal trainer, client management." },
];
for (const { app, name, title, entry, dist, tsconfig, styles, about } of apps) {
rmSync(at(dist), { recursive: true, force: true });
mkdirSync(at(dist));

await build({
  entryPoints: [at(entry)], outfile: at(`${dist}/app.js`), bundle: true, minify: true, format: "iife", target: "es2022",
  jsx: "automatic", tsconfig: at(tsconfig),
  define: { "process.env.NODE_ENV": '"production"', "process.env.PREVIEW_APP": JSON.stringify(app), "process.env.PREVIEW_SAMPLES": JSON.stringify(process.env.PREVIEW_SAMPLES ?? ""), "process.env.BARLOAD_URL": '"https://flamescoaching.vercel.app"' },
  plugins: [{
    name: "preview",
    setup(b) {
      b.onResolve({ filter: /^(next\/|[@~]\/lib\/)/ }, (a) => (swaps[a.path] ? { path: swaps[a.path] } : undefined));
      b.onResolve({ filter: /^server-only$/ }, () => ({ path: "server-only", namespace: "empty" }));
      b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "" }));
      // Media sits beside the page rather than at the site root.
      b.onLoad({ filter: /lib[\\/]exercises\.ts$/ }, (a) => ({ loader: "ts", contents: readFileSync(a.path, "utf8").replace('"../public", ""', '"../public/", ""') }));
      b.onLoad({ filter: /src[\\/]app[\\/]page\.tsx$/ }, (a) => ({ loader: "tsx", contents: readFileSync(a.path, "utf8").replaceAll('"/shots/', '"shots/') }));
      b.onLoad({ filter: /components[\\/][^\\/]+\.tsx$/ }, (a) => ({ loader: "tsx", contents: readFileSync(a.path, "utf8").replaceAll("window.location.assign(", "(window as any).__go(").replaceAll("window.location.origin", '"https://your-app.example"') }));
      b.onLoad({ filter: /movekit[\\/]catalog\.json$/ }, (a) => ({
        loader: "json", contents: JSON.stringify({
          exercises: JSON.parse(readFileSync(a.path, "utf8")).exercises.map(({ slug, instructions, commonMistakes, files }) => ({
            slug, instructions, commonMistakes, files: { video: { path: files.video.path }, poster: { path: files.poster.path } },
          })),
        }),
      }));
    },
  }],
});

const from = at(styles), source = readFileSync(from, "utf8");
const { css } = await postcss([tailwind({ base: at("..") })]).process(source, { from });
writeFileSync(at(`${dist}/app.css`), `${css}
:root{--font-body:Geist;--font-heading:"Barlow Condensed"}
/* A computer's scrollbar would take a strip off the phone and push everything to the left. */
@media (max-width: 499px) { * { scrollbar-width: none; } }`);
cpSync(at("../public/movekit"), at(`${dist}/movekit`), { recursive: true });
if (app === "client") for (const f of ["zxing", "shots"]) cpSync(at(`../public/${f}`), at(`${dist}/${f}`), { recursive: true });
writeFileSync(at(`${dist}/index.html`), readFileSync(at("shell.html"), "utf8").replaceAll("%TITLE%", title).replace("%ABOUT%", about).replace("%APP%", name));
writeFileSync(at(`${dist}/app.html`), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Geist:wght@300..700&display=swap">
<link rel="stylesheet" href="app.css"></head>
<body><div id="root"><p style="padding:2rem">Loading the preview…</p></div><script src="app.js"></script></body></html>
`);
console.log(`Preview built in preview/${dist}`);
}
