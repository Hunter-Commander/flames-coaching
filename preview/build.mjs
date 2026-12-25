// Builds a database-free preview of the app into preview/dist. Run with: npm run preview
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";

const at = (p) => resolve(import.meta.dirname, p);
const shim = (name) => at(`shims/${name}`);
const swaps = {
  "next/link": shim("link.tsx"), "next/navigation": shim("navigation.tsx"),
  "@/lib/auth": shim("auth.ts"), "@/lib/auth-client": shim("auth-client.ts"),
  "@/lib/actions": shim("actions.ts"), "@/lib/queries": shim("queries.ts"),
  "@/lib/food-actions": shim("food-actions.ts"), "@/lib/food-queries": shim("food-queries.ts"),
  "@/lib/coach-actions": shim("coach-actions.ts"), "@/lib/coach-queries": shim("coach-queries.ts"),
};
rmSync(at("dist"), { recursive: true, force: true });
mkdirSync(at("dist"));

await build({
  entryPoints: [at("main.tsx")], outfile: at("dist/app.js"), bundle: true, minify: true, format: "iife", target: "es2022",
  jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, tsconfig: at("../tsconfig.json"),
  plugins: [{
    name: "preview",
    setup(b) {
      b.onResolve({ filter: /^(next\/|@\/lib\/)/ }, (a) => (swaps[a.path] ? { path: swaps[a.path] } : undefined));
      b.onResolve({ filter: /^server-only$/ }, () => ({ path: "server-only", namespace: "empty" }));
      b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "" }));
      // Media sits beside the page rather than at the site root.
      b.onLoad({ filter: /lib[\\/]exercises\.ts$/ }, (a) => ({ loader: "ts", contents: readFileSync(a.path, "utf8").replace('"../public", ""', '"../public/", ""') }));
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

const from = at("../src/app/globals.css"), source = readFileSync(from, "utf8");
const { css } = await postcss([tailwind({ base: at("..") })]).process(source, { from });
writeFileSync(at("dist/app.css"), `${css}
:root{--font-body:Figtree;--font-heading:"Barlow Condensed"}
/* A computer's scrollbar would take a strip off the phone and push everything to the left. */
@media (max-width: 499px) { * { scrollbar-width: none; } }`);
cpSync(at("../public/movekit"), at("dist/movekit"), { recursive: true });
cpSync(at("../public/zxing"), at("dist/zxing"), { recursive: true });
cpSync(at("shell.html"), at("dist/index.html"));
writeFileSync(at("dist/app.html"), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Barload preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Figtree:wght@300..700&display=swap">
<link rel="stylesheet" href="app.css"></head>
<body><div id="root"><p style="padding:2rem">Loading the preview…</p></div><script src="app.js"></script></body></html>
`);
console.log("Preview built in preview/dist");
