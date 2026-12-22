// IndexedDB access. Everything the assistant remembers lives here, on the device.
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

import {
  DEFAULT_SETTINGS,
  type ChatMessage,
  type Conversation,
  type Note,
  type Settings,
  type Task,
} from "./types";

interface JarvisDB extends DBSchema {
  conversations: { key: string; value: Conversation };
  messages: { key: string; value: ChatMessage; indexes: { byConversation: string } };
  notes: { key: string; value: Note };
  tasks: { key: string; value: Task };
  kv: { key: string; value: unknown };
}

const DB_NAME = "jarvis-mobile";
const DB_VERSION = 1;
let dbPromise: Promise<IDBPDatabase<JarvisDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<JarvisDB>> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Le stockage local (IndexedDB) n'est pas disponible."));
  }
  if (!dbPromise) {
    dbPromise = openDB<JarvisDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore("conversations", { keyPath: "id" });
        const messages = db.createObjectStore("messages", { keyPath: "id" });
        messages.createIndex("byConversation", "conversationId");
        db.createObjectStore("notes", { keyPath: "id" });
        db.createObjectStore("tasks", { keyPath: "id" });
        db.createObjectStore("kv");
      },
    }).catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

/** Merge stored settings over defaults so new fields always have a value. */
export function mergeSettings(stored: unknown): Settings {
  const s = (stored && typeof stored === "object" ? stored : {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    voice: { ...DEFAULT_SETTINGS.voice, ...(s.voice ?? {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(s.ai ?? {}) },
  };
}

export async function loadSettings(): Promise<Settings> {
  const db = await getDb();
  return mergeSettings(await db.get("kv", "settings"));
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await getDb();
  await db.put("kv", settings, "settings");
}

export async function getCurrentConversationId(): Promise<string | null> {
  const db = await getDb();
  const id = await db.get("kv", "currentConversation");
  return typeof id === "string" ? id : null;
}

export async function setCurrentConversationId(id: string | null): Promise<void> {
  const db = await getDb();
  if (id === null) await db.delete("kv", "currentConversation");
  else await db.put("kv", id, "currentConversation");
}

export async function listConversations(): Promise<Conversation[]> {
  const db = await getDb();
  return (await db.getAll("conversations")).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function putConversation(conversation: Conversation): Promise<void> {
  const db = await getDb();
  await db.put("conversations", conversation);
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["conversations", "messages"], "readwrite");
  await tx.objectStore("conversations").delete(id);
  const keys = await tx.objectStore("messages").index("byConversation").getAllKeys(id);
  await Promise.all(keys.map((key) => tx.objectStore("messages").delete(key)));
  await tx.done;
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("messages", "byConversation", conversationId);
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function putMessage(message: ChatMessage): Promise<void> {
  const db = await getDb();
  await db.put("messages", message);
}

export async function listNotes(): Promise<Note[]> {
  const db = await getDb();
  return (await db.getAll("notes")).sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
  );
}

export async function putNote(note: Note): Promise<void> {
  const db = await getDb();
  await db.put("notes", note);
}

export async function deleteNote(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("notes", id);
}

export async function listTasks(): Promise<Task[]> {
  const db = await getDb();
  return (await db.getAll("tasks")).sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done);
    if (a.dueAt !== null && b.dueAt !== null) return a.dueAt - b.dueAt;
    if (a.dueAt !== null) return -1;
    if (b.dueAt !== null) return 1;
    return b.createdAt - a.createdAt;
  });
}

export async function putTask(task: Task): Promise<void> {
  const db = await getDb();
  await db.put("tasks", task);
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("tasks", id);
}

export interface Snapshot {
  conversations: Conversation[];
  messages: ChatMessage[];
  notes: Note[];
  tasks: Task[];
  settings: Settings;
}

export async function readSnapshot(): Promise<Snapshot> {
  const db = await getDb();
  const [conversations, messages, notes, tasks, settings] = await Promise.all([
    db.getAll("conversations"),
    db.getAll("messages"),
    db.getAll("notes"),
    db.getAll("tasks"),
    loadSettings(),
  ]);
  return { conversations, messages, notes, tasks, settings };
}

/** Write a snapshot. "replace" empties the stores first, "merge" keeps existing rows. */
export async function writeSnapshot(snapshot: Snapshot, mode: "merge" | "replace"): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["conversations", "messages", "notes", "tasks", "kv"], "readwrite");
  if (mode === "replace") {
    await Promise.all([
      tx.objectStore("conversations").clear(),
      tx.objectStore("messages").clear(),
      tx.objectStore("notes").clear(),
      tx.objectStore("tasks").clear(),
      tx.objectStore("kv").clear(),
    ]);
  }
  await Promise.all([
    ...snapshot.conversations.map((row) => tx.objectStore("conversations").put(row)),
    ...snapshot.messages.map((row) => tx.objectStore("messages").put(row)),
    ...snapshot.notes.map((row) => tx.objectStore("notes").put(row)),
    ...snapshot.tasks.map((row) => tx.objectStore("tasks").put(row)),
    tx.objectStore("kv").put(snapshot.settings, "settings"),
  ]);
  await tx.done;
}

export async function clearAllData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["conversations", "messages", "notes", "tasks", "kv"], "readwrite");
  await Promise.all([
    tx.objectStore("conversations").clear(),
    tx.objectStore("messages").clear(),
    tx.objectStore("notes").clear(),
    tx.objectStore("tasks").clear(),
    tx.objectStore("kv").clear(),
  ]);
  await tx.done;
}

export async function removeDemoData(): Promise<number> {
  const db = await getDb();
  const tx = db.transaction(["notes", "tasks"], "readwrite");
  let removed = 0;
  for (const note of await tx.objectStore("notes").getAll()) {
    if (note.demo) {
      await tx.objectStore("notes").delete(note.id);
      removed += 1;
    }
  }
  for (const task of await tx.objectStore("tasks").getAll()) {
    if (task.demo) {
      await tx.objectStore("tasks").delete(task.id);
      removed += 1;
    }
  }
  await tx.done;
  return removed;
}