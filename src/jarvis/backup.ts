// Export and import of the user's data as a JSON file.
import { z } from "zod";

import { mergeSettings, type Snapshot } from "./db";

export const BACKUP_FORMAT = "jarvis-mobile-backup";
export const BACKUP_VERSION = 1;

const actionSchema = z.union([
  z.object({ type: z.literal("search"), query: z.string() }),
  z.object({
    type: z.literal("navigate"),
    to: z.enum(["/memoire", "/organisation", "/parametres"]),
    label: z.string(),
  }),
]);

const conversationSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const messageSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.number(),
  source: z.string().optional(),
  action: actionSchema.optional(),
  error: z.boolean().optional(),
});

const noteSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()).default([]),
  pinned: z.boolean().default(false),
  createdAt: z.number(),
  updatedAt: z.number(),
  demo: z.boolean().optional(),
});

const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  details: z.string().default(""),
  dueAt: z.number().nullable().default(null),
  reminder: z.boolean().default(false),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  done: z.boolean().default(false),
  createdAt: z.number(),
  updatedAt: z.number(),
  demo: z.boolean().optional(),
});

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.number().int().min(1).max(BACKUP_VERSION),
  exportedAt: z.string(),
  data: z.object({
    conversations: z.array(conversationSchema).default([]),
    messages: z.array(messageSchema).default([]),
    notes: z.array(noteSchema).default([]),
    tasks: z.array(taskSchema).default([]),
    settings: z.unknown().optional(),
  }),
});

export function buildBackup(snapshot: Snapshot, now: Date = new Date()): string {
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), data: snapshot },
    null,
    2,
  );
}

export type ParseResult = { ok: true; snapshot: Snapshot } | { ok: false; error: string };

/** Strip keys whose value is undefined so rows match the stored shapes exactly. */
function compact<T extends object>(row: T): T {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined)) as T;
}

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Ce fichier n'est pas un JSON valide." };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Ce fichier n'est pas une sauvegarde JARVIS MOBILE reconnue.",
    };
  }
  const { data } = parsed.data;
  return {
    ok: true,
    snapshot: {
      conversations: data.conversations,
      messages: data.messages.map(compact) as Snapshot["messages"],
      notes: data.notes.map(compact) as Snapshot["notes"],
      tasks: data.tasks.map(compact) as Snapshot["tasks"],
      settings: mergeSettings(data.settings),
    },
  };
}