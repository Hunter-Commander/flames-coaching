const initialOf = (name: string) => [...name.trim()][0] ?? "?";
/** Only pictures we keep ourselves, never an address from elsewhere. The previews have them inline. */
const ours = (image: string | null | undefined) => (image && /^(\/api\/photo\/|data:image\/jpeg)/.test(image) ? image : null);

/** A person's picture over their initial, which shows when there's none or it can't load. Always beside their name, so it's hidden from screen readers. */
export function Avatar({ name, image, className = "size-11 bg-raised" }: { name: string; image: string | null | undefined; className?: string }) {
  const src = ours(image);
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold uppercase ${className}`}>
      {initialOf(name)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img key={src} src={src} alt="" width={80} height={80} decoding="async" className="absolute inset-0 size-full object-cover" />}
    </span>
  );
}
