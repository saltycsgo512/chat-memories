import { formatMemoryDate } from "./format";
import { listMemories } from "./db";
import { searchMemories } from "./search";

export function buildMemoryBlock(lastUserText: string): string | null {
  const matches = searchMemories(lastUserText, listMemories());
  if (matches.length === 0) return null;
  const lines = matches.map(
    (m) => `- (${formatMemoryDate(m.created_at)}) ${m.content}`,
  );
  return `[MEMORY]\nFacts the user has asked you to remember, from previous conversations:\n${lines.join("\n")}\nUse them when relevant. They may be outdated — the user can correct or forget them.`;
}
