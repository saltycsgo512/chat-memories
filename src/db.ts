import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { MemoryRow } from "./types";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`;

function defaultDbFile(): string {
  return (
    process.env.MEMORY_DB_PATH ??
    path.join(process.cwd(), "data", "memories.db")
  );
}

let db: Database.Database | null = null;
let dbFile: string | null = null;

export function getDb(file?: string): Database.Database {
  if (file !== undefined) {
    if (db && dbFile === file) return db;
    if (db) db.close();
    mkdirSync(path.dirname(file), { recursive: true });
    db = new Database(file);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    dbFile = file;
    return db;
  }
  if (db) return db;
  return getDb(defaultDbFile());
}

let lastTs = 0;
const now = () => {
  const t = Date.now();
  lastTs = t > lastTs ? t : lastTs + 1;
  return lastTs;
};

const MEMORY_CONTENT_MAX = 500;

export function prepareMemoryContent(content: string): string {
  const trimmed = content.trim();
  if (trimmed.length <= MEMORY_CONTENT_MAX) return trimmed;
  return `${trimmed.slice(0, MEMORY_CONTENT_MAX - 1)}…`;
}

export function addMemory(content: string): { id: string; created: boolean } {
  const d = getDb();
  const prepared = prepareMemoryContent(content);
  const existing = d
    .prepare("SELECT id FROM memories WHERE content = ? COLLATE NOCASE LIMIT 1")
    .get(prepared) as { id: string } | undefined;
  if (existing) return { id: existing.id, created: false };
  const id = randomUUID();
  d.prepare("INSERT INTO memories (id, content, created_at) VALUES (?, ?, ?)").run(
    id,
    prepared,
    now(),
  );
  return { id, created: true };
}

export function updateMemory(
  id: string,
  content: string,
): MemoryRow | undefined {
  const d = getDb();
  d.prepare("UPDATE memories SET content = ? WHERE id = ?").run(
    prepareMemoryContent(content),
    id,
  );
  return getMemory(id);
}

export function listMemories(limit?: number): MemoryRow[] {
  const d = getDb();
  return limit === undefined
    ? (d
        .prepare("SELECT * FROM memories ORDER BY created_at DESC")
        .all() as MemoryRow[])
    : (d
        .prepare("SELECT * FROM memories ORDER BY created_at DESC LIMIT ?")
        .all(limit) as MemoryRow[]);
}

export function getMemory(id: string): MemoryRow | undefined {
  return getDb()
    .prepare("SELECT * FROM memories WHERE id = ?")
    .get(id) as MemoryRow | undefined;
}

export function deleteMemory(id: string): boolean {
  return getDb().prepare("DELETE FROM memories WHERE id = ?").run(id).changes > 0;
}
