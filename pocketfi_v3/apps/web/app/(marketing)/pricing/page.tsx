import { Shell } from "@/components/Shell";

export default function PricingPage() {
  return (
    <Shell title="Pricing">
      <article className="card">
        <h2>Free</h2>
        <p className="amount">₹0.00</p>
        <p className="muted">GST treatment is unconfirmed.</p>
      </article>
      <article className="card">
        <h2>Pro</h2>
        <p className="amount">₹69.00 / month</p>
        <p>14-day trial, then Free unless you stay on Pro.</p>
        <p className="muted">GST treatment is unconfirmed.</p>
      </article>
    </Shell>
  );
}
