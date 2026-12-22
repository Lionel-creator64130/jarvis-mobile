// The assistant's brain for the UI: settings, the current conversation, the core's
// state (idle / listening / thinking / speaking), voice input and voice output.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { buildSystemPrompt, buildTurns, COMMANDS_LABEL, resolveGenerativeProvider } from "./ai";
import { HELP_TEXT, interpret, type Intent } from "./ai/commands";
import { ProviderError } from "./ai/types";
import { getWebLLMServerState, getWebLLMState, subscribeWebLLM } from "./ai/webllm";
import * as db from "./db";
import { formatDue } from "./format";
import { keys } from "./hooks";
import {
  DEFAULT_SETTINGS,
  newId,
  type ChatMessage,
  type MessageAction,
  type Settings,
} from "./types";
import {
  cancelSpeech,
  createRecognition,
  recognitionErrorMessage,
  recognitionSupported,
  speak,
  synthesisSupported,
  unlockSpeech,
  type Recognition,
} from "./voice";

export type CoreStatus = "idle" | "listening" | "thinking" | "speaking";

interface AssistantValue {
  /** False until settings have been read from the device. */
  ready: boolean;
  storageError: string | null;
  settings: Settings;
  updateSettings: (update: (current: Settings) => Settings) => void;
  status: CoreStatus;
  conversationId: string | null;
  messages: ChatMessage[];
  messagesLoading: boolean;
  /** Text of the reply being written, or null. */
  streaming: string | null;
  /** Words heard so far while listening. */
  interim: string;
  send: (text: string) => Promise<void>;
  stop: () => void;
  newConversation: () => Promise<void>;
  openConversation: (id: string) => Promise<void>;
  removeConversation: (id: string) => Promise<void>;
  listenSupported: boolean;
  speakSupported: boolean;
  toggleListening: () => void;
  speakText: (text: string) => void;
  /** Re-read everything from the device after an import or a wipe. */
  reload: () => Promise<void>;
}

const AssistantContext = createContext<AssistantValue | null>(null);

export function useAssistant(): AssistantValue {
  const value = useContext(AssistantContext);
  if (!value) throw new Error("useAssistant must be used inside AssistantProvider");
  return value;
}

interface Reply {
  content: string;
  source: string;
  action?: MessageAction;
  error?: boolean;
}

