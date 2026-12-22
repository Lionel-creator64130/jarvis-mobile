// Query hooks over the on-device database. IndexedDB only exists in the browser,
// so these read after hydration instead of through route loaders.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as db from "./db";
import type { Note, Task } from "./types";

export const keys = {
  notes: ["notes"] as const,
  tasks: ["tasks"] as const,
  conversations: ["conversations"] as const,
  messages: (conversationId: string | null) => ["messages", conversationId] as const,
};

export function useNotes() {
  return useQuery({ queryKey: keys.notes, queryFn: db.listNotes });
}

export function useTasks() {
  return useQuery({ queryKey: keys.tasks, queryFn: db.listTasks });
}

export function useConversations() {
  return useQuery({ queryKey: keys.conversations, queryFn: db.listConversations });
}

export function useNoteMutations() {
  const client = useQueryClient();
  const done = () => client.invalidateQueries({ queryKey: keys.notes });
  return {
    save: useMutation({ mutationFn: (note: Note) => db.putNote(note), onSuccess: done }),
    remove: useMutation({ mutationFn: (id: string) => db.deleteNote(id), onSuccess: done }),
  };
}

export function useTaskMutations() {
  const client = useQueryClient();
  const done = () => client.invalidateQueries({ queryKey: keys.tasks });
  return {
    save: useMutation({ mutationFn: (task: Task) => db.putTask(task), onSuccess: done }),
    remove: useMutation({ mutationFn: (id: string) => db.deleteTask(id), onSuccess: done }),
  };
}