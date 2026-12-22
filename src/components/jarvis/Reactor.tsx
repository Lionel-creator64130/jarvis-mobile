import type { CoreStatus } from "@/jarvis/assistant";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<CoreStatus, string> = {
  idle: "En veille",
  listening: "À l'écoute",
  thinking: "Réflexion",
  speaking: "Réponse vocale",
};

/** The holographic core. Purely visual: wrap it in a button to make it interactive. */
export function Reactor({ status, className }: { status: CoreStatus; className?: string }) {
  return (
    <div className={cn("reactor", className)} data-state={status} aria-hidden="true">
      <div className="reactor-halo" />
      <svg viewBox="0 0 200 200" role="presentation">
        <defs>
          <radialGradient id="reactor-heart" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="oklch(0.99 0.01 210)" />
            <stop offset="42%" stopColor="var(--core)" />
            <stop offset="100%" stopColor="var(--core-deep)" />
          </radialGradient>
          <radialGradient id="reactor-well" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="oklch(0.14 0.04 255 / 0%)" />
            <stop offset="100%" stopColor="oklch(0.1 0.03 255 / 55%)" />
          </radialGradient>
        </defs>

        <circle className="ripple ripple-1" cx="100" cy="100" r="62" strokeWidth="1.2" />
        <circle className="ripple ripple-2" cx="100" cy="100" r="62" strokeWidth="1.2" />

        <circle
          className="ring ring-1"
          cx="100"
          cy="100"
          r="94"
          strokeWidth="0.8"
          strokeDasharray="2 9"
          opacity="0.55"
        />
        <circle
          className="ring ring-2"
          cx="100"
          cy="100"
          r="84"
          strokeWidth="1.6"
          strokeDasharray="96 36 18 36"
          strokeLinecap="round"
          opacity="0.8"
        />
        <circle
          className="ring ring-3"
          cx="100"
          cy="100"
          r="74"
          strokeWidth="5"
          strokeDasharray="1 7.6"
          opacity="0.4"
        />
        <circle cx="100" cy="100" r="66" fill="url(#reactor-well)" />
        <circle
          className="ring"
          cx="100"
          cy="100"
          r="64"
          strokeWidth="0.9"
          opacity="0.75"
        />
        <circle
          className="ring sweep"
          cx="100"
          cy="100"
          r="64"
          strokeWidth="3"
          strokeDasharray="70 332"
          strokeLinecap="round"
        />
        <circle
          className="ring ring-segments"
          cx="100"
          cy="100"
          r="50"
          strokeWidth="9"
          strokeDasharray="22.4 9"
          opacity="0.82"
        />
        <circle className="ring" cx="100" cy="100" r="38" strokeWidth="1" opacity="0.6" />
        <g className="heart">
          <circle cx="100" cy="100" r="29" fill="url(#reactor-heart)" />
          <circle
            cx="100"
            cy="100"
            r="29"
            fill="none"
            stroke="oklch(1 0 0 / 55%)"
            strokeWidth="0.8"
          />
        </g>
      </svg>
    </div>
  );
}