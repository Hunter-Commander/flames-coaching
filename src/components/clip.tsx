"use client";
import { useEffect, useRef, useState } from "react";

/** A silent looping demo. Stays on the poster if the video fails or the person prefers less motion. */
export function Clip({ video, poster, name }: { video: string; poster: string; name: string }) {
  const [play, setPlay] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => setPlay(!matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => { if (play) ref.current?.play().catch(() => {}); }, [play]);
  return (
    <div className="aspect-video overflow-hidden rounded-lg bg-surface">
      {play ? (
        <video ref={ref} src={video} poster={poster} muted loop playsInline onError={() => setPlay(false)}
          className="size-full object-cover" aria-label={`${name} demonstration`} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt={`${name} demonstration`} className="size-full object-cover" />
      )}
    </div>
  );
}
