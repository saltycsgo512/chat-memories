import {
  addMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from "./db";
import { formatMemoryDate } from "./format";
import { searchMemories } from "./search";
import type { OpenAiTool } from "./types";

export const MEMORY_TOOL_MESSAGES: Record<string, string> = {
  memory_add: "Saved a memory",
  memory_search: "Searched memories",
  memory_list: "Listed memories",
  memory_update: "Updated a memory",
  memory_forget: "Forgot a memory",
};

export function getMemoryTools(): OpenAiTool[] {
  return [
    {
      type: "function",
      function: {
        name: "memory_add",
        description:
          "Save a fact the user asked you to remember, or a durable preference/fact they shared. Use when they say things like 'remember that…' or 'keep in mind…'. Content must be a single self-contained fact, max 500 chars.",
        parameters: {
          type: "object",
          properties: {
            content: { type: "string", description: "The fact to remember" },
          },
          required: ["content"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "memory_forget",
        description:
          "Delete a saved memory by its id (from memory_search or memory_list results). Use when the user asks to delete/forget a memory.",
        parameters: {
          type: "object",
          properties: {
            id: { type: "string", description: "Memory id to delete" },
          },
          required: ["id"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "memory_list",
        description:
          "List the most recent saved memories. Use when the user asks what you remember in general.",
        parameters: {
          type: "object",
          properties: {
            limit: {
              type: "number",
              description: "How many to list (default 20, max 50)",
            },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "memory_search",
        description:
          "Search saved memories. Use when the user asks what you remember, or when a past fact may be relevant to their current question.",
        parameters: {
          type: "object",
          properties: {
            query: { type: "string", description: "What to search for" },
          },
          required: ["query"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "memory_update",
        description:
          "Replace the content of a saved memory (id from memory_search or memory_list results). Use when the user corrects or updates a fact you remember — prefer this over forget + add.",
        parameters: {
          type: "object",
          properties: {
            id: { type: "string", description: "Memory id to update" },
            content: {
              type: "string",
              description: "The new full content (max 500 chars)",
            },
          },
          required: ["id", "content"],
        },
      },
    },
  ];
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function line(id: string, created_at: number, content: string): string {
  return `- ${id} (${formatMemoryDate(created_at)}) ${content}`;
}

export function handleMemoryTool(
  name: string,
  args: Record<string, unknown>,
): string {
  switch (name) {
    case "memory_add": {
      const content = str(args.content).trim();
      if (!content) return "Nothing to save.";
      const { id, created } = addMemory(content);
      return created ? "Saved." : `Already saved (${id}).`;
    }
    case "memory_search": {
      const found = searchMemories(str(args.query), listMemories());
      if (found.length === 0) return "No memories match.";
      return `Found ${found.length}:\n${found
        .map((m) => line(m.id, m.created_at, m.content))
        .join("\n")}`;
    }
    case "memory_list": {
      const raw = args.limit;
      const parsed = typeof raw === "number" ? raw : parseInt(str(raw), 10);
      const limit = Math.min(
        Math.max(Number.isFinite(parsed) ? parsed : 20, 1),
        50,
      );
      const rows = listMemories(limit);
      if (rows.length === 0) return "No memories yet.";
      return rows.map((m) => line(m.id, m.created_at, m.content)).join("\n");
    }
    case "memory_update": {
      const content = str(args.content).trim();
      if (!content) return "Nothing to update.";
      const row = updateMemory(str(args.id).trim(), content);
      return row ? "Updated." : "No memory with that id.";
    }
    case "memory_forget": {
      return deleteMemory(str(args.id).trim())
        ? "Forgot."
        : "No memory with that id.";
    }
    default:
      return `Error: Unknown tool: ${name}`;
  }
}
