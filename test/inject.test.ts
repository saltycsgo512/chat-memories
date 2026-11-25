import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addMemory, getDb } from "../src/db";
import { buildMemoryBlock } from "../src/inject";
import {
  MEMORY_TOOL_MESSAGES,
  addMemory as barrelAdd,
  buildMemoryBlock as barrelBlock,
  deleteMemory,
  getMemoryTools,
  handleMemoryTool,
  listMemories,
  prepareMemoryContent,
} from "../src/index";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "cm-inject-"));
  getDb(path.join(dir, "test.db"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("buildMemoryBlock", () => {
  it("returns null for an empty store", () => {
    expect(buildMemoryBlock("navidrome port")).toBeNull();
  });

  it("returns null when nothing matches", () => {
    addMemory("The user's Navidrome runs on :4533");
    expect(buildMemoryBlock("coffee preferences")).toBeNull();
  });

  it("returns null for a stopword-only query", () => {
    addMemory("The user's Navidrome runs on :4533");
    expect(buildMemoryBlock("remember that the")).toBeNull();
  });

  it("returns the [MEMORY] block with header, dated lines, and footer", () => {
    addMemory("The user's Navidrome runs on :4533");
    const block = buildMemoryBlock("what port is navidrome on");
    expect(block).not.toBeNull();
    expect(block).toContain("[MEMORY]");
    expect(block).toContain(
      "Facts the user has asked you to remember, from previous conversations:",
    );
    expect(block).toMatch(/- \(\d{4}-\d{2}-\d{2}\) The user's Navidrome runs on :4533/);
    expect(block).toContain(
      "Use them when relevant. They may be outdated — the user can correct or forget them.",
    );
  });
});

describe("src/index barrel", () => {
  it("re-exports the public API", () => {
    expect(barrelAdd).toBe(addMemory);
    expect(barrelBlock).toBe(buildMemoryBlock);
    expect(typeof getMemoryTools).toBe("function");
    expect(typeof handleMemoryTool).toBe("function");
    expect(typeof listMemories).toBe("function");
    expect(typeof deleteMemory).toBe("function");
    expect(typeof prepareMemoryContent).toBe("function");
    expect(MEMORY_TOOL_MESSAGES.memory_add).toBe("Saved a memory");
  });
});
