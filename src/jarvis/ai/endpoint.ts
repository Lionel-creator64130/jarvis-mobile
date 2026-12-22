// Adapter for an OpenAI-compatible server the user runs themselves (Ollama, LM Studio,
// llama.cpp). Nothing is contacted until the user enters an address.
import { ProviderError, type AIProvider, type ChatTurn, type GenerateOptions } from "./types";

export function normalizeBaseUrl(url: string): string {
  return url
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/v1$/, "");
}

/** A page served over https cannot call a plain http address, except localhost. */
export function isMixedContentBlocked(url: string, pageProtocol: string): boolean {
  try {
    const parsed = new URL(url);
    if (pageProtocol !== "https:" || parsed.protocol !== "http:") return false;
    return !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

export async function listEndpointModels(baseUrl: string, signal?: AbortSignal): Promise<string[]> {
  const init: RequestInit = signal ? { signal } : {};
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}/v1/models`, init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body: unknown = await response.json();
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return data
    .map((entry) => (entry as { id?: unknown }).id)
    .filter((id): id is string => typeof id === "string");
}

export function createEndpointProvider(baseUrl: string, model: string): AIProvider {
  return {
    id: "endpoint",
    label: "Serveur personnel",
    async generate(turns: ChatTurn[], { signal, onText }: GenerateOptions): Promise<string> {
      let response: Response;
      try {
        response = await fetch(`${normalizeBaseUrl(baseUrl)}/v1/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages: turns, stream: true }),
          signal,
        });
      } catch (error) {
        if (signal.aborted) throw error;
        throw new ProviderError(
          String(error),
          "Impossible de joindre votre serveur. Vérifiez qu'il est allumé, sur le même réseau, et qu'il autorise cette application.",
        );
      }
      if (!response.ok || !response.body) {
        throw new ProviderError(
          `HTTP ${response.status}`,
          `Votre serveur a répondu avec une erreur (${response.status}). Vérifiez le nom du modèle.`,
        );
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const json = JSON.parse(data) as {
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            };
            const piece =
              json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.message?.content ?? "";
            if (piece) {
              text += piece;
              onText(text);
            }
          } catch {
            // Ignore keep-alive or partial lines.
          }
        }
      }
      if (!text.trim()) {
        throw new ProviderError("empty", "Votre serveur n'a renvoyé aucune réponse.");
      }
      return text;
    },
  };
}