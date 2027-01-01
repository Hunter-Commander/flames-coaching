"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PHOTO_LIMIT, questions, type CheckIn, type Feeling } from "@/lib/check-in";
import { saveCheckIn } from "@/lib/check-in-actions";
import { parseNumber } from "@/lib/food";
import { fromKg, toKg, type Unit } from "@/lib/units";
import { useRun } from "@/lib/use-run";
import { Choice } from "./choice";
import { Icon } from "./icon";

/** Redraws a picture small enough to send. Where and when it was taken stays on the phone. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const size of [1200, 900, 600]) {
    const by = Math.min(1, size / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * by); canvas.height = Math.round(picture.height * by);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.8);
    if (url.length <= PHOTO_LIMIT) return url;
  }
  throw new Error("too large");
}

export function CheckInForm({ unit, coach, food, last, now }: { unit: Unit; coach: string | null; food: boolean; last: number | null; now: CheckIn | null }) {
  const router = useRouter(), { busy, run, error } = useRun(), file = useRef<HTMLInputElement>(null);
  const [weight, setWeight] = useState(now ? String(fromKg(now.kg, unit)) : "");
  const [feel, setFeel] = useState<Partial<Record<(typeof questions)[number]["id"], Feeling>>>(now ? { energy: now.energy, sleep: now.sleep, hunger: now.hunger } : {});
  const [note, setNote] = useState(now?.note ?? "");
  // Undefined while it's the one already saved.
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [send, setSend] = useState(!!coach && (!now || !!now.sentTo));
  const [problem, setProblem] = useState("");
  const shown = photo === undefined ? now?.photo : photo;
  const chip = "chip w-full justify-center !bg-raised aria-pressed:!bg-ink";
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      const n = parseNumber(weight), { energy, sleep, hunger } = feel;
      if (!n || toKg(n, unit) < 30 || toKg(n, unit) > 300) return setProblem("Enter your weight today.");
      if (!energy || !sleep || !hunger) return setProblem("Pick an answer for energy, sleep and hunger.");
      setProblem("");
      run(() => saveCheckIn({ kg: toKg(n, unit), energy, sleep, hunger, note, photo, send }), () => router.push("/check-in"));
    }}>
      <section className="stage flex flex-col gap-5 p-edge">
        <label className="flex flex-col gap-1.5"><span className="font-semibold">Weight today ({unit})</span>
          <input className="field" inputMode="decimal" maxLength={6} autoComplete="off" placeholder={last ? `Last time ${fromKg(last, unit)}` : ""} value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^\d.,]/g, ""))} /></label>
        {questions.map((q) => (
          <div key={q.id} role="group" aria-label={q.name}><p className="mb-1.5 font-semibold">{q.name}</p>
            <div className="grid grid-cols-3 gap-3">{(["low", "ok", "high"] as const).map((f) => <button key={f} type="button" className={chip} aria-pressed={feel[q.id] === f} onClick={() => setFeel({ ...feel, [q.id]: f })}>{q.answers[f]}</button>)}</div></div>
        ))}
        <label className="flex flex-col gap-1.5"><span className="font-semibold">Note <span className="font-normal text-muted">(optional)</span></span>
          <textarea className="field min-h-24 py-3" maxLength={500} placeholder="Sore knee, busy week, ate out twice" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="flex flex-col gap-3">
          <p className="font-semibold">Picture <span className="font-normal text-muted">(optional)</span></p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown && <img src={shown} alt="Your picture" width={600} height={800} className="aspect-3/4 w-full max-w-48 rounded-xl object-cover" />}
          <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a picture" onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = "";
            if (f) try { setPhoto(await shrink(f)); setProblem(""); } catch { setProblem("That picture didn't work. Try another one."); }
          }} />
          <div className="flex gap-pair"><button type="button" className="btn-quiet flex-1" onClick={() => file.current?.click()}><Icon name="plus" className="size-5" />{shown ? "Change picture" : "Add a picture"}</button>
            {shown && <button type="button" className="btn-quiet flex-1" onClick={() => setPhoto(null)}>Remove</button>}</div>
        </div>
      </section>
      {coach && <Choice many name="send" on={send} pick={() => setSend(!send)} title={`Send it to ${coach}`} detail={send ? `${coach} sees this weight, your answers, the note and the picture${food ? ", and decides on the calorie suggestion" : ""}.` : "Only you can see it."} />}
      {problem ? <p role="alert" className="text-danger">{problem}</p> : error}
      <button className="btn-primary" disabled={busy}>{send && coach ? "Send check-in" : "Save check-in"}</button>
    </form>
  );
}
