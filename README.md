# Flames Coaching

A workout app: follow a multi-week program or your own routines, log sets and meals, see progress. Next.js, Postgres (Drizzle) and Better Auth.

## Deploy to Vercel

1. Import this repository, or push the folder to your own. The MoveKit clips may not be published as files, so a public copy leaves out `movekit/` and `public/movekit/`, and the contact address in `src/lib/brand.ts` is empty there.
   To bring them back, run `MOVEKIT_ASSETS_DIR=public/movekit npx movekit import` and fill in `CONTACT_EMAIL`. Only commit the clips to a **private** repository.
2. In Vercel, choose **Add New > Project** and import the repository. The first deploy fails until steps 3 and 4 are done; that's expected.
3. In the project's **Storage** tab, create a **Neon** Postgres database and connect it. This sets `DATABASE_URL`.
4. In **Settings > Environment Variables**, add `BETTER_AUTH_SECRET`. Generate a value with `openssl rand -base64 32`.
5. **Redeploy.** Each deploy applies database migrations before building.

For speed, keep the database and both apps in the same region, since each page asks the database several things. The Neon database is in Singapore, so `vercel.json` and `coach/vercel.json` run both apps there (`sin1`). If the database moves, change the region in both.

If you serve the app from more than one domain, list the extra ones in `APP_HOSTS` (comma separated).
Preview deployments use the same database as production unless you turn on Neon's preview branching.

### Without GitHub

