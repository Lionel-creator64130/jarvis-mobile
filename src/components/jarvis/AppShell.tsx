import { Link } from "@tanstack/react-router";
import { BrainCircuit, CircleDot, ListChecks, MessagesSquare, SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { useAssistant } from "@/jarvis/assistant";
import { registerOfflineSupport } from "@/jarvis/pwa";

const NAV = [
  { to: "/", label: "Accueil", icon: CircleDot },
  { to: "/conversation", label: "Conversation", icon: MessagesSquare },
  { to: "/memoire", label: "Mémoire", icon: BrainCircuit },
  { to: "/organisation", label: "Organisation", icon: ListChecks },
  { to: "/parametres", label: "Paramètres", icon: SlidersHorizontal },
] as const;

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { storageError } = useAssistant();

  useEffect(() => {
    void registerOfflineSupport();
  }, []);

  return (
    <div className="relative min-h-dvh">
      <div className="scene pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="ambient ambient-a" />
        <div className="ambient ambient-b" />
      </div>

      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Aller au contenu
      </a>

      <div className="md:pl-24">
        <main
          id="contenu"
          className="mx-auto w-full max-w-6xl px-[calc(var(--safe-left)+1rem)] pr-[calc(var(--safe-right)+1rem)] pt-(--safe-top) md:px-10 lg:px-14"
        >
          {storageError ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
            >
              {storageError}
            </p>
          ) : null}
          {children}
        </main>
      </div>

      <nav
        aria-label="Navigation principale"
        className="glass fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-(--safe-bottom) pl-(--safe-left) pr-(--safe-right) md:inset-y-0 md:left-0 md:right-auto md:w-24 md:border-y-0 md:border-l-0 md:border-r md:pb-0"
      >
        <ul className="mx-auto flex h-(--nav-h) max-w-2xl items-stretch md:h-full md:flex-col md:justify-center md:gap-2 md:px-2">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to} className="min-w-0 flex-1 md:flex-none">
              <Link
                to={to}
                activeOptions={{ exact: true }}
                className="group flex h-full min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary md:h-auto md:py-3"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-primary/15 group-aria-[current=page]:shadow-(--shadow-glow)">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="w-full truncate text-center text-[0.6875rem] font-semibold leading-none">
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-4 pt-5">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold text-glow">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

/** A scrolling page: leaves room for the bottom navigation bar. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="pb-[calc(var(--nav-h)+var(--safe-bottom)+1.5rem)] md:pb-10">{children}</div>
  );
}