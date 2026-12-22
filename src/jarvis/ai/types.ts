// Provider abstraction: every text engine, local or remote, implements AIProvider.
import type { ProviderId } from "../types";

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateOptions {
  signal: AbortSignal;
  /** Called with the full text so far each time new text arrives. */
  onText: (text: string) => void;
}

export interface AIProvider {
  id: ProviderId;
  label: string;
  generate(turns: ChatTurn[], options: GenerateOptions): Promise<string>;
}

export type ProviderState = "ready" | "not-configured" | "unsupported" | "loading" | "error";

export interface ProviderStatus {
  id: ProviderId;
  label: string;
  state: ProviderState;
  /** One short French sentence shown in the status panel. */
  detail: string;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}