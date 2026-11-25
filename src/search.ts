import type { MemoryRow } from "./types";

export const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "to",
  "of",
  "in",
  "on",
  "at",
  "for",
  "with",
  "about",
  "and",
  "or",
  "but",
  "that",
  "this",
  "it",
  "its",
  "my",
  "your",
  "our",
  "i",
  "you",
  "he",
  "she",
  "we",
  "they",
  "do",
  "does",
  "did",
  "have",
  "has",
  "had",
  "can",
  "could",
  "should",
  "would",
  "will",
  "just",
  "there",
  "here",
  "what",
  "which",
  "who",
  "when",
  "where",
  "why",
  "how",
  "not",
  "no",
  "yes",
  "remember",
  "remembered",
  "forgot",
  "forget",
  "memory",
  "memories",
  "tell",
  "keep",
  "mind",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export function searchMemories(
  query: string,
  memories: MemoryRow[],
  topN = 5,
): MemoryRow[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || memories.length === 0) return [];
  const tokenized = memories.map((m) => new Set(tokenize(m.content)));
  const df = new Map<string, number>();
  for (const t of new Set(queryTokens)) {
    let count = 0;
    for (const tokens of tokenized) if (tokens.has(t)) count++;
    df.set(t, count);
  }
  const scored = memories
    .map((m, i) => {
      let score = 0;
      for (const t of new Set(queryTokens)) {
        if (tokenized[i].has(t)) score += 1 / (df.get(t) ?? 1);
      }
      return { m, score };
    })
    .filter((s) => s.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.m.created_at - a.m.created_at ||
        (a.m.id < b.m.id ? -1 : a.m.id > b.m.id ? 1 : 0),
    );
  return scored.slice(0, topN).map((s) => s.m);
}