`node scripts/pack.mjs <empty folder>` makes one self-contained folder per app. Zip each one and drop it on [vercel.com/drop](https://vercel.com/drop). Add the storage and environment variables as described here, then deploy again. The coach folder needs no Root Directory setting.

### The coach app

It is a second Vercel project made from the same repository. Deploy Flames Coaching first, since that one sets up the database.

1. Choose **Add New > Project** and import the same repository again. Name it something like `flamescoach`.
2. Set **Root Directory** to `coach`. Leave "Include files outside the root directory" on.
3. Add three environment variables: `DATABASE_URL` and `BETTER_AUTH_SECRET` with the same values as Flames Coaching, and `BARLOAD_URL` with Flames Coaching's address, such as `https://flamescoaching.vercel.app`.
4. Deploy. Invite links made here open at `BARLOAD_URL`, so change it if Flames Coaching moves to another domain.

### Password reset emails

Optional. "Forgot password?" appears on the sign-in pages once both values are set in both Vercel projects and they're redeployed. With Gmail:

1. Turn on 2-Step Verification for the Gmail account that should send the emails.
2. Make an app password at https://myaccount.google.com/apppasswords.
3. Set `MAIL_USER` to the Gmail address and `MAIL_PASSWORD` to the app password. People see that address as the sender.

For another provider, also set `MAIL_HOST`, such as `smtp.example.com:465`.

### Google sign-in

Optional. The Google button appears once both keys are set, and both apps can share one pair.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and open **Google Auth Platform**. Fill in the app name and contact email, and choose **External** as the audience.
2. Under **Clients**, create an OAuth client of type **Web application**.
3. Add one **Authorized redirect URI** per app address, exactly as people open it:
   - `https://<client app address>/api/auth/callback/google`
   - `https://<coach app address>/api/auth/callback/google`
   - For your own computer: `http://localhost:3000/api/auth/callback/google` and `http://localhost:3001/api/auth/callback/google`
4. Add the client's ID and secret to **both** Vercel projects as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy each.
5. Under **Audience**, publish the app. Until then only the test users you list can sign in with Google.

Vercel preview deployments have changing addresses, which Google refuses, so use email there.
Someone who already has a password connects Google in Settings. It never joins an existing account by itself, because email addresses aren't checked at sign-up.

### Notion

Nothing to set up on Vercel. Each coach connects their own Notion under Settings in Flames Coach, with the token of an internal connection they make there and one page shared with it.
Every client then gets a page under that one, made when they join, with a page inside it for each workout the coach makes for them or sends them.

- `src/lib/notion.ts` compares what should be in Notion with what was written last (`notion_page`) and writes the difference. Anything that changes a client or their routines only has to call `updateNotion`.
- The coach can switch off two extras: a training log with a page per finished workout (written once, since finished workouts don't change, and emptied when the client hides or deletes it), and a weekly summary on the client's page. `notion_week` keeps each week as it was, because plans change later.
- It runs after the answer has gone out, so nobody waits for Notion. `/api/daily` makes up for runs that failed.
- Only blocks the connection made are replaced. Pages are never deleted: when a client leaves or a workout is taken back, the page says so.
- Tokens are encrypted with `BETTER_AUTH_SECRET`, so both apps need the same one. Changing it means coaches have to connect again.
- To test without Notion, set `NOTION_API_URL` to a stand-in server. It's ignored on Vercel.

## Run locally

Copy `.env.example` to `.env.local`, fill it in, then:

    npm install
    npm run db:migrate
    npm run dev          # Flames Coaching, on port 3000
    npm run dev:coach    # Flames Coach, on port 3001

After editing `src/lib/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.

## Exercise data and clips

- `src/data/exercises.json` and `exercise-steps.json`: 2,818 exercises, written by `scripts/build-exercises.mjs`. Do not edit them by hand.
  Sources: the MoveKit open dataset (CC BY 4.0), Free Exercise DB (public domain), Longhaul Fitness (MIT) and our own list of grips,
  angles and stances in `scripts/exercises/variations.mjs`, and current popular lifts in `trending.mjs`. Keep the credit shown in the app and the file in `licenses/`.
- To rebuild, put the three downloads in one folder as `movekit.json`, `free.json` and `longhaul.json`, then run
  `node scripts/build-exercises.mjs <folder>`. It stops if a slug in the current file would disappear, because saved workouts use them.
- `src/lib/exercise-search.ts` holds the gym words, short forms and grips that search understands. `npm run test:search` checks it.
- Icons (`src/components/icon.tsx`, `coach/components/mail-check.tsx`): Lucide Animated (MIT) and Lucide (ISC). Keep the files in `licenses/`.
- `movekit/` and `public/movekit/`: 12 free sample clips under the MoveKit licence. After buying more, set `MOVEKIT_API_KEY`
  in `.env.local` and run `MOVEKIT_ASSETS_DIR=public/movekit npx movekit import`. They appear in the app automatically.

## Not included

There is no email sending, so no address verification or "forgot password". Both need an email provider.
The app name is set in `src/lib/brand.ts`.

## Preview without a database

`npm run preview` builds `preview/dist` and `preview/dist-coach`, browser-only copies of the real pages of each app, kept in the browser. They start blank, like a new account; **Fill with samples** adds made-up data. Set `PREVIEW_SAMPLES=1` to build them already filled, for tests.
Only the database, sign-in and routing are replaced, by the files in `preview/shims`.

## Food data

`src/data/foods.json` comes from two public domain USDA tables: single foods from the National Nutrient Database, release 28, and cooked dishes from FNDDS 2021-2023 ("Survey foods", CSV, at https://fdc.nal.usda.gov/download-datasets). Rebuild it with
`node scripts/build-foods.mjs <folder with the release 28 text files> <folder with the FNDDS CSV files>`. `scripts/everyday-foods.json` gives common foods plain names and puts them first in search, and `scripts/everyday-dishes.json` does the same for dishes, with the size to start from and other names people use.

Typing "2 roti, 200 g paneer" is read in `src/lib/food-parse.ts` and matched in `src/lib/foods.ts`.

## Barcodes

Scanning runs in the browser with [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), and needs https or localhost for the camera. After upgrading that
package, copy its `dist/reader/zxing_reader.wasm` to `public/zxing/reader-<version>.wasm`. Products are looked up on [Open Food Facts](https://world.openfoodfacts.org)
(Open Database License, credit required). Set `FOOD_FACTS_AGENT` to your app's name and contact before you launch, as they ask.

## Coaching

Coaching is two apps on one database. Clients use Flames Coaching: they join with a coach's private link (`/join/<code>`) and get routines, targets and comments on `/coach`.
Coaches use Flames Coach, in `coach/`, with its own address and sign-in. Flames Coaching has no screens or code for coaches.

- `src/` holds what both apps share. `@/` points there from either app; `~/` is the coach app's own folder.
- `coachedBy` in `coach/lib/queries.ts` is the single rule for a coach's access to workouts, so any new screen that shows them should go through it. Hidden workouts are left out.
- Profile photos: Google's is copied into `user_photo` at sign-in, and an uploaded one always wins. A removed photo stays removed. `/api/photo/<random id>` is open to whoever has the address, because an invite shows the coach before signing in.
- Food and body weight need the client's switch, and the food switch also lets the coach set daily targets. Clients never see the coach's training.
- Coaching is only turned on by choice: with a new account made in the coach app, or on its set-up page for someone who already uses Flames Coaching.

New people meet `/welcome` before their Workout tab: name, age, sex, height, weight, activity and goal, or **Skip for now**. The answers live in `intake`, today's weight in
`body_weight`, and the targets worked out by `suggestTargets` (Mifflin-St Jeor) in `food_target`, unless a coach set those. Nobody under 18 gets calorie numbers. A coach sees the answers
only while the client shares them, through `getClientDetails` in `coach/lib/queries.ts`.

`/food/plan` turns the targets into a day of meals. The recipes, their allergens and the portion sizing are in `src/lib/meal-plan.ts`, using foods from the same USDA list as the food log.
When you add a food there, list everything in it someone could be allergic to. What people eat and leave out is in `eating`, and coaches see it under the same switch.

A sent routine can have planned weekdays, a start day and a number of weeks. `src/lib/schedule.ts` works out what is due, done and missed. The same goes for a person's own routines, which get their days in the workout builder (`/plans`).

The Workout tab (`/today`) shows one split at a time: planned routines by calendar week, the followed program by program week, and routines with no days.
