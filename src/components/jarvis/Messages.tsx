import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ExternalLink, Volume2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAssistant } from "@/jarvis/assistant";
import { formatStamp } from "@/jarvis/format";
import { openSearch, SEARCH_ENGINES } from "@/jarvis/search";
import type { ChatMessage, MessageAction, SearchEngineId } from "@/jarvis/types";
import { cn } from "@/lib/utils";

export function runSearch(engine: SearchEngineId, query: string): boolean {
  const result = openSearch(engine, query);
  if (result.ok) return true;
  toast.error(
    result.reason === "offline"
      ? "Vous êtes hors ligne : la recherche web a besoin d'une connexion."
      : "Écrivez d'abord ce que vous cherchez.",
  );
  return false;
}

export function ActionButton({ action }: { action: MessageAction }) {
  const { settings } = useAssistant();
  if (action.type === "search") {
    return (
      <Button
        type="button"
        variant="glass"
        size="touch"
        className="mt-3 w-full justify-between sm:w-auto"
        onClick={() => runSearch(settings.searchEngine, action.query)}
      >
        <span className="truncate">
          Ouvrir sur {SEARCH_ENGINES[settings.searchEngine].label}
        </span>
        <ExternalLink aria-hidden="true" />
      </Button>
    );
  }
  return (
    <Button asChild variant="glass" size="touch" className="mt-3 w-full justify-between sm:w-auto">
      <Link to={action.to}>
        <span className="truncate">{action.label}</span>
        <ArrowUpRight aria-hidden="true" />
      </Link>
    </Button>
  );
}

export function MessageBubble({ message }: { message: ChatMessage }) {
  const { speakSupported, speakText } = useAssistant();
  const mine = message.role === "user";
  return (
    <li className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <article
        className={cn(
          "max-w-[88%] rounded-3xl px-4 py-3",
          mine
            ? "rounded-br-lg bg-primary/90 text-primary-foreground"
            : "glass rounded-bl-lg text-foreground",
          message.error && "border-warning/50",
        )}
      >
        <p className="sr-only">{mine ? "Vous" : "JARVIS"}</p>
        <p className="whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">
          {message.content}
        </p>
        {message.action ? <ActionButton action={message.action} /> : null}
        <footer
          className={cn(
            "mt-2 flex items-center gap-2 text-xs",
            mine ? "justify-end text-primary-foreground/75" : "text-muted-foreground",
          )}
        >
          {!mine && message.source ? <span className="truncate">{message.source}</span> : null}
          {!mine && message.source ? <span aria-hidden="true">·</span> : null}
          <time dateTime={new Date(message.createdAt).toISOString()}>
            {formatStamp(message.createdAt)}
          </time>
          {!mine && speakSupported ? (
            <button
              type="button"
              onClick={() => speakText(message.content)}
              className="-my-2 -mr-2 ml-auto flex size-10 items-center justify-center rounded-full text-muted-foreground hover:text-primary"
              aria-label="Lire ce message à voix haute"
            >
              <Volume2 className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </footer>
      </article>
    </li>
  );
}

export function StreamingBubble({ text }: { text: string }) {
  return (
    <li className="flex justify-start" aria-live="polite">
      <article className="glass max-w-[88%] rounded-3xl rounded-bl-lg px-4 py-3">
        <p className="sr-only">JARVIS écrit</p>
        <p className="typing-caret whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">
          {text || "Réflexion en cours"}
        </p>
      </article>
    </li>
  );
}