function lowPowerDevice(): boolean {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return (
    (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) ||
    (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) ||
    nav.connection?.saveData === true
  );
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [status, setStatus] = useState<CoreStatus>("idle");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [interim, setInterim] = useState("");
  const [support, setSupport] = useState({ listen: false, speak: false });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const conversationRef = useRef(conversationId);
  conversationRef.current = conversationId;
  const statusRef = useRef(status);
  statusRef.current = status;
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);

  const webllm = useSyncExternalStore(subscribeWebLLM, getWebLLMState, getWebLLMServerState);
  const webllmRef = useRef(webllm);
  webllmRef.current = webllm;

  const load = useCallback(async () => {
    try {
      const [stored, current] = await Promise.all([
        db.loadSettings(),
        db.getCurrentConversationId(),
      ]);
      setSettings(stored);
      setConversationId(current);
      setStorageError(null);
    } catch (error) {
      console.error("[storage]", error);
      setStorageError(
        "Le stockage de cet appareil est indisponible (navigation privée ?). Vos données ne seront pas conservées.",
      );
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    setSupport({ listen: recognitionSupported(), speak: synthesisSupported() });
    void load();
    return () => {
      recognitionRef.current?.abort();
      cancelSpeech();
    };
  }, [load]);

  // Motion: honour the OS setting, the user's choice, and weak devices.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      const reduced =
        media.matches ||
        settings.motion === "reduced" ||
        (settings.motion === "auto" && lowPowerDevice());
      document.documentElement.dataset["motion"] = reduced ? "reduced" : "full";
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.motion]);

  const updateSettings = useCallback((update: (current: Settings) => Settings) => {
    const next = update(settingsRef.current);
    settingsRef.current = next;
    setSettings(next);
    db.saveSettings(next).catch((error: unknown) => {
      console.error("[storage]", error);
      toast.error("Ce réglage n'a pas pu être enregistré sur l'appareil.");
    });
  }, []);

  const messagesQuery = useQuery({
    queryKey: keys.messages(conversationId),
    queryFn: () => (conversationId ? db.listMessages(conversationId) : Promise.resolve([])),
    enabled: ready,
  });

  const speakText = useCallback((text: string) => {
    const started = speak(text, settingsRef.current.voice, {
      onStart: () => setStatus("speaking"),
      onEnd: () => setStatus((current) => (current === "speaking" ? "idle" : current)),
    });
    if (started) setStatus("speaking");
    else toast.error("La lecture à voix haute n'est pas disponible sur ce navigateur.");
  }, []);

  const runIntent = useCallback(
    async (intent: Exclude<Intent, { kind: "unknown" }>): Promise<Reply> => {
      const now = new Date();
      const source = COMMANDS_LABEL;
      switch (intent.kind) {
        case "note": {
          const stamp = now.getTime();
          await db.putNote({
            id: newId(),
            title: intent.title,
            content: intent.content,
            tags: [],
            pinned: false,
            createdAt: stamp,
            updatedAt: stamp,
          });
          await queryClient.invalidateQueries({ queryKey: keys.notes });
          return {
            source,
            content: `C'est noté : « ${intent.title} ».`,
            action: { type: "navigate", to: "/memoire", label: "Ouvrir la mémoire" },
          };
        }
        case "task": {
          const stamp = now.getTime();
          await db.putTask({
            id: newId(),
            title: intent.title,
            details: "",
            dueAt: intent.dueAt,
            reminder: intent.dueAt !== null,
            priority: "normal",
            done: false,
            createdAt: stamp,
            updatedAt: stamp,
          });
          await queryClient.invalidateQueries({ queryKey: keys.tasks });
          return {
            source,
            content:
              intent.dueAt !== null
                ? `Tâche ajoutée : « ${intent.title} », pour ${formatDue(intent.dueAt, now)}. Elle sera mise en avant ici à l'échéance ; je ne peux pas envoyer de notification quand l'application est fermée.`
                : `Tâche ajoutée : « ${intent.title} ».`,
            action: { type: "navigate", to: "/organisation", label: "Ouvrir l'organisation" },
          };
        }
        case "listTasks": {
          const open = (await db.listTasks()).filter((task) => !task.done);
          if (open.length === 0) return { source, content: "Vous n'avez aucune tâche en cours." };
          const lines = open
            .slice(0, 8)
            .map(
              (task) =>
                `• ${task.title}${task.dueAt !== null ? ` — ${formatDue(task.dueAt, now)}` : ""}`,
            );
          const more = open.length > 8 ? `\n… et ${open.length - 8} de plus.` : "";
          return {
            source,
            content: `Vous avez ${open.length} tâche${open.length > 1 ? "s" : ""} en cours :\n${lines.join("\n")}${more}`,
            action: { type: "navigate", to: "/organisation", label: "Ouvrir l'organisation" },
          };
        }
        case "listNotes": {
          const notes = await db.listNotes();
          if (notes.length === 0) return { source, content: "Votre mémoire ne contient aucune note." };
          const lines = notes.slice(0, 8).map((note) => `• ${note.title || "Sans titre"}`);
          const more = notes.length > 8 ? `\n… et ${notes.length - 8} de plus.` : "";
          return {
            source,
            content: `Vous avez ${notes.length} note${notes.length > 1 ? "s" : ""} :\n${lines.join("\n")}${more}`,
            action: { type: "navigate", to: "/memoire", label: "Ouvrir la mémoire" },
          };
        }
        case "search":
          return {
            source,
            content: `Je ne consulte pas le web moi-même. La recherche « ${intent.query} » est prête : touchez le bouton pour l'ouvrir dans votre navigateur (connexion requise).`,
            action: { type: "search", query: intent.query },
          };
        case "time":
          return {
            source,
            content: `Il est ${now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`,
          };
        case "date":
          return {
            source,
            content: `Nous sommes le ${now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`,
          };
        case "help":
          return { source, content: HELP_TEXT };
        case "identity":
          return {
            source,
            content:
              "Je suis JARVIS MOBILE, votre assistant personnel. Je fonctionne sur cet appareil : notes, tâches, dictée et lecture à voix haute. Les réponses libres demandent un modèle d'IA que vous pouvez activer dans les paramètres.",
          };
        case "greeting": {
          const name = settingsRef.current.userName.trim();
          return {
            source,
            content: `Bonjour${name ? ` ${name}` : ""}. Que puis-je faire pour vous ? Dites « aide » pour voir mes commandes.`,
          };
        }
      }
    },
    [queryClient],
  );

  const answer = useCallback(
    async (text: string, history: ChatMessage[], signal: AbortSignal): Promise<Reply> => {
      const intent = interpret(text);
      if (intent.kind !== "unknown") return runIntent(intent);

      const provider = resolveGenerativeProvider(settingsRef.current, webllmRef.current);
      if (!provider) {
        return {
          source: COMMANDS_LABEL,
          content:
            "Je n'ai pas reconnu de commande, et aucun modèle d'IA n'est configuré pour répondre librement. Dites « aide » pour voir ce que je sais faire, ou activez un modèle local dans les paramètres.",
          action: { type: "navigate", to: "/parametres", label: "Configurer l'intelligence" },
        };
      }
      try {
        const turns = buildTurns(
          buildSystemPrompt(settingsRef.current, new Date()),
          history
            .filter((message) => !message.error)
            .map((message) => ({ role: message.role, content: message.content })),
        );
        const content = await provider.generate(turns, {
          signal,
          onText: (partial) => setStreaming(partial),
        });
        return { source: provider.label, content: content.trim() };
      } catch (error) {
        if (signal.aborted) throw error;
        console.error("[provider]", error);
        return {
          source: provider.label,
          error: true,
          content:
            error instanceof ProviderError
              ? `${error.userMessage} Mes commandes locales restent disponibles : dites « aide ».`
              : "La réponse n'a pas pu être générée. Mes commandes locales restent disponibles : dites « aide ».",
          action: { type: "navigate", to: "/parametres", label: "Vérifier l'intelligence" },
        };
      }
    },
    [runIntent],
  );

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || statusRef.current === "thinking") return;
      cancelSpeech();
      recognitionRef.current?.abort();
      if (settingsRef.current.voice.autoSpeak) unlockSpeech();

      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("thinking");
      setStreaming("");
      const stamp = Date.now();
      let activeId = conversationRef.current;
      try {
        if (!activeId) {
          activeId = newId();
          await db.putConversation({
            id: activeId,
            title: text.length > 48 ? `${text.slice(0, 45)}…` : text,
            createdAt: stamp,
            updatedAt: stamp,
          });
          await db.setCurrentConversationId(activeId);
          conversationRef.current = activeId;
          setConversationId(activeId);
        }
        const conversation = activeId;
        const userMessage: ChatMessage = {
          id: newId(),
          conversationId: conversation,
          role: "user",
          content: text,
          createdAt: stamp,
        };
        await db.putMessage(userMessage);
        const history = await db.listMessages(conversation);
        queryClient.setQueryData(keys.messages(conversation), history);

        let reply: Reply;
        try {
          reply = await answer(text, history, controller.signal);
        } catch (error) {
          if (!controller.signal.aborted) throw error;
          reply = { source: COMMANDS_LABEL, content: "Réponse interrompue.", error: true };
        }
        const assistantMessage: ChatMessage = {
          id: newId(),
          conversationId: conversation,
          role: "assistant",
          content: reply.content,
          createdAt: Date.now(),
          source: reply.source,
          ...(reply.action ? { action: reply.action } : {}),
          ...(reply.error ? { error: true } : {}),
        };
        await db.putMessage(assistantMessage);
        const existing = (await db.listConversations()).find((row) => row.id === conversation);
        if (existing) await db.putConversation({ ...existing, updatedAt: Date.now() });
        queryClient.setQueryData(keys.messages(conversation), [...history, assistantMessage]);
        await queryClient.invalidateQueries({ queryKey: keys.conversations });
        setStreaming(null);
        if (
          settingsRef.current.voice.autoSpeak &&
          !reply.error &&
          synthesisSupported() &&
          !controller.signal.aborted
        ) {
          const started = speak(reply.content, settingsRef.current.voice, {
            onStart: () => setStatus("speaking"),
            onEnd: () => setStatus((current) => (current === "speaking" ? "idle" : current)),
          });
          setStatus(started ? "speaking" : "idle");
        } else {
          setStatus("idle");
        }
      } catch (error) {
        console.error("[assistant]", error);
        setStreaming(null);
        setStatus("idle");
        toast.error("Ce message n'a pas pu être enregistré sur l'appareil.");
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [answer, queryClient],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    recognitionRef.current?.abort();
    cancelSpeech();
    setInterim("");
    setStatus((current) => (current === "thinking" ? current : "idle"));
  }, []);

  const toggleListening = useCallback(() => {
    if (statusRef.current === "listening") {
      recognitionRef.current?.stop();
      return;
    }
    if (statusRef.current === "thinking") return;
    cancelSpeech();
    const recognition = createRecognition(settingsRef.current.voice.recognitionLang);
    if (!recognition) {
      toast.error("La dictée vocale n'est pas disponible sur ce navigateur. Écrivez votre message.");
      return;
    }
    if (settingsRef.current.voice.autoSpeak) unlockSpeech();
    let finalText = "";
    recognition.onresult = (event) => {
      let heard = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        heard += result[0].transcript;
      }
      finalText = heard;
      setInterim(heard);
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted") toast.error(recognitionErrorMessage(event.error));
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setInterim("");
      setStatus((current) => (current === "listening" ? "idle" : current));
      const heard = finalText.trim();
      if (heard) void send(heard);
    };
    try {
      recognition.start();
      recognitionRef.current = recognition;
      setInterim("");
      setStatus("listening");
    } catch (error) {
      console.error("[voice]", error);
      toast.error("Le micro n'a pas pu démarrer. Écrivez votre message.");
    }
  }, [send]);

  const newConversation = useCallback(async () => {
    stop();
    await db.setCurrentConversationId(null);
    conversationRef.current = null;
    setConversationId(null);
  }, [stop]);

  const openConversation = useCallback(
    async (id: string) => {
      stop();
      await db.setCurrentConversationId(id);
      conversationRef.current = id;
      setConversationId(id);
    },
    [stop],
  );

  const removeConversation = useCallback(
    async (id: string) => {
      await db.deleteConversation(id);
      if (conversationRef.current === id) {
        await db.setCurrentConversationId(null);
        conversationRef.current = null;
        setConversationId(null);
      }
      await queryClient.invalidateQueries({ queryKey: keys.conversations });
      queryClient.removeQueries({ queryKey: keys.messages(id) });
    },
    [queryClient],
  );

  const reload = useCallback(async () => {
    stop();
    await load();
    await queryClient.invalidateQueries();
  }, [load, queryClient, stop]);

  const value = useMemo<AssistantValue>(
    () => ({
      ready,
      storageError,
      settings,
      updateSettings,
      status,
      conversationId,
      messages: messagesQuery.data ?? [],
      messagesLoading: !ready || messagesQuery.isPending,
      streaming,
      interim,
      send,
      stop,
      newConversation,
      openConversation,
      removeConversation,
      listenSupported: support.listen,
      speakSupported: support.speak,
      toggleListening,
      speakText,
      reload,
    }),
    [
      ready,
      storageError,
      settings,
      updateSettings,
      status,
      conversationId,
      messagesQuery.data,
      messagesQuery.isPending,
      streaming,
      interim,
      send,
      stop,
      newConversation,
      openConversation,
      removeConversation,
      support,
      toggleListening,
      speakText,
      reload,
    ],
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}