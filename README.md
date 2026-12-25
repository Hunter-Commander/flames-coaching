# Barload

A workout app: follow a multi-week program or your own routines, log sets and meals, see progress. Next.js, Postgres (Drizzle) and Better Auth.

## Deploy to Vercel

1. Push this folder to a **private** GitHub repository. It contains licensed video clips, which must not be published as files.
2. In Vercel, choose **Add New > Project** and import the repository. The first deploy fails until steps 3 and 4 are done; that's expected.
3. In the project's **Storage** tab, create a **Neon** Postgres database and connect it. This sets `DATABASE_URL`.
4. In **Settings > Environment Variables**, add `BETTER_AUTH_SECRET`. Generate a value with `openssl rand -base64 32`.
5. **Redeploy.** Each deploy applies database migrations before building.

If you serve the app from more than one domain, list the extra ones in `APP_HOSTS` (comma separated).
Preview deployments use the same database as production unless you turn on Neon's preview branching.

## Run locally

Copy `.env.example` to `.env.local`, fill it in, then:

    npm install
    npm run db:migrate
    npm run dev

After editing `src/lib/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.

## Exercise data and clips

- `src/data/exercises.json`: 711 exercises, reduced from the MoveKit open dataset (CC BY 4.0). Keep the credit shown in the app.
- Icons (`src/components/icon.tsx`, `mail-check.tsx`): Lucide Animated (MIT) and Lucide (ISC). Keep the files in `licenses/`.
- `movekit/` and `public/movekit/`: 12 free sample clips under the MoveKit licence. After buying more, set `MOVEKIT_API_KEY`
  in `.env.local` and run `MOVEKIT_ASSETS_DIR=public/movekit npx movekit import`. They appear in the app automatically.

## Not included

There is no email sending, so no address verification or "forgot password". Both need an email provider.
The app name is set in `src/lib/brand.ts`.

## Preview without a database

`npm run preview` builds `preview/dist`, a browser-only copy of the real pages running on sample data.
Only the database, sign-in and routing are replaced, by the files in `preview/shims`.

## Food data

`src/data/foods.json` comes from the USDA National Nutrient Database, release 28, which is in the public domain. Rebuild it with
`node scripts/build-foods.mjs <folder with the USDA text files>`. `scripts/everyday-foods.json` gives common foods plain names and puts them first in search.

## Barcodes

Scanning runs in the browser with [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), and needs https or localhost for the camera. After upgrading that
package, copy its `dist/reader/zxing_reader.wasm` to `public/zxing/reader-<version>.wasm`. Products are looked up on [Open Food Facts](https://world.openfoodfacts.org)
(Open Database License, credit required). Set `FOOD_FACTS_AGENT` to your app's name and contact before you launch, as they ask.

## Coaching

The app has only the client's side: people join a coach with a private link (`/join/<code>`), then get routines, targets and comments on `/coach`. There are no pages for
coaches, so nothing in the app creates invite links or sends anything. The tables for it (`social_profile`, `coaching`) are kept. A coach's side would need its own access rule:
skip workouts with `hidden` set, and check `share_food` and `share_weight` before showing food or body weight.

A sent routine can have planned weekdays, a start day and a number of weeks. `src/lib/schedule.ts` works out what is due, done and missed. The same goes for a person's own routines, which get their days in the workout builder (`/plans`).

The Workout tab (`/today`) shows one split at a time: planned routines by calendar week, the followed program by program week, and routines with no days.
