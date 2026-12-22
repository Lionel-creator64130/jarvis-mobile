// Picks the engine for free-form questions and reports each engine's real status.
import type { Settings } from "../types";
import { createEndpointProvider, isMixedContentBlocked } from "./endpoint";
import type { AIProvider, ChatTurn, ProviderStatus } from "./types";
import { webllmProvider, type WebLLMState } from "./webllm";

export const COMMANDS_LABEL = "Commandes locales";

export function providerStatuses(
  settings: Settings,
  webllm: WebLLMState,
  pageProtocol: string,
): ProviderStatus[] {
  const { ai } = settings;
  const webllmStatus: ProviderStatus = {
    id: "webllm",
    label: "Modèle sur l'appareil (WebLLM)",
    state:
      webllm.phase === "ready"
        ? "ready"
        : webllm.phase === "loading"
          ? "loading"
          : webllm.phase === "error"
            ? "error"
            : "not-configured",
    detail:
      webllm.phase === "ready"
        ? "Chargé en mémoire. Les réponses sont calculées sur cet appareil."
        : webllm.phase === "loading"
          ? webllm.text || "Chargement…"
          : webllm.phase === "error"
            ? webllm.text
            : ai.webllmConsent
              ? "Autorisé mais non chargé. À démarrer à chaque ouverture."
              : "Non activé. Aucun modèle n'est téléchargé.",
  };
  const hasEndpoint = Boolean(ai.endpointUrl.trim() && ai.endpointModel.trim());
  const blocked = hasEndpoint && isMixedContentBlocked(ai.endpointUrl, pageProtocol);
  const endpointStatus: ProviderStatus = {
    id: "endpoint",
    label: "Serveur personnel (Ollama, LM Studio…)",
    state: blocked ? "error" : hasEndpoint ? "ready" : "not-configured",
    detail: blocked
      ? "Adresse en http refusée par le navigateur depuis une page sécurisée (https)."
      : hasEndpoint
        ? `Configuré : ${ai.endpointModel}. Joignable seulement si votre serveur est allumé.`
        : "Non configuré. Aucune adresse enregistrée.",
  };
  return [
    {
      id: "commands",
      label: COMMANDS_LABEL,
      state: "ready",
      detail:
        "Toujours disponible, hors ligne. Reconnaît des commandes précises ; ce n'est pas une IA générative.",
    },
    webllmStatus,
    endpointStatus,
  ];
}

/** The engine for free-form questions, or null when none is usable right now. */
export function resolveGenerativeProvider(
  settings: Settings,
  webllm: WebLLMState,
): AIProvider | null {
  const { ai } = settings;
  if (ai.provider === "webllm" && webllm.phase === "ready") return webllmProvider;
  if (ai.provider === "endpoint" && ai.endpointUrl.trim() && ai.endpointModel.trim()) {
    return createEndpointProvider(ai.endpointUrl, ai.endpointModel);
  }
  return null;
}

export function buildSystemPrompt(settings: Settings, now: Date): string {
  const name = settings.userName.trim();
  return [
    "Tu es JARVIS, un assistant personnel qui fonctionne sur le téléphone de l'utilisateur.",
    "Réponds en français, de façon brève, précise et courtoise.",
    "Tu n'as pas accès à internet ni à des données en temps réel : si une réponse demande une information récente, dis-le et propose à l'utilisateur de lancer une recherche web.",
    "N'invente jamais de faits, de sources ou de résultats de recherche.",
    name ? `L'utilisateur s'appelle ${name}.` : "",
    `Date et heure de l'appareil : ${now.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Keep the prompt small for on-device models: system prompt plus the latest turns. */
export function buildTurns(
  system: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  maxTurns = 12,
): ChatTurn[] {
  return [{ role: "system", content: system }, ...history.slice(-maxTurns)];
}