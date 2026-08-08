import {Insight} from '../../core/models/insight';

const MAX_ARTHUR_INSIGHT_CHARS = 120;

/** Arthur personality contract: calm, precise, numerical, max 120 chars. */
export function formatArthurInsight(insight: Insight | undefined, fallback: string): string {
  const raw = insight?.description?.trim() || insight?.summary?.trim() || insight?.title?.trim();
  if (!raw) return truncateArthurInsight(fallback);
  return truncateArthurInsight(raw);
}

export function truncateArthurInsight(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_ARTHUR_INSIGHT_CHARS) return trimmed;
  return `${trimmed.slice(0, MAX_ARTHUR_INSIGHT_CHARS - 1)}…`;
}
