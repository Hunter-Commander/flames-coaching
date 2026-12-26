"use client";
import { useEffect, useRef, useState } from "react";
import { readCode } from "@/lib/barcode";
import { cue } from "@/lib/feedback";

type Props = { busy: boolean; onCode: (code: string, format?: string) => void };
type Reader = (image: Blob | ImageData) => Promise<{ text: string; format: string } | null>;

let reader: Promise<Reader> | undefined;
/** The reader is about 1 MB, so it only loads once someone scans. It is served by this app, not a CDN. */
const loadReader = () => (reader ??= import("zxing-wasm/reader").then(async ({ prepareZXingModule, readBarcodes, ZXING_WASM_VERSION }) => {
  await prepareZXingModule({ overrides: { locateFile: () => new URL(`${location.pathname.endsWith(".html") ? "." : ""}/zxing/reader-${ZXING_WASM_VERSION}.wasm`, location.href).href }, fireImmediately: true });
  return async (image: Blob | ImageData) => {
    const hits = await readBarcodes(image, { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], tryHarder: true, maxNumberOfSymbols: 1 });
    const hit = hits.find((h) => h.isValid);
    return hit ? { text: hit.text, format: String(hit.format) } : null;
  };
}).catch((e) => { reader = undefined; throw e; }));

const problems: Record<string, string> = {
  NotAllowedError: "The camera is blocked for this site. Allow it in your browser's site settings, or use a photo or the number instead.",
  NotFoundError: "No camera found. Use a photo or type the number instead.",
  NotReadableError: "Another app is using the camera. Close it and try again, or use a photo.",
};

export function BarcodeScanner({ busy, onCode }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "live" | "off">("starting");
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const send = useRef(onCode);
  useEffect(() => { send.current = onCode; });

  useEffect(() => {
    let stream: MediaStream | undefined, over = false, timer: ReturnType<typeof setTimeout>;
    const canvas = document.createElement("canvas"), draw = canvas.getContext("2d", { willReadFrequently: true })!;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
        const read = loadReader();
        read.catch(() => {});
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (over) return stream.getTracks().forEach((t) => t.stop());
        const view = video.current!, decode = await read;
        view.srcObject = stream;
        await view.play();
        if (over) return;
        setState("live");
        let seen = "";
        const look = async () => {
          if (over) return;
          if (view.videoWidth && document.visibilityState === "visible") {
            // Shrink large frames so older phones keep up.
            const scale = Math.min(1, 1280 / view.videoWidth);
            canvas.width = view.videoWidth * scale; canvas.height = view.videoHeight * scale;
            draw.drawImage(view, 0, 0, canvas.width, canvas.height);
            const hit = await decode(draw.getImageData(0, 0, canvas.width, canvas.height)).catch(() => null);
            if (over) return;
            // Two matching reads in a row, so a blurry frame can't pick the wrong product.
            if (hit && hit.text === seen && readCode(hit.text, hit.format)) {
              over = true;
              cue("done");
              stream?.getTracks().forEach((t) => t.stop());
              return send.current(hit.text, hit.format);
            }
            seen = hit?.text ?? seen;
          }
          timer = setTimeout(look, 120);
        };
        look();
      } catch (e) {
        if (over) return;
        stream?.getTracks().forEach((t) => t.stop());
        setState("off");
        setMessage(problems[(e as Error)?.name] ?? "The scanner couldn't start. Use a photo or type the number instead.");
      }
    })();
    return () => { over = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  async function photo(file: File | undefined) {
    if (!file) return;
    setMessage("");
    try {
      const hit = await (await loadReader())(file);
      if (hit) send.current(hit.text, hit.format); else setMessage("No barcode found in that photo. Try closer, flat and in good light.");
    } catch { setMessage("That photo couldn't be read. Try another one, or type the number."); }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto pt-1">
      {state !== "off" && (
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-2xl bg-bg">
          <video ref={video} muted playsInline aria-label="Camera view" className="size-full object-cover" />
          <div aria-hidden className="absolute inset-x-[10%] inset-y-[27%] rounded-2xl border-2 border-ink shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]" />
          <p role="status" className="absolute inset-x-0 bottom-3 text-center font-medium">{busy ? "Looking it up…" : state === "live" ? "Hold the barcode inside the frame" : "Starting the camera…"}</p>
        </div>
      )}
      {message && <p role="alert" className="rounded-xl bg-raised px-4 py-3">{message}</p>}
      <label className="btn-quiet w-full cursor-pointer has-focus-visible:outline-2">Use a photo
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <form className="flex items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (readCode(typed)) { setMessage(""); send.current(typed); } else setMessage("That number isn't a complete barcode. Check the digits, including the small ones at each end.");
      }}>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">Barcode number<input className="field" inputMode="numeric" autoComplete="off" maxLength={16} value={typed} onChange={(e) => setTyped(e.target.value.replace(/[^\d\s-]/g, ""))} /></label>
        <button className="btn-primary" disabled={busy || !typed}>Look up</button>
      </form>
      <p className="text-sm text-muted">The camera picture stays on your device. Only the barcode number is looked up.</p>
    </div>
  );
}
