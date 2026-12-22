
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import * as local from "./db";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const cloudConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
let client: SupabaseClient<Database> | null = null;

export function getCloudClient(): SupabaseClient<Database> | null {
  if (!cloudConfigured) return null;
  if (!client) {
    client = createClient<Database>(SUPABASE_URL!, SUPABASE_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

export async function cloudSignIn(email: string, password: string) {
  const c = getCloudClient();
  if (!c) throw new Error("La synchronisation cloud n'est pas configurée sur cette version.");
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function cloudSignUp(email: string, password: string) {
  const c = getCloudClient();
  if (!c) throw new Error("La synchronisation cloud n'est pas configurée sur cette version.");
  const { data, error } = await c.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function cloudSignOut() {
  const c = getCloudClient();
  if (!c) return;
  const { error } = await c.auth.signOut();
  if (error) throw error;
}

export async function cloudUser() {
  const c = getCloudClient();
  if (!c) return null;
  const { data, error } = await c.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  return data.user;
}

/** Merge local-first records into the signed-in user's cloud account. Existing cloud rows are kept. */
export async function syncLocalToCloud() {
  const c = getCloudClient();
  if (!c) throw new Error("La synchronisation cloud n'est pas configurée.");
  const { data: { user }, error: authError } = await c.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Connectez-vous avant de synchroniser.");

  const snapshot = await local.readSnapshot();
  const profile = await c.from("profiles").upsert({
    id: user.id,
    display_name: snapshot.settings.userName || null,
    updated_at: new Date().toISOString(),
  });
  if (profile.error) throw profile.error;

  const conversations = snapshot.conversations.map(row => ({
    id: row.id, user_id: user.id, title: row.title, updated_at: new Date(row.updatedAt).toISOString(),
    created_at: new Date(row.createdAt).toISOString(),
  }));
  if (conversations.length) {
    const result = await c.from("conversations").upsert(conversations);
    if (result.error) throw result.error;
  }

  const messages = snapshot.messages.map(row => ({
    id: row.id, conversation_id: row.conversationId, user_id: user.id,
    role: row.role, content: row.content,
    metadata: { source: row.source ?? null, action: row.action ?? null, error: row.error ?? false },
    created_at: new Date(row.createdAt).toISOString(),
  }));
  if (messages.length) {
    const result = await c.from("messages").upsert(messages);
    if (result.error) throw result.error;
  }

  const notes = snapshot.notes.filter(row => !row.demo).map(row => ({
    id: row.id, user_id: user.id, title: row.title, content: row.content,
    tags: row.tags, pinned: row.pinned,
    created_at: new Date(row.createdAt).toISOString(), updated_at: new Date(row.updatedAt).toISOString(),
  }));
  if (notes.length) {
    const result = await c.from("notes").upsert(notes);
    if (result.error) throw result.error;
  }

  const tasks = snapshot.tasks.filter(row => !row.demo).map(row => ({
    id: row.id, user_id: user.id, title: row.title, description: row.details,
    status: row.done ? "done" as const : "todo" as const,
    priority: row.priority === "high" ? 5 : row.priority === "low" ? 1 : 3,
    due_at: row.dueAt === null ? null : new Date(row.dueAt).toISOString(),
    completed_at: row.done ? new Date(row.updatedAt).toISOString() : null,
    created_at: new Date(row.createdAt).toISOString(), updated_at: new Date(row.updatedAt).toISOString(),
  }));
  if (tasks.length) {
    const result = await c.from("tasks").upsert(tasks);
    if (result.error) throw result.error;
  }

  const settings = await c.from("assistant_settings").upsert({
    user_id: user.id,
    preferred_name: snapshot.settings.userName || null,
    language: snapshot.settings.voice.recognitionLang || "fr-FR",
    voice_enabled: true,
    settings: snapshot.settings,
    updated_at: new Date().toISOString(),
  });
  if (settings.error) throw settings.error;

  return { conversations: conversations.length, messages: messages.length, notes: notes.length, tasks: tasks.length };
}
