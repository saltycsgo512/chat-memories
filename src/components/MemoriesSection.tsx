"use client";

import { useEffect, useState } from "react";

interface Memory {
  id: string;
  content: string;
  created_at: number;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function MemoriesSection() {
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editError, setEditError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/memories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data && Array.isArray(data.memories)) setMemories(data.memories);
        else setMemories([]);
      })
      .catch(() => {
        if (!cancelled) setMemories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const add = async () => {
    if (!draft.trim() || adding) return;
    setAdding(true);
    setAddError("");
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: draft }),
      });
      if (res.ok) {
        const data = await res.json();
        setMemories((prev) => [
          data.memory,
          ...(prev ?? []).filter((m) => m.id !== data.memory.id),
        ]);
        setDraft("");
      } else {
        setAddError("Could not add — try again.");
      }
    } catch {
      setAddError("Could not add — try again.");
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
      if (res.ok) {
        setMemories((prev) => (prev ?? []).filter((m) => m.id !== id));
        if (editingId === id) setEditingId(null);
      }
    } catch {
      // network failure — leave the row as-is
    }
  };

  const saveEdit = async (id: string) => {
    if (!editDraft.trim()) return;
    try {
      const res = await fetch(`/api/memories/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: editDraft }),
      });
      if (res.ok) {
        const data = await res.json();
        setMemories((prev) =>
          (prev ?? []).map((m) => (m.id === id ? data.memory : m)),
        );
        setEditingId(null);
        setEditError("");
      } else {
        setEditError("Could not save — try again.");
      }
    } catch {
      setEditError("Could not save — try again.");
    }
  };

  return (
    <section className="mt-6 rounded-lg border border-line bg-card p-4">
      <h2 className="text-sm font-semibold text-ink">Memories</h2>
      <p className="mt-1 text-xs text-muted">
        Facts the assistant remembers. Add one here or tell it in any chat —
        remove it here.
      </p>

      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setAddError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") void add();
          }}
          placeholder="e.g. The user prefers the Qwen3.8 model for long chats"
          className="flex-1 rounded-md border border-line-strong bg-paper px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={!draft.trim() || adding}
          className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {adding ? "Adding…" : "Add"}
        </button>
      </div>
      {addError ? <p className="mt-1 text-xs text-red-700">{addError}</p> : null}

      {memories === null ? null : memories.length === 0 ? (
        <p className="mt-3 text-xs text-muted">
          No memories yet — add one above or tell the assistant something to
          remember.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {memories.map((m) => (
            <li
              key={m.id}
              className="rounded-md border border-line bg-paper px-3 py-2"
            >
              {editingId === m.id ? (
                <>
                  <textarea
                    value={editDraft}
                    onChange={(e) => {
                      setEditDraft(e.target.value);
                      setEditError("");
                    }}
                    rows={2}
                    className="w-full resize-y rounded-md border border-line-strong bg-card px-2 py-1.5 text-sm outline-none focus:border-accent"
                  />
                  {editError ? (
                    <p className="mt-1 text-xs text-red-700">{editError}</p>
                  ) : null}
                  <div className="mt-1.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void saveEdit(m.id)}
                      disabled={!editDraft.trim()}
                      className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditError("");
                      }}
                      className="rounded-md border border-line-strong px-2.5 py-1 text-xs text-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="whitespace-pre-wrap text-sm text-ink">
                      {m.content}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDate(m.created_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(m.id);
                        setEditDraft(m.content);
                        setEditError("");
                      }}
                      className="rounded px-1.5 py-0.5 text-xs text-muted hover:text-ink"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(m.id)}
                      className="rounded px-1.5 py-0.5 text-xs text-muted hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
