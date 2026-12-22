import { ArrowUp, Mic, MicOff, Square } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAssistant } from "@/jarvis/assistant";
import { cn } from "@/lib/utils";

export interface ComposerHandle {
  focus: () => void;
}

export const Composer = forwardRef<ComposerHandle, { className?: string }>(function Composer(
  { className },
  ref,
) {
  const { send, stop, status, interim, listenSupported, toggleListening, ready } = useAssistant();
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus() }), []);

  const listening = status === "listening";
  const busy = status === "thinking" || status === "speaking";
  const shown = listening ? interim : text;

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [shown]);

  const submit = () => {
    const value = text.trim();
    if (!value || status === "thinking") return;
    setText("");
    void send(value);
  };

  return (
    <form
      className={cn("glass flex items-end gap-2 rounded-[1.75rem] p-1.5", className)}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {listenSupported ? (
        <Button
          type="button"
          size="icon-touch"
          variant={listening ? "glow" : "ghost"}
          onClick={toggleListening}
          disabled={status === "thinking"}
          aria-pressed={listening}
          aria-label={listening ? "Arrêter la dictée" : "Dicter un message"}
          className="shrink-0"
        >
          {listening ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
        </Button>
      ) : null}
      <label htmlFor="message-jarvis" className="sr-only">
        Message pour JARVIS
      </label>
      <textarea
        id="message-jarvis"
        ref={field}
        rows={1}
        value={shown}
        readOnly={listening}
        disabled={!ready}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder={listening ? "Je vous écoute…" : "Écrivez à JARVIS…"}
        enterKeyHint="send"
        className={cn(
          "min-h-12 min-w-0 flex-1 resize-none bg-transparent py-3 text-base leading-6 text-foreground placeholder:text-muted-foreground focus:outline-hidden",
          listenSupported ? "px-1" : "pl-4 pr-1",
        )}
      />
      {busy ? (
        <Button
          type="button"
          size="icon-touch"
          variant="glass"
          onClick={stop}
          aria-label={status === "speaking" ? "Arrêter la lecture" : "Interrompre la réponse"}
          className="shrink-0"
        >
          <Square aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="submit"
          size="icon-touch"
          variant="glow"
          disabled={!text.trim() || listening}
          aria-label="Envoyer"
          className="shrink-0"
        >
          <ArrowUp aria-hidden="true" />
        </Button>
      )}
    </form>
  );
});