// The coach app shows the same exercise pictures and icons, so they are copied over before it starts.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
const from = new URL("../public/", import.meta.url), to = new URL("../coach/public/", import.meta.url);
mkdirSync(new URL("movekit/", to), { recursive: true });
for (const f of readdirSync(from)) if (f.endsWith(".png")) cpSync(new URL(f, from), new URL(f, to));
for (const f of readdirSync(new URL("movekit/", from))) if (f.endsWith(".webp")) cpSync(new URL(`movekit/${f}`, from), new URL(`movekit/${f}`, to));
