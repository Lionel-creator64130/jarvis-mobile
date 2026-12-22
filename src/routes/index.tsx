import { createFileRoute, Link } from "@tanstack/react-router";
import { ListPlus, NotebookPen, Search, SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";

import { Composer, type ComposerHandle } from "@/components/jarvis/Composer";
import { ActionButton } from "@/components/jarvis/Messages";
import { Reactor, STATUS_LABEL } from "@/components/jarvis/Reactor";
import { NoteSheet, SearchSheet, TaskSheet } from "@/components/jarvis/Sheets";
import { useAssistant } from "@/jarvis/assistant";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Accueil — JARVIS MOBILE" },
      { name: "description", content: "Parlez ou écrivez à JARVIS, ajoutez une note ou une tâche, lancez une recherche web." },
      { property: "og:title", content: "Accueil — JARVIS MOBILE" },
      { property: "og:description", content: "Parlez ou écrivez à JARVIS, ajoutez une note ou une tâche, lancez une recherche web." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const quick = "glass flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-xs font-semibold text-foreground transition-colors hover:text-primary";

function Home() {
  const { status, messages, streaming, interim, listenSupported, toggleListening, stop } = useAssistant();
  const composer = useRef<ComposerHandle>(null);
  const [sheet, setSheet] = useState<"note" | "task" | "search" | null>(null);
  const last = [...messages].reverse().find((message) => message.role === "assistant");

  const onCore = () => {
    if (status === "thinking" || status === "speaking") stop();
    else if (listenSupported) toggleListening();
    else composer.current?.focus();
  };
  const hint =
    status === "listening"
      ? interim || "Parlez, je vous écoute"
      : status === "thinking"
        ? "Je prépare la réponse"
        : status === "speaking"
          ? "Touchez le cœur pour m'interrompre"
          : listenSupported
            ? "Touchez le cœur pour parler"
            : "Écrivez votre message ci-dessous";

  return (
    <div className="flex min-h-(--screen-h) flex-col gap-4 py-4">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-lg font-semibold tracking-[0.22em] text-glow">JARVIS MOBILE</h1>
        <span className="label-caps text-muted-foreground">Sur l'appareil</span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-4" aria-label="Cœur de l'assistant">
        <button
          type="button"
          onClick={onCore}
          className="rounded-full"
          aria-label={`État : ${STATUS_LABEL[status]}. ${hint}`}
        >
          <Reactor status={status} className="w-[clamp(11rem,34dvh,19rem)]" />
        </button>
        <div className="text-center" role="status" aria-live="polite">
          <p className="label-caps text-primary">{STATUS_LABEL[status]}</p>
          <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{hint}</p>
        </div>
      </section>

      {streaming !== null || last ? (
        <section className="glass rounded-2xl px-4 py-3" aria-label="Dernière réponse">
          <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed">
            {streaming !== null ? streaming || "Réflexion en cours…" : last?.content}
          </p>
          {streaming === null && last?.action ? <ActionButton action={last.action} /> : null}
          <Link to="/conversation" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-primary">
            Voir la conversation
          </Link>
        </section>
      ) : null}

      <nav aria-label="Actions rapides" className="grid grid-cols-4 gap-2">
        <button type="button" className={quick} onClick={() => setSheet("note")}>
          <NotebookPen className="size-5 text-primary" aria-hidden="true" />
          Note
        </button>
        <button type="button" className={quick} onClick={() => setSheet("task")}>
          <ListPlus className="size-5 text-primary" aria-hidden="true" />
          Tâche
        </button>
        <button type="button" className={quick} onClick={() => setSheet("search")}>
          <Search className="size-5 text-primary" aria-hidden="true" />
          Web
        </button>
        <Link to="/parametres" className={quick}>
          <SlidersHorizontal className="size-5 text-primary" aria-hidden="true" />
          Réglages
        </Link>
      </nav>

      <Composer ref={composer} />

      <NoteSheet open={sheet === "note"} onOpenChange={(open) => setSheet(open ? "note" : null)} />
      <TaskSheet open={sheet === "task"} onOpenChange={(open) => setSheet(open ? "task" : null)} />
      <SearchSheet open={sheet === "search"} onOpenChange={(open) => setSheet(open ? "search" : null)} />
    </div>
  );
}