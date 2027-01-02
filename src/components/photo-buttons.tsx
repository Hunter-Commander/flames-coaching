"use client";
import { useRef, useState } from "react";
import { savePhoto, takeGooglePhoto } from "@/lib/photo-actions";
import { useRun } from "@/lib/use-run";
import { Icon } from "./icon";

const SIZE = 400;
/** Cuts a square out of the middle, a little higher on tall pictures because that's where faces are. Where and when it was taken stays on the phone. */
async function square(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" }), canvas = document.createElement("canvas"), side = Math.min(picture.width, picture.height);
  canvas.width = canvas.height = SIZE;
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff"; draw.fillRect(0, 0, SIZE, SIZE);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(picture, (picture.width - side) / 2, (picture.height - side) * 0.35, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function PhotoButtons({ has, google }: { has: boolean; google: boolean }) {
  const { busy, run, error } = useRun(), file = useRef<HTMLInputElement>(null), [problem, setProblem] = useState("");
  const go = (job: Parameters<typeof run>[0]) => { setProblem(""); run(job); };
  return (
    <div className="flex flex-col gap-3">
      <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        try { const photo = await square(f); go(() => savePhoto(photo)); } catch { setProblem("That photo didn't work. Try another one."); }
      }} />
      <div className="flex flex-wrap gap-pair">
        <button type="button" className="btn-quiet" disabled={busy} onClick={() => file.current?.click()}><Icon name="plus" className="size-5" />{has ? "Change photo" : "Add photo"}</button>
        {google && <button type="button" className="btn-quiet" disabled={busy} onClick={() => go(takeGooglePhoto)}>Use Google photo</button>}
        {has && <button type="button" className="btn-text !min-h-11" aria-label="Remove photo" disabled={busy} onClick={() => go(() => savePhoto(null))}>Remove</button>}
      </div>
      {problem ? <p role="alert" className="text-danger">{problem}</p> : error}
    </div>
  );
}
