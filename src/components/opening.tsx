import { Flame } from "./logo";

/**
 * Runs before the first paint, once each time the app is opened. It's sent to the browser as text, so it can't use
 * anything from outside itself. The movement is CSS (see "Opening" in globals.css): that stays smooth while the page is
 * still starting up, and always ends. This only measures where the logo is.
 */
export function startOpening() {
  const d = document, root = d.documentElement;
  try { if (sessionStorage.opened) return; sessionStorage.opened = "1"; } catch { return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.dataset.opening = "fade";
  setTimeout(() => { delete root.dataset.opening; }, 2200);
  const aim = () => {
    const to = d.querySelector(".logo-flame")?.getBoundingClientRect(), flame = d.querySelector<HTMLElement>(".opening-flame");
    if (!to || !flame || !to.height || to.top < 0 || to.top > innerHeight / 3) return;
    // It grows from its middle, so the middle is right even while it breathes.
    const from = flame.getBoundingClientRect(), x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
    root.style.setProperty("--fly", `translate(${x}px, ${y}px) scale(${to.height / flame.offsetHeight})`);
    root.dataset.opening = "fly";
  };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", aim); else aim();
}

export const Opening = ({ script = true }: { script?: boolean }) => (
  <>
    {script && <script dangerouslySetInnerHTML={{ __html: `(${startOpening.toString()})()` }} />}
    <div className="opening" aria-hidden="true" />
    <div className="opening-flame" aria-hidden="true"><Flame className="h-full" /></div>
  </>
);
