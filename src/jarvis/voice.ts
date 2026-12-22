// Thin, feature-detected wrappers around the browser's speech features.
import type { Settings } from "./types";

interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}
interface RecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
}
export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

export interface Platform {
  ios: boolean;
  android: boolean;
  standalone: boolean;
  /** iOS browsers other than Safari cannot install to the home screen the same way. */
  iosSafari: boolean;
}

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") {
    return { ios: false, android: false, standalone: false, iosSafari: false };
  }
  const ua = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const iosSafari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return { ios, android, standalone, iosSafari };
}

export function synthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function recognitionSupported(): boolean {
  return recognitionCtor() !== null;
}

export function createRecognition(lang: string): Recognition | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  return recognition;
}

export function recognitionErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Le micro est refusé. Autorisez-le dans les réglages du navigateur, ou écrivez votre message.";
    case "no-speech":
      return "Je n'ai rien entendu. Réessayez ou écrivez votre message.";
    case "audio-capture":
      return "Aucun micro n'a été trouvé sur cet appareil.";
    case "network":
      return "La dictée de ce navigateur a besoin d'une connexion internet.";
    case "language-not-supported":
      return "Cette langue de dictée n'est pas prise en charge par ce navigateur.";
    default:
      return "La dictée s'est interrompue. Vous pouvez écrire votre message.";
  }
}

/** Device voices load asynchronously on most browsers. */
export function watchVoices(onChange: (voices: SpeechSynthesisVoice[]) => void): () => void {
  if (!synthesisSupported()) {
    onChange([]);
    return () => undefined;
  }
  const synth = window.speechSynthesis;
  const update = () => onChange(synth.getVoices());
  update();
  synth.addEventListener?.("voiceschanged", update);
  // Some mobile browsers never fire voiceschanged: poll briefly.
  const timers = [250, 1000, 2500].map((ms) => window.setTimeout(update, ms));
  return () => {
    synth.removeEventListener?.("voiceschanged", update);
    timers.forEach((timer) => window.clearTimeout(timer));
  };
}

export function pickVoice(
  voices: SpeechSynthesisVoice[],
  voiceURI: string,
  lang: string,
): SpeechSynthesisVoice | null {
  const exact = voices.find((voice) => voice.voiceURI === voiceURI);
  if (exact) return exact;
  const prefix = lang.slice(0, 2).toLowerCase();
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix) && voice.default) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ??
    null
  );
}

/** Text read aloud should not include list bullets or markdown marks. */
export function speakableText(text: string): string {
  return text
    .replace(/[•*_#`«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function speak(
  text: string,
  voiceSettings: Settings["voice"],
  handlers: { onStart?: () => void; onEnd?: () => void },
): boolean {
  if (!synthesisSupported()) return false;
  const content = speakableText(text);
  if (!content) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(content);
  const voice = pickVoice(synth.getVoices(), voiceSettings.voiceURI, voiceSettings.recognitionLang);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = voiceSettings.recognitionLang;
  }
  utterance.rate = voiceSettings.rate;
  utterance.pitch = voiceSettings.pitch;
  utterance.volume = voiceSettings.volume;
  let finished = false;
  const end = () => {
    if (finished) return;
    finished = true;
    handlers.onEnd?.();
  };
  utterance.onstart = () => handlers.onStart?.();
  utterance.onend = end;
  utterance.onerror = end;
  synth.speak(utterance);
  return true;
}

export function cancelSpeech(): void {
  if (synthesisSupported()) window.speechSynthesis.cancel();
}

/**
 * iOS only lets a page speak after a tap. Calling this inside the tap that sends a
 * message lets the reply be read aloud a moment later.
 */
export function unlockSpeech(): void {
  if (!synthesisSupported()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) return;
  const utterance = new SpeechSynthesisUtterance(" ");
  utterance.volume = 0;
  synth.speak(utterance);
}