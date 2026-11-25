import { describe, expect, it } from "vitest";
import { STOPWORDS, searchMemories, tokenize } from "../src/search";
import { formatMemoryDate } from "../src/format";
import type { MemoryRow } from "../src/types";

function mem(id: string, content: string, created_at = 1): MemoryRow {
  return { id, content, created_at };
}

describe("tokenize", () => {
  it("lowercases and splits on punctuation", () => {
    expect(tokenize("Hello, World!")).toEqual(["hello", "world"]);
  });

  it("splits on unicode boundaries", () => {
    expect(tokenize("café naïve")).toEqual(["café", "naïve"]);
  });

  it("drops single-char tokens", () => {
    expect(tokenize("a x y zebra")).toEqual(["zebra"]);
  });

  it("drops stopwords", () => {
    expect(tokenize("remember that the port is 4533")).toEqual(["port", "4533"]);
  });

  it("returns [] for empty/stopword-only text", () => {
    expect(tokenize("")).toEqual([]);
    expect(tokenize("the and but")).toEqual([]);
  });
});

describe("STOPWORDS", () => {
  it("contains the memory-meta words", () => {
    for (const w of [
      "remember",
      "remembered",
      "forgot",
      "forget",
      "memory",
      "memories",
      "tell",
      "keep",
      "mind",
    ]) {
      expect(STOPWORDS.has(w)).toBe(true);
    }
  });
});

describe("searchMemories", () => {
  it("returns [] for an empty query", () => {
    expect(searchMemories("", [mem("a", "navidrome port")])).toEqual([]);
  });

  it("returns [] when nothing matches", () => {
    expect(
      searchMemories("zebra", [mem("a", "navidrome port 4533")]),
    ).toEqual([]);
  });

  it("matches on shared tokens", () => {
    const out = searchMemories(
      "what port is navidrome on",
      [
        mem("a", "The user's Navidrome instance runs on :4533"),
        mem("b", "The user prefers dark roast coffee"),
      ],
    );
    expect(out.map((m) => m.id)).toEqual(["a"]);
  });

  it("weights rare tokens above common ones (IDF)", () => {
    const memories = [
      mem("common", "llama.cpp context budget"),
      mem("rare", "llama.cpp vram oom"),
    ];
    // "vram" appears in 1 memory, "context" in 1, "llama.cpp" in 2 —
    // querying both common+rare terms must rank the matching one first.
    const out = searchMemories("llama.cpp vram", memories);
    expect(out[0].id).toBe("rare");
  });

  it("caps results at topN (default 5)", () => {
    const memories = Array.from({ length: 8 }, (_, i) =>
      mem(`m${i}`, `shared topic number ${i}`),
    );
    expect(searchMemories("shared topic", memories)).toHaveLength(5);
    expect(
      searchMemories("shared topic", memories, 3),
    ).toHaveLength(3);
  });

  it("tie-breaks by created_at DESC then id ASC", () => {
    const memories = [
      mem("aaa", "same words", 1),
      mem("bbb", "same words", 3),
      mem("ccc", "same words", 2),
      mem("ddd", "same words", 3),
    ];
    expect(searchMemories("same words", memories).map((m) => m.id)).toEqual([
      "bbb",
      "ddd",
      "ccc",
      "aaa",
    ]);
  });
});

describe("formatMemoryDate", () => {
  it("formats as YYYY-MM-DD in local time", () => {
    const d = new Date(2026, 9, 8); // Oct 8 2026, local
    expect(formatMemoryDate(d.getTime())).toBe("2026-10-08");
  });
});
