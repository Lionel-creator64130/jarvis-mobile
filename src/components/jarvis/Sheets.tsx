import { ExternalLink, Trash2, Wifi, WifiOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useAssistant } from "@/jarvis/assistant";
import { fromLocalInput, toLocalInput } from "@/jarvis/format";
import { useNoteMutations, useTaskMutations } from "@/jarvis/hooks";
import { SEARCH_ENGINES } from "@/jarvis/search";
import { newId, type Note, type Priority, type SearchEngineId, type Task } from "@/jarvis/types";

import { useOnline } from "./AppShell";
import { runSearch } from "./Messages";

const fieldClass =
  "w-full rounded-xl border border-input bg-surface px-3.5 py-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] max-w-2xl overflow-y-auto rounded-t-3xl border border-b-0 border-(--glass-border) bg-popover/92 px-5 pb-[calc(var(--safe-bottom)+1.25rem)] pt-6 backdrop-blur-xl"
      >
        <SheetHeader className="pr-10 text-left">
          <SheetTitle className="font-display text-xl">{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="mt-5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export function NoteSheet({
  open,
  onOpenChange,
  note,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  note?: Note | null;
}) {
  const { save, remove } = useNoteMutations();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(note?.title ?? "");
    setContent(note?.content ?? "");
    setTags(note?.tags.join(", ") ?? "");
  }, [open, note]);

  const canSave = Boolean(title.trim() || content.trim());

  const submit = () => {
    if (!canSave) return;
    const now = Date.now();
    const cleanTitle =
      title.trim() || (content.trim().split("\n")[0] ?? "").slice(0, 60) || "Sans titre";
    save.mutate(
      {
        id: note?.id ?? newId(),
        title: cleanTitle,
        content: content.trim(),
        tags: tags
          .split(",")
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
        pinned: note?.pinned ?? false,
        createdAt: note?.createdAt ?? now,
        updatedAt: now,
      },
      {
        onSuccess: () => {
          toast.success(note ? "Note mise à jour." : "Note enregistrée sur l'appareil.");
          onOpenChange(false);
        },
        onError: () => toast.error("La note n'a pas pu être enregistrée."),
      },
    );
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={note ? "Modifier la note" : "Nouvelle note"}
      description="Enregistrée uniquement sur cet appareil."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="note-title">Titre</Label>
          <Input
            id="note-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Facultatif"
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="note-content">Contenu</Label>
          <textarea
            id="note-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={5}
            className={fieldClass}
            placeholder="Ce dont vous voulez vous souvenir"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="note-tags">Étiquettes</Label>
          <Input
            id="note-tags"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="maison, travail"
            autoCapitalize="none"
          />
          <p className="text-xs text-muted-foreground">Séparez-les par des virgules.</p>
        </div>
        <div className="flex gap-3 pt-1">
          {note ? (
            <Button
              type="button"
              variant="glass"
              size="icon-touch"
              aria-label="Supprimer la note"
              className="shrink-0 text-destructive"
              onClick={() =>
                remove.mutate(note.id, {
                  onSuccess: () => {
                    toast.success("Note supprimée.");
                    onOpenChange(false);
                  },
                })
              }
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            type="submit"
            variant="glow"
            size="touch"
            className="flex-1"
            disabled={!canSave || save.isPending}
          >
            {save.isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

export function TaskSheet({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
}) {
  const { save, remove } = useTaskMutations();
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [due, setDue] = useState("");
  const [reminder, setReminder] = useState(true);
  const [priority, setPriority] = useState<Priority>("normal");

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDetails(task?.details ?? "");
    setDue(toLocalInput(task?.dueAt ?? null));
    setReminder(task?.reminder ?? true);
    setPriority(task?.priority ?? "normal");
  }, [open, task]);

  const submit = () => {
    if (!title.trim()) return;
    const now = Date.now();
    const dueAt = fromLocalInput(due);
    save.mutate(
      {
        id: task?.id ?? newId(),
        title: title.trim(),
        details: details.trim(),
        dueAt,
        reminder: dueAt !== null && reminder,
        priority,
        done: task?.done ?? false,
        createdAt: task?.createdAt ?? now,
        updatedAt: now,
      },
      {
        onSuccess: () => {
          toast.success(task ? "Tâche mise à jour." : "Tâche enregistrée sur l'appareil.");
          onOpenChange(false);
        },
        onError: () => toast.error("La tâche n'a pas pu être enregistrée."),
      },
    );
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={task ? "Modifier la tâche" : "Nouvelle tâche"}
      description="Enregistrée uniquement sur cet appareil."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="task-title">Intitulé</Label>
          <Input
            id="task-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ce qu'il faut faire"
            maxLength={160}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-details">Détails</Label>
          <textarea
            id="task-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            rows={2}
            className={fieldClass}
            placeholder="Facultatif"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="task-due">Échéance</Label>
            <Input
              id="task-due"
              type="datetime-local"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-priority">Priorité</Label>
            <Select value={priority} onValueChange={(value) => setPriority(value as Priority)}>
              <SelectTrigger id="task-priority" className="h-12 rounded-xl bg-surface text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Basse</SelectItem>
                <SelectItem value="normal">Normale</SelectItem>
                <SelectItem value="high">Haute</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="glass-soft grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-3.5">
          <div className="min-w-0">
            <Label htmlFor="task-reminder" className="text-sm">
              Rappel dans l'application
            </Label>
            <p className="mt-1 text-xs text-muted-foreground">
              Mise en avant à l'échéance quand JARVIS est ouvert. Pas de notification en
              arrière-plan.
            </p>
          </div>
          <Switch
            id="task-reminder"
            checked={reminder && Boolean(due)}
            disabled={!due}
            onCheckedChange={setReminder}
          />
        </div>
        <div className="flex gap-3 pt-1">
          {task ? (
            <Button
              type="button"
              variant="glass"
              size="icon-touch"
              aria-label="Supprimer la tâche"
              className="shrink-0 text-destructive"
              onClick={() =>
                remove.mutate(task.id, {
                  onSuccess: () => {
                    toast.success("Tâche supprimée.");
                    onOpenChange(false);
                  },
                })
              }
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            type="submit"
            variant="glow"
            size="touch"
            className="flex-1"
            disabled={!title.trim() || save.isPending}
          >
            {save.isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

export function SearchSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { settings, updateSettings } = useAssistant();
  const online = useOnline();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Recherche web"
      description="JARVIS ne lit pas le web : la recherche s'ouvre dans votre navigateur, sur le moteur choisi."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (runSearch(settings.searchEngine, query)) onOpenChange(false);
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="search-query">Votre recherche</Label>
          <Input
            id="search-query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Par exemple : horaires de la piscine"
            enterKeyHint="search"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="search-engine">Moteur</Label>
          <Select
            value={settings.searchEngine}
            onValueChange={(value) =>
              updateSettings((current) => ({ ...current, searchEngine: value as SearchEngineId }))
            }
          >
            <SelectTrigger id="search-engine" className="h-12 rounded-xl bg-surface text-base">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SEARCH_ENGINES).map(([id, engine]) => (
                <SelectItem key={id} value={id}>
                  {engine.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p
          role="status"
          className={`flex items-center gap-2 text-sm ${online ? "text-muted-foreground" : "text-warning"}`}
        >
          {online ? (
            <Wifi className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          )}
          {online
            ? "Connexion détectée. Votre recherche sera envoyée à ce moteur uniquement."
            : "Hors ligne : la recherche web n'est pas possible pour l'instant."}
        </p>
        <Button
          type="submit"
          variant="glow"
          size="touch"
          className="w-full"
          disabled={!query.trim() || !online}
        >
          Ouvrir la recherche
          <ExternalLink aria-hidden="true" />
        </Button>
      </form>
    </BottomSheet>
  );
}