import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "../src/db";
import {
  MEMORY_TOOL_MESSAGES,
  getMemoryTools,
  handleMemoryTool,
} from "../src/tools";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "cm-tools-"));
  getDb(path.join(dir, "test.db"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("getMemoryTools", () => {
  it("returns the five memory tools with valid shapes", () => {
    const tools = getMemoryTools();
    expect(tools.map((t) => t.function.name)).toEqual([
      "memory_add",
      "memory_forget",
      "memory_list",
      "memory_search",
      "memory_update",
    ]);
    for (const t of tools) {
      expect(t.type).toBe("function");
      expect(t.function.description.length).toBeGreaterThan(0);
      expect(t.function.parameters.type).toBe("object");
    }
  });
});

describe("MEMORY_TOOL_MESSAGES", () => {
  it("has a display message for every tool", () => {
    for (const t of getMemoryTools()) {
      expect(MEMORY_TOOL_MESSAGES[t.function.name]).toBeTruthy();
    }
  });
});

describe("handleMemoryTool", () => {
  it("round-trips add → search → list → update → forget", () => {
    expect(
      handleMemoryTool("memory_add", {
        content: "The user's Navidrome runs on :4533",
      }),
    ).toBe("Saved.");

    const searchOut = handleMemoryTool("memory_search", {
      query: "navidrome port",
    });
    expect(searchOut).toMatch(
      /^Found 1:\n- \S+ \(\d{4}-\d{2}-\d{2}\) The user's Navidrome runs on :4533$/,
    );
    const id = searchOut.split("\n")[1].slice(2, 38);

    expect(handleMemoryTool("memory_list", {})).toContain(
      "The user's Navidrome runs on :4533",
    );

    expect(
      handleMemoryTool("memory_update", {
        id,
        content: "The user's Navidrome runs on :4534",
      }),
    ).toBe("Updated.");
    expect(handleMemoryTool("memory_search", { query: "navidrome" })).toContain(
      ":4534",
    );

    expect(handleMemoryTool("memory_forget", { id })).toBe("Forgot.");
    expect(handleMemoryTool("memory_search", { query: "navidrome" })).toBe(
      "No memories match.",
    );
  });

  it("dedupes exact adds", () => {
    expect(handleMemoryTool("memory_add", { content: "same fact" })).toBe(
      "Saved.",
    );
    expect(
      handleMemoryTool("memory_add", { content: "  SAME FACT  " }),
    ).toMatch(/^Already saved \(.+\)\.$/);
  });

  it("refuses empty content", () => {
    expect(handleMemoryTool("memory_add", { content: "   " })).toBe(
      "Nothing to save.",
    );
    expect(
      handleMemoryTool("memory_update", { id: "x", content: "" }),
    ).toBe("Nothing to update.");
  });

  it("clamps memory_list.limit to [1, 50] with a 20 default", () => {
    for (let i = 1; i <= 60; i++) {
      handleMemoryTool("memory_add", { content: `fact number ${i}` });
    }
    expect(handleMemoryTool("memory_list", { limit: 0 }).split("\n")).toHaveLength(1);
    expect(handleMemoryTool("memory_list", { limit: 100 }).split("\n")).toHaveLength(50);
    expect(handleMemoryTool("memory_list", { limit: "abc" }).split("\n")).toHaveLength(20);
  });

  it("reports unknown ids and unknown tools", () => {
    expect(handleMemoryTool("memory_forget", { id: "nope" })).toBe(
      "No memory with that id.",
    );
    expect(
      handleMemoryTool("memory_update", { id: "nope", content: "x" }),
    ).toBe("No memory with that id.");
    expect(handleMemoryTool("memory_blast", {})).toBe(
      "Error: Unknown tool: memory_blast",
    );
  });
});
