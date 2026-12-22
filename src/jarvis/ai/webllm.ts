// Opt-in on-device model through WebLLM (WebGPU). Nothing here runs until the user
// explicitly asks for it: the library and the model are downloaded only then.
import { ProviderError, type AIProvider, type ChatTurn, type GenerateOptions } from "./types";

export const WEBLLM_VERSION = "0.2.89";
const WEBLLM_URL = `https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@${WEBLLM_VERSION}/+esm`;

export interface WebLLMModel {
  id: string;
  label: string;
  /** Approximate figures, to be confirmed on the device. */
  download: string;
  memory: string;
  advice: string;
}

export const WEBLLM_MODELS: WebLLMModel[] = [
  {
    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    label: "Qwen 2.5 · 0,5 B (le plus léger)",
    download: "≈ 0,4 Go",
    memory: "≈ 1 Go",
    advice: "Pour téléphones récents. Réponses simples, erreurs fréquentes.",
  },
  {
    id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    label: "Llama 3.2 · 1 B",
    download: "≈ 0,7 Go",
    memory: "≈ 0,9 Go",
    advice: "Bon compromis sur téléphone haut de gamme.",
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    label: "Qwen 2.5 · 1,5 B",
    download: "≈ 1 Go",
    memory: "≈ 1,6 Go",
    advice: "Meilleur en français. Téléphone haut de gamme ou ordinateur.",
  },
  {
    id: "Phi-3.5-mini-instruct-q4f16_1-MLC",
    label: "Phi 3.5 mini · 3,8 B",
    download: "≈ 2,2 Go",
    memory: "≈ 3,7 Go",
    advice: "Ordinateur avec carte graphique. Déconseillé sur téléphone.",
  },
];

interface WebLLMChunk {
  choices: Array<{ delta?: { content?: string | null } }>;
}
interface WebLLMEngine {
  chat: {
    completions: {
      create(request: {
        messages: ChatTurn[];
        stream: true;
        temperature?: number;
        max_tokens?: number;
      }): Promise<AsyncIterable<WebLLMChunk>>;
    };
  };
  interruptGenerate(): void;
  unload(): Promise<void>;
}
interface WebLLMModule {
  CreateMLCEngine(
    model: string,
    config: { initProgressCallback: (report: { progress: number; text: string }) => void },
  ): Promise<WebLLMEngine>;
  deleteModelAllInfoInCache(model: string): Promise<void>;
  hasModelInCache(model: string): Promise<boolean>;
}

export type WebLLMPhase = "idle" | "loading" | "ready" | "error";
export interface WebLLMState {
  phase: WebLLMPhase;
  /** 0 to 1 while loading. */
  progress: number;
  text: string;
  model: string | null;
}

let state: WebLLMState = { phase: "idle", progress: 0, text: "", model: null };
const listeners = new Set<() => void>();
let engine: WebLLMEngine | null = null;
let modulePromise: Promise<WebLLMModule> | null = null;

function setState(next: Partial<WebLLMState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

export function subscribeWebLLM(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function getWebLLMState(): WebLLMState {
  return state;
}
const SERVER_STATE: WebLLMState = { phase: "idle", progress: 0, text: "", model: null };
export function getWebLLMServerState(): WebLLMState {
  return SERVER_STATE;
}

interface GPUAdapterLike {
  features: { has(name: string): boolean };
}
interface GPULike {
  requestAdapter(): Promise<GPUAdapterLike | null>;
}

export interface WebGPUSupport {
  supported: boolean;
  /** Half-precision shaders: needed by the default (smaller, faster) model builds. */
  f16: boolean;
  reason: string;
}

export async function detectWebGPU(): Promise<WebGPUSupport> {
  const gpu = (globalThis.navigator as (Navigator & { gpu?: GPULike }) | undefined)?.gpu;
  if (!gpu) {
    return {
      supported: false,
      f16: false,
      reason:
        "Ce navigateur ne propose pas WebGPU. Essayez Chrome ou Edge récents sur Android, ou Safari 26 et plus sur iPhone.",
    };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        f16: false,
        reason: "WebGPU est présent mais aucune puce graphique compatible n'a été trouvée.",
      };
    }
    return { supported: true, f16: adapter.features.has("shader-f16"), reason: "" };
  } catch {
    return { supported: false, f16: false, reason: "WebGPU n'a pas pu démarrer sur cet appareil." };
  }
}

