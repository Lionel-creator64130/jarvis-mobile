import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";

import { Page, PageHeader } from "@/components/jarvis/AppShell";
import { NoteSheet } from "@/components/jarvis/Sheets";
import { Button } from "@/components/ui/button";
import { formatStamp } from "@/jarvis/format";
import { useNotes } from "@/jarvis/hooks";
import type { Note } from "@/jarvis/types";

export const Route = createFileRoute("/memoire")({
  head: () => ({
    meta: [
      { title: "Mémoire — JARVIS MOBILE" },
      { name: "description", content: "Vos notes personnelles, enregistrées uniquement sur votre appareil." },
      { property: "og:title", content: "Mémoire — JARVIS MOBILE" },
      { property: "og:description", content: "Vos notes personnelles, enregistrées uniquement sur votre appareil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Memoire,
});

function Memoire() {
  const notes = useNotes();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);

  return (
    <Page>
      <PageHeader
        title="Mémoire"
        subtitle="Vos notes, sur cet appareil."
        action={
          <Button
            variant="glow"
            size="touch"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus aria-hidden="true" />
            Note
          </Button>
        }
      />
      {notes.isPending ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Chargement…</p>
      ) : notes.isError ? (
        <p role="alert" className="glass rounded-2xl p-5 text-sm text-warning">
          Les notes n'ont pas pu être lues sur cet appareil.
        </p>
      ) : notes.data.length === 0 ? (
        <div className="glass rounded-2xl p-5 text-center">
          <p className="font-display text-lg">Aucune note</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ajoutez-en une ici, ou dites à JARVIS « note : … ».
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {notes.data.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                className="glass w-full rounded-2xl p-4 text-left"
                onClick={() => {
                  setEditing(note);
                  setOpen(true);
                }}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate font-semibold">{note.title || "Sans titre"}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {note.demo ? "Exemple · " : ""}
                    {formatStamp(note.updatedAt)}
                  </span>
                </span>
                {note.content ? (
                  <span className="mt-1.5 line-clamp-2 block text-sm text-muted-foreground">
                    {note.content}
                  </span>
                ) : null}
                {note.tags.length > 0 ? (
                  <span className="mt-2 block text-xs text-primary">
                    {note.tags.map((tag) => `#${tag}`).join("  ")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      <NoteSheet open={open} onOpenChange={setOpen} note={editing} />
    </Page>
  );
}