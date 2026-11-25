import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addMemory,
  deleteMemory,
  getDb,
  getMemory,
  listMemories,
  prepareMemoryContent,
  updateMemory,
} from "../src/db";

let dir: string;
let dbFile: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "cm-memdb-"));
  dbFile = path.join(dir, "test.db");
  getDb(dbFile);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("prepareMemoryContent", () => {
  it("trims content", () => {
    expect(prepareMemoryContent("  hello  ")).toBe("hello");
  });

  it("passes short content through unchanged (after trim)", () => {
    expect(prepareMemoryContent("a fact")).toBe("a fact");
  });

  it("truncates over-500-char content to 499 chars + ellipsis", () => {
    const out = prepareMemoryContent("a".repeat(501));
    expect(out).toBe(`${"a".repeat(499)}…`);
    expect(out.length).toBe(500);
  });

  it("keeps exactly-500-char content intact", () => {
    expect(prepareMemoryContent("a".repeat(500))).toBe("a".repeat(500));
  });
});

describe("addMemory", () => {
  it("inserts and returns created: true", () => {
    const { id, created } = addMemory("The user's Navidrome runs on :4533");
    expect(created).toBe(true);
    expect(id).toHaveLength(36);
    expect(getMemory(id)?.content).toBe("The user's Navidrome runs on :4533");
  });

  it("dedupes case-insensitively on trimmed content", () => {
    const first = addMemory("  a fact  ");
    const second = addMemory("A FACT");
    expect(second.created).toBe(false);
    expect(second.id).toBe(first.id);
    expect(listMemories()).toHaveLength(1);
  });

  it("stores the trimmed/capped content", () => {
    const { id } = addMemory("  " + "x".repeat(600) + "  ");
    expect(getMemory(id)?.content).toBe(`${"x".repeat(499)}…`);
  });
});

describe("updateMemory", () => {
  it("sets content and returns the updated row", () => {
    const { id } = addMemory("port is 4533");
    const row = updateMemory(id, "port is 4534");
    expect(row?.content).toBe("port is 4534");
    expect(getMemory(id)?.content).toBe("port is 4534");
  });

  it("caps updated content at 500 chars", () => {
    const { id } = addMemory("short");
    const row = updateMemory(id, "y".repeat(600));
    expect(row?.content).toBe(`${"y".repeat(499)}…`);
  });

  it("does not dedup — an update landing on another row's content keeps both", () => {
    addMemory("same fact");
    const { id } = addMemory("other fact");
    updateMemory(id, "same fact");
    expect(listMemories()).toHaveLength(2);
  });

  it("returns undefined for an unknown id", () => {
    expect(updateMemory("nope", "x")).toBeUndefined();
  });
});

describe("listMemories", () => {
  it("orders newest first", () => {
    addMemory("one");
    addMemory("two");
    addMemory("three");
    expect(listMemories().map((m) => m.content)).toEqual([
      "three",
      "two",
      "one",
    ]);
  });

  it("honors limit", () => {
    addMemory("one");
    addMemory("two");
    expect(listMemories(1)).toHaveLength(1);
    expect(listMemories(1)[0].content).toBe("two");
  });
});

describe("deleteMemory", () => {
  it("returns true and removes the row", () => {
    const { id } = addMemory("gone");
    expect(deleteMemory(id)).toBe(true);
    expect(getMemory(id)).toBeUndefined();
  });

  it("returns false for an unknown id", () => {
    expect(deleteMemory("nope")).toBe(false);
  });
});
