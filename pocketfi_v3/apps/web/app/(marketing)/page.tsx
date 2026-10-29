import { Shell } from "@/components/Shell";

export default function HomePage() {
  return (
    <Shell title="See where your money goes">
      <p>PocketFi is a personal finance workspace for India. It is educational. It is not investment advice.</p>
      <p className="amount">A new account starts a 14-day Pro trial, then continues on Free.</p>
      <p><a href="/pricing">See Free and Pro</a></p>
    </Shell>
  );
}
