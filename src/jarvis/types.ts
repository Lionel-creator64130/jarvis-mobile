// Shared data shapes for everything JARVIS MOBILE stores on the device.

export type Role = "user" | "assistant";

export type MessageAction =
  | { type: "search"; query: string }
  | { type: "navigate"; to: "/memoire" | "/organisation" | "/parametres"; label: string };

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  createdAt: number;
  /** Which engine produced an assistant reply. */
  source?: string;
  action?: MessageAction;
  error?: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  demo?: boolean;
}

export type Priority = "low" | "normal" | "high";

export interface Task {
  id: string;
  title: string;
  details: string;
  /** Due date as epoch milliseconds, or null when the task has no date. */
  dueAt: number | null;
  /** In-app reminder flag: highlighted when due. No background notification. */
  reminder: boolean;
  priority: Priority;
  done: boolean;
  createdAt: number;
  updatedAt: number;
  demo?: boolean;
}

export type ProviderId = "commands" | "webllm" | "endpoint";
export type SearchEngineId = "duckduckgo" | "google" | "brave" | "wikipedia";
export type MotionPref = "auto" | "full" | "reduced";

export interface Settings {
  userName: string;
  motion: MotionPref;
  searchEngine: SearchEngineId;
  voice: {
    /** voiceURI of the chosen device voice, empty for the device default. */
    voiceURI: string;
    rate: number;
    pitch: number;
    volume: number;
    autoSpeak: boolean;
    recognitionLang: string;
  };
  ai: {
    provider: ProviderId;
    webllmModel: string;
    /** True once the user explicitly accepted the model download. */
    webllmConsent: boolean;
    endpointUrl: string;
    endpointModel: string;
  };
}

export const DEFAULT_SETTINGS: Settings = {
  userName: "",
  motion: "auto",
  searchEngine: "duckduckgo",
  voice: {
    voiceURI: "",
    rate: 1,
    pitch: 0.95,
    volume: 1,
    autoSpeak: false,
    recognitionLang: "fr-FR",
  },
  ai: {
    provider: "commands",
    webllmModel: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    webllmConsent: false,
    endpointUrl: "",
    endpointModel: "",
  },
};

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}