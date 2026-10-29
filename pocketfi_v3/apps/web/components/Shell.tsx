import Link from "next/link";

export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="wrap">
      <nav aria-label="Public">
        <Link href="/">Home</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/tools">Tools</Link>
        <Link href="/learn">Learn</Link>
        <Link href="/legal/privacy">Legal</Link>
      </nav>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
