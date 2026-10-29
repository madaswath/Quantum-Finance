import { Shell } from "@/components/Shell";

const pages: Record<string, string> = {
  terms: "Terms",
  refund: "Refunds",
  cancellation: "Cancellation",
};

export default async function LegalPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return (
    <Shell title={pages[page] || "Legal"}>
      <p>This page keeps the previous policy URL reachable.</p>
    </Shell>
  );
}
