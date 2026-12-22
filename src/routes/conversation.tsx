import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef } from "react";

import { Composer } from "@/components/jarvis/Composer";
import { MessageBubble, StreamingBubble } from "@/components/jarvis/Messages";
import { Button } from "@/components/ui/button";
import { useAssistant } from "@/jarvis/assistant";

export const Route = createFileRoute("/conversation")({
  head: () => ({
    meta: [
      { title: "Conversation — JARVIS MOBILE" },
      { name: "description", content: "L'historique de vos échanges avec JARVIS, conservé sur votre appareil." },
      { property: "og:title", content: "Conversation — JARVIS MOBILE" },
      { property: "og:description", content: "L'historique de vos échanges avec JARVIS, conservé sur votre appareil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Conversation,
});

function Conversation() {
  const { messages, messagesLoading, streaming, newConversation } = useAssistant();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length, streaming]);

  return (
    <div className="flex h-(--screen-h) flex-col gap-3 py-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="truncate text-2xl font-semibold text-glow">Conversation</h1>
        <Button variant="glass" size="touch" onClick={() => void newConversation()}>
          <Plus aria-hidden="true" />
          Nouvelle
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {messagesLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Chargement…</p>
        ) : messages.length === 0 && streaming === null ? (
          <div className="glass mt-6 rounded-2xl p-5 text-center">
            <p className="font-display text-lg">Aucun message pour l'instant</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Essayez « aide », « note : acheter du café » ou « rappelle-moi d'appeler le garage
              demain à 9h ».
            </p>
          </div>
        ) : (
          <ul className="space-y-3 pb-2">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            {streaming !== null ? <StreamingBubble text={streaming} /> : null}
          </ul>
        )}
        <div ref={end} />
      </div>
      <Composer />
    </div>
  );
}