/** Devices without half-precision shaders need the f32 build of the same model. */
export function resolveModelId(modelId: string, f16: boolean): string {
  return f16 ? modelId : modelId.replace("-q4f16_1-", "-q4f32_1-");
}

function loadModule(): Promise<WebLLMModule> {
  modulePromise ??= (import(/* @vite-ignore */ WEBLLM_URL) as Promise<WebLLMModule>).catch(
    (error: unknown) => {
      modulePromise = null;
      throw error;
    },
  );
  return modulePromise;
}

/** Downloads (first time) and starts the model. Call only from an explicit user action. */
export async function loadWebLLM(modelId: string): Promise<void> {
  if (state.phase === "loading") return;
  setState({ phase: "loading", progress: 0, text: "Vérification de l'appareil…", model: modelId });
  try {
    const support = await detectWebGPU();
    if (!support.supported) throw new ProviderError("no-webgpu", support.reason);
    if (typeof navigator !== "undefined" && navigator.onLine === false && !modulePromise) {
      throw new ProviderError(
        "offline",
        "Une connexion est nécessaire pour le premier téléchargement du modèle.",
      );
    }
    setState({ text: "Téléchargement du moteur…" });
    const webllm = await loadModule();
    if (engine) {
      await engine.unload();
      engine = null;
    }
    engine = await webllm.CreateMLCEngine(resolveModelId(modelId, support.f16), {
      initProgressCallback: (report) => {
        setState({ progress: report.progress, text: report.text });
      },
    });
    setState({ phase: "ready", progress: 1, text: "Modèle prêt sur cet appareil." });
  } catch (error) {
    engine = null;
    const message =
      error instanceof ProviderError
        ? error.userMessage
        : "Le modèle n'a pas pu être chargé. L'appareil manque peut-être de mémoire, ou le téléchargement a été interrompu.";
    console.error("[webllm]", error);
    setState({ phase: "error", progress: 0, text: message });
  }
}

export async function unloadWebLLM(): Promise<void> {
  if (engine) await engine.unload().catch(() => undefined);
  engine = null;
  setState({ phase: "idle", progress: 0, text: "", model: null });
}

/** Removes the downloaded model files from this device. */
export async function deleteWebLLMModel(modelId: string): Promise<void> {
  await unloadWebLLM();
  const webllm = await loadModule();
  await Promise.allSettled([
    webllm.deleteModelAllInfoInCache(resolveModelId(modelId, true)),
    webllm.deleteModelAllInfoInCache(resolveModelId(modelId, false)),
  ]);
}

export const webllmProvider: AIProvider = {
  id: "webllm",
  label: "Modèle sur l'appareil",
  async generate(turns: ChatTurn[], { signal, onText }: GenerateOptions): Promise<string> {
    const current = engine;
    if (!current || state.phase !== "ready") {
      throw new ProviderError(
        "not-loaded",
        "Le modèle sur l'appareil n'est pas chargé. Ouvrez Paramètres › Intelligence pour le démarrer.",
      );
    }
    const abort = () => current.interruptGenerate();
    signal.addEventListener("abort", abort);
    try {
      const stream = await current.chat.completions.create({
        messages: turns,
        stream: true,
        temperature: 0.6,
        max_tokens: 512,
      });
      let text = "";
      for await (const chunk of stream) {
        const piece = chunk.choices[0]?.delta?.content ?? "";
        if (piece) {
          text += piece;
          onText(text);
        }
      }
      if (!text.trim()) throw new ProviderError("empty", "Le modèle n'a rien répondu.");
      return text;
    } finally {
      signal.removeEventListener("abort", abort);
    }
  },
};