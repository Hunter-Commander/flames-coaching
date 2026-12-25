import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-24">
      <h1>Nothing here</h1>
      <p className="text-muted">This page doesn&apos;t exist, or it was deleted.</p>
      <Link href="/today" className="btn-primary">Go to today</Link>
    </main>
  );
}
