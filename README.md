# chat-memories

A self-contained chat-memory module for Next.js App Router projects. It gives
your assistant persistent, model-driven memory: the model saves facts via
tools, relevant memories are injected into the system prompt per message,
and a settings UI manages the store.

This is a **copy-in module, not an npm package**: copy the folders into your
project and wire three touchpoints into your chat code.

## Requirements

- Next.js ≥ 15 (App Router)
- React ≥ 19
- Tailwind CSS ≥ 4
- Node.js with `better-sqlite3` (native module)
- A one-line `next.config` entry (see Quick start, step 6) so webpack leaves the native module alone

## Quick start

1. Copy `app/api/memories/` into your project's `app/` directory. Adjust the
   two import paths (`../../../src` and `../../../../src`) to wherever `src/`
   lands in your project.
2. Copy `src/` into your project (e.g. `lib/chat-memories/`).
3. Wire your chat code — three touchpoints:
   - **Tools:** add `...getMemoryTools()` to the tools array you send to the
     model.
   - **Dispatch:** route any `memory_*` tool-call name to
     `handleMemoryTool(name, args)` and feed the returned string back as the
     tool result.
   - **Recall:** before building messages, call
     `buildMemoryBlock(lastUserMessage)` and, when it returns non-null, push
     `{ role: "system", content: block }` into the message list.
4. UI: copy `src/components/MemoriesSection.tsx` into your project and render
   `<MemoriesSection />` on a settings page.
5. Theme: if your project doesn't already define the paper tokens, add the
   snippet below to your global CSS.
6. Config: add `serverExternalPackages: ["better-sqlite3"]` to your
   `next.config` (e.g. `next.config.ts`:
   `import type { NextConfig } from "next"; const nextConfig: NextConfig = { serverExternalPackages: ["better-sqlite3"] }; export default nextConfig;`),
   and make sure `better-sqlite3` is installed in the host project
   (`npm i better-sqlite3`).

All imports are relative and types are self-contained — no path aliases
required.

## Public API

Import from the `src/index.ts` barrel:

| Export | Signature | Purpose |
|---|---|---|
| `getMemoryTools` | `() => OpenAiTool[]` | The five memory tools (OpenAI function-calling format) |
| `handleMemoryTool` | `(name, args) => string` | Tool dispatcher; terse string outputs |
| `MEMORY_TOOL_MESSAGES` | `Record<string, string>` | Per-tool display labels for your tool-call UI |
| `buildMemoryBlock` | `(lastUserText: string) => string \| null` | The `[MEMORY]` system-prompt block, or `null` when nothing matches |
| `addMemory` | `(content: string) => { id, created }` | Insert; case-insensitive exact-dedup (`created: false` on a hit) |
| `updateMemory` | `(id, content) => MemoryRow \| undefined` | Replace content (no dedup) |
| `listMemories` | `(limit?) => MemoryRow[]` | Newest first |
| `getMemory` | `(id) => MemoryRow \| undefined` | Fetch one |
| `deleteMemory` | `(id) => boolean` | Delete; `true` when a row was removed |
| `prepareMemoryContent` | `(content) => string` | Trim + 500-char cap (499 + `…`) |
| `getDb` | `(file?) => Database` | Singleton; pass a file in tests |
| `MemoryRow` / `OpenAiTool` | types | `{ id, content, created_at }` / tool shape |

## Tools

| Tool | Args | Display message | Behavior |
|---|---|---|---|
| `memory_add` | `content` (required) | "Saved a memory" | `Saved.` or `Already saved (id).`; empty content → `Nothing to save.` |
| `memory_search` | `query` (required) | "Searched memories" | Top-5: `Found N:` + `- {id} ({YYYY-MM-DD}) {content}` lines, or `No memories match.` |
| `memory_list` | `limit?` (default 20, max 50) | "Listed memories" | Newest first, same line format; `No memories yet.` when empty |
| `memory_update` | `id`, `content` (required) | "Updated a memory" | `Updated.` or `No memory with that id.` |
| `memory_forget` | `id` (required) | "Forgot a memory" | `Forgot.` or `No memory with that id.` |

## Recall injection

`buildMemoryBlock` runs a deterministic keyword search (tokenize + IDF
weighting, stopword-filtered — no embeddings) over the whole store using the
last user message as the query, and returns at most 5 matches as:

```
[MEMORY]
Facts the user has asked you to remember, from previous conversations:
- (2026-10-18) The user's Navidrome instance runs on :4533
Use them when relevant. They may be outdated — the user can correct or forget them.
```

No matches → `null` → zero context cost.

## REST API

| Route | Success | Errors |
|---|---|---|
| `GET /api/memories` | `200 { memories: [...] }` newest first | — |
| `POST /api/memories` `{ content }` | `201 { memory, created }` | `400` missing/empty content |
| `PUT /api/memories/[id]` `{ content }` | `200 { memory }` | `404` unknown id, `400` empty content |
| `DELETE /api/memories/[id]` | `204` | `404` unknown id |

## Theme tokens

The UI uses seven paper-theme tokens. If your project doesn't define them,
add to your global CSS (Tailwind v4):

```css
@theme {
  --color-paper: #f7f5f0;
  --color-card: #ffffff;
  --color-ink: #20201d;
  --color-muted: #8a8577;
  --color-line: #e5e1d8;
  --color-line-strong: #d8d3c6;
  --color-accent: #b45309;
}
```

## Configuration

| Env var | Default | Purpose |
|---|---|---|
| `MEMORY_DB_PATH` | `<cwd>/data/memories.db` | SQLite file location (parent dir auto-created) |

## Testing

```bash
npm install
npm test        # vitest, node env — search, db, tools, inject suites
npm run typecheck
```

## Notes

- Content is capped at 500 chars on every write path (tool and API).
- `memory_add` dedupes exact matches case-insensitively; updates do not.
- `data/` is gitignored user data — never commit it.
- The UI component fetches `/api/memories` paths relative to the site root; if
  your host project uses a Next.js `basePath`, prefix the fetch URLs
  accordingly.
