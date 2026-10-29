import { Shell } from "@/components/Shell";

export default function LearnArticle({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Shell title="Article">
      <ArticleSlug params={params} />
    </Shell>
  );
}

async function ArticleSlug({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <p>This article keeps the slug <span className="amount">{slug}</span>.</p>;
}
