import Link from "next/link";
import { APP_NAME, COACH_NAME, CONTACT_EMAIL } from "@/lib/brand";
import { Logo } from "./logo";

const updated = "January 2, 2027";
const privacy: [string, string[]][] = [
  ["What we keep", [
    "Your name, email and password. The password is scrambled, so nobody can read it. If you use Google, we keep the name, email and profile picture Google gives us.",
    "A profile photo, if you add one or Google gives us one. Your coach or your clients see it beside your name, and so does anyone who opens a coach's invite link. You can change or remove it in Settings.",
    "What you enter: age, sex, height, weight, activity and goal, what you eat and avoid, food logs, workouts, routines, notes, comments and likes. Weekly check-ins hold your weight, answers, a note and a picture if you add one.",
    "When you sign in, your IP address and browser type, to keep accounts safe and limit password guessing.",
  ]],
  ["What we use it for", [
    "To run the apps: showing your training, working out calorie targets and meal plans, and connecting you with your coach. We don't sell it, show ads or track you on other sites.",
  ]],
  ["What a coach sees", [
    "You only have a coach if you open their invite link and join. They then see your name, your finished workouts (except ones you hide) and your comments on them.",
    "Your age, sex, height, starting weight, activity, goal and eating choices are shared only if you say yes when asked. Your food log and body weight are off until you turn them on. Exercise notes are never shared.",
    "A weekly check-in goes to your coach only if you choose to send it. They then see that weight, your answers, the note and the picture. Pictures are made smaller on your phone first, which also removes where they were taken.",
    "You can change this or leave your coach at any time, under Coach.",
  ]],
  ["Who else handles it", [
    "Vercel runs the apps and Neon stores the database, both in Singapore. Google is involved if you sign in with Google.",
    "When you scan a barcode, only its number goes to Open Food Facts. The camera picture stays on your phone.",
    "If a coach turns on notifications, their browser's own service (from Google, Apple, Mozilla or Microsoft) delivers them. They name the client and can include a comment. The text is encrypted on the way.",
    "If a coach connects their own Notion, we copy each client's name, the day they joined and the workouts the coach makes for them into it, with any note the coach sent along. The coach can also have a log there of the workouts the client finishes, with weights, reps and how each week went. Workouts a client hides are left out, and taken out if they were already there. Food, body weight and check-ins never go there. That copy belongs to the coach, so deleting your account here doesn't remove it. Ask your coach for that.",
  ]],
  ["Cookies and your device", [
    "Cookies keep you signed in and remember your time zone and meal choices. Your device also stores sound settings and sets that haven't been saved yet. None of it is for advertising.",
  ]],
  ["How long we keep it", [
    "Until you delete it. Settings, then Delete account, removes your account and everything in it straight away. Our database host may hold backups for a short time after that.",
  ]],
];
const terms: [string, string[]][] = [
  ["Who can use the apps", ["You need to be at least 13. If you're under 18, ask a parent or guardian first. Keep your password to yourself."]],
  ["Not medical advice", [
    "Workouts, calorie targets and meal plans are general guidance worked out from averages. Talk to a doctor before you start if you're pregnant, injured, have a health condition or have had an eating disorder. Stop if something hurts.",
    "Food values and allergen filters can be wrong or out of date. Always read the label.",
  ]],
  ["Coaches", ["Coaches are responsible for the advice they give and for keeping what clients share private. Any payment or agreement between a coach and a client is between the two of them."]],
  ["Fair use", ["Don't use the apps to harass people, break the law, get into accounts that aren't yours or overload the service. We may close accounts that do."]],
  ["Your content", ["What you enter stays yours. You let us store it and show it to the people you share it with, so the apps can work."]],
  ["No guarantees", ["We try to keep the apps running and your data safe, but we can't promise they'll always work or be free of mistakes. Nothing here takes away rights the law gives you."]],
];

export function Legal({ page, coach }: { page: "privacy" | "terms"; coach?: boolean }) {
  const other = page === "privacy" ? "terms" : "privacy";
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-4 pb-14 pt-[calc(1rem+env(safe-area-inset-top))]">
      <header><Link href="/" className="inline-flex min-h-11 items-center"><Logo coach={coach} /></Link></header>
      <main className="panel flex flex-col gap-7 p-edge sm:p-10">
        <div><h1>{page === "privacy" ? "Privacy" : "Terms"}</h1>
          <p className="mt-2 text-muted">{page === "privacy" ? `How ${APP_NAME} and ${COACH_NAME} handle your information.` : `The rules for using ${APP_NAME} and ${COACH_NAME}. By making an account you agree to them.`} Last updated {updated}.</p></div>
        {(page === "privacy" ? privacy : terms).map(([title, text]) => <section key={title} className="flex flex-col gap-2"><h2>{title}</h2>{text.map((t) => <p key={t}>{t}</p>)}</section>)}
        <section className="flex flex-col gap-2"><h2>Changes and questions</h2><p>If this page changes, the date at the top changes too.{CONTACT_EMAIL && <> Questions, or want a copy of your data? Write to <a className="link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</>}</p>
          <p><Link href={`/${other}`} className="link">{other === "terms" ? "Read the terms" : "Read the privacy page"}</Link></p></section>
      </main>
    </div>
  );
}
