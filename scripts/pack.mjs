// Makes one folder per app that Vercel can build by itself, for uploading without GitHub: node scripts/pack.mjs <folder>
// The coach app shares code with Flames Coaching, so its folder gets a copy of what it needs.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, ".."), out = resolve(process.argv[2] ?? "");
if (!process.argv[2] || (existsSync(out) && readdirSync(out).length)) throw new Error("Give an empty or new folder.");
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
const swap = (file, pairs) => {
  let text = readFileSync(file, "utf8");
  for (const [from, to] of pairs) { if (!text.includes(from)) throw new Error(`${file} no longer has: ${from}`); text = text.replaceAll(from, to); }
  writeFileSync(file, text);
};
const lock = (dir, edit) => {
  const file = `${dir}/package.json`, pkg = JSON.parse(readFileSync(file, "utf8"));
  delete pkg.workspaces;
  // Only for working on the code, so Vercel has less to install.
  for (const d of ["drizzle-kit", "esbuild"]) delete pkg.devDependencies[d];
  edit(pkg);
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  // Starts from the current lock file, so the versions stay the ones that were tested.
  cpSync(`${root}/package-lock.json`, `${dir}/package-lock.json`);
  execFileSync("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: dir, stdio: "inherit" });
  // An optional extra of the sign-in library would still bring drizzle-kit along.
  const at = `${dir}/package-lock.json`, tree = JSON.parse(readFileSync(at, "utf8"));
  for (const name of Object.keys(tree.packages)) if (/^node_modules\/(drizzle-kit|esbuild|tsx|@esbuild|@esbuild-kit|@drizzle-team)(\/|$)/.test(name)) delete tree.packages[name];
  writeFileSync(at, JSON.stringify(tree, null, 2) + "\n");
};
const put = (dir, from, to = from) => cpSync(`${root}/${from}`, `${dir}/${to}`, { recursive: true });

const app = `${out}/flamescoaching`, coach = `${out}/flamescoach`;
mkdirSync(app, { recursive: true });
mkdirSync(coach, { recursive: true });

for (const f of files) if (!/^drizzle\.config\.ts$|^(coach|preview)\/|^scripts\/(?!migrate\.mjs$)/.test(f)) put(app, f);
lock(app, (pkg) => { for (const s of ["dev:coach", "preview", "db:generate"]) delete pkg.scripts[s]; pkg.scripts.typecheck = "tsc --noEmit"; });

for (const f of files) {
  if (f.startsWith("coach/")) put(coach, f, f.slice(6));
  else if (/^(src\/(?!app\/)|movekit\/|licenses\/)/.test(f) || /^public\/([^/]+\.png|movekit\/.+\.webp)$/.test(f)) put(coach, f);
}
put(coach, "src/app/globals.css", "src/globals.css");
put(coach, "package.json");
swap(`${coach}/app/globals.css`, [["../../src/app/globals.css", "../src/globals.css"], ["../../src/", "../src/"]]);
swap(`${coach}/tsconfig.json`, [["../src/*", "./src/*"], ['    "../preview/coach.tsx",\n', ""]]);
swap(`${coach}/next.config.ts`, [['"../.env.local"), root = resolve(import.meta.dirname, "..")', '".env.local"), root = import.meta.dirname'], ["  // Shared code lives in ../src.\n", ""]]);
lock(coach, (pkg) => {
  pkg.name = "flamescoach";
  pkg.scripts = { dev: "next dev -p 3001", build: "next build", start: "next start -p 3001", typecheck: "tsc --noEmit" };
});
console.log(`Ready in ${out}`);
