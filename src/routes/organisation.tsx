import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";

import { Page, PageHeader } from "@/components/jarvis/AppShell";
import { TaskSheet } from "@/components/jarvis/Sheets";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDue } from "@/jarvis/format";
import { useTaskMutations, useTasks } from "@/jarvis/hooks";
import type { Task } from "@/jarvis/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/organisation")({
  head: () => ({
    meta: [
      { title: "Organisation — JARVIS MOBILE" },
      { name: "description", content: "Vos tâches et rappels, enregistrés uniquement sur votre appareil." },
      { property: "og:title", content: "Organisation — JARVIS MOBILE" },
      { property: "og:description", content: "Vos tâches et rappels, enregistrés uniquement sur votre appareil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Organisation,
});

function Organisation() {
  const tasks = useTasks();
  const { save } = useTaskMutations();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const now = Date.now();

  return (
    <Page>
      <PageHeader
        title="Organisation"
        subtitle="Tâches et rappels, sur cet appareil."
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
            Tâche
          </Button>
        }
      />
      {tasks.isPending ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Chargement…</p>
      ) : tasks.isError ? (
        <p role="alert" className="glass rounded-2xl p-5 text-sm text-warning">
          Les tâches n'ont pas pu être lues sur cet appareil.
        </p>
      ) : tasks.data.length === 0 ? (
        <div className="glass rounded-2xl p-5 text-center">
          <p className="font-display text-lg">Aucune tâche</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ajoutez-en une ici, ou dites à JARVIS « rappelle-moi de … demain à 9h ».
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {tasks.data.map((task) => {
            const late = !task.done && task.dueAt !== null && task.dueAt <= now;
            return (
              <li
                key={task.id}
                className={cn(
                  "glass grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1 rounded-2xl pr-4",
                  late && "border-warning/60",
                )}
              >
                <label className="flex size-14 items-center justify-center">
                  <Checkbox
                    checked={task.done}
                    onCheckedChange={(checked) =>
                      save.mutate({ ...task, done: checked === true, updatedAt: Date.now() })
                    }
                    aria-label={`Marquer « ${task.title} » comme ${task.done ? "à faire" : "terminée"}`}
                    className="size-6 rounded-full"
                  />
                </label>
                <button
                  type="button"
                  className="min-w-0 py-3.5 text-left"
                  onClick={() => {
                    setEditing(task);
                    setOpen(true);
                  }}
                >
                  <span
                    className={cn(
                      "block truncate font-semibold",
                      task.done && "text-muted-foreground line-through",
                    )}
                  >
                    {task.title}
                  </span>
                  <span className={cn("mt-1 block text-xs", late ? "text-warning" : "text-muted-foreground")}>
                    {task.demo ? "Exemple · " : ""}
                    {task.dueAt !== null
                      ? `${late ? "Échue : " : ""}${formatDue(task.dueAt)}`
                      : "Sans échéance"}
                    {task.priority === "high" ? " · priorité haute" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <TaskSheet open={open} onOpenChange={setOpen} task={editing} />
    </Page>
  );
}