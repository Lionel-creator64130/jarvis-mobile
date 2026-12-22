// Built-in command interpreter. It is NOT a language model: it recognises a fixed
// set of French (and a few English) phrasings and turns them into local actions.

export type Intent =
  | { kind: "note"; title: string; content: string }
  | { kind: "task"; title: string; dueAt: number | null }
  | { kind: "listTasks" }
  | { kind: "listNotes" }
  | { kind: "search"; query: string }
  | { kind: "time" }
  | { kind: "date" }
  | { kind: "help" }
  | { kind: "greeting" }
  | { kind: "identity" }
  | { kind: "unknown" };

/** Lowercase and remove accents, keeping one character per original character. */
export function normalize(text: string): string {
  return Array.from(text.normalize("NFC"))
    .map((ch) => {
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return base.length === 1 ? base.toLowerCase() : ch.length === 1 ? ch.toLowerCase() : "?";
    })
    .join("")
    .replace(/[’`]/g, "'");
}

function cleanup(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g, "")
    .trim();
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** Remove [start, end) ranges from text. */
function cut(text: string, ranges: Array<[number, number]>): string {
  const sorted = [...ranges].sort((a, b) => b[0] - a[0]);
  let out = text;
  for (const [start, end] of sorted) out = out.slice(0, start) + " " + out.slice(end);
  return out;
}

/**
 * Find a date/time expression ("demain à 14h30", "dans 2 heures", "ce soir") and
 * return it with the remaining text.
 */
export function parseDue(text: string, now: Date): { dueAt: number | null; rest: string } {
  const original = text.normalize("NFC");
  const norm = normalize(original);
  const ranges: Array<[number, number]> = [];
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(norm);
    if (m) ranges.push([m.index, m.index + m[0].length]);
    return m;
  };

  const relative = take(
    /\b(?:dans|in)\s+(\d{1,3}|une?|an?)\s*(minutes?|min|mn|heures?|hours?|h|jours?|days?|semaines?|weeks?)\b/,
  );
  if (relative) {
    const rawAmount = relative[1] ?? "1";
    const amount = /^\d+$/.test(rawAmount) ? Number(rawAmount) : 1;
    const unit = relative[2] ?? "";
    const ms = /^(min|mn)/.test(unit)
      ? 60_000
      : /^(h|hour)/.test(unit)
        ? 3_600_000
        : /^(jour|day)/.test(unit)
          ? 86_400_000
          : 604_800_000;
    return { dueAt: now.getTime() + amount * ms, rest: cleanup(cut(original, ranges)) };
  }

  let dayOffset: number | null = null;
  let defaultHour = 9;
  if (take(/\bapres[- ]demain\b/)) dayOffset = 2;
  else if (take(/\b(?:demain|tomorrow)\b/)) dayOffset = 1;
  else if (take(/\b(?:aujourd'hui|today)\b/)) dayOffset = 0;
  if (take(/\bce soir\b|\btonight\b/)) {
    dayOffset ??= 0;
    defaultHour = 19;
  } else if (take(/\b(?:ce|le|demain) matin\b/)) {
    dayOffset ??= 0;
    defaultHour = 9;
  } else if (take(/\bcet apres[- ]midi\b/)) {
    dayOffset ??= 0;
    defaultHour = 15;
  }

  const time =
    take(/\b(?:a|at|vers)\s+(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/) ??
    take(/\b(\d{1,2})\s*h\s*(\d{2})?\b/) ??
    take(/\b(?:a|at)\s+(\d{1,2}):(\d{2})\b/);
  let hour: number | null = null;
  let minute = 0;
  if (time) {
    const h = Number(time[1]);
    const m = time[2] ? Number(time[2]) : 0;
    if (h <= 23 && m <= 59) {
      hour = h;
      minute = m;
    }
  }
  if (take(/\b(?:a )?midi\b/)) hour ??= 12;

  if (dayOffset === null && hour === null) return { dueAt: null, rest: cleanup(original) };

  const due = new Date(now);
  due.setSeconds(0, 0);
  due.setDate(due.getDate() + (dayOffset ?? 0));
  due.setHours(hour ?? defaultHour, minute);
  // A bare time already past today means tomorrow.
  if (dayOffset === null && due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
  return { dueAt: due.getTime(), rest: cleanup(cut(original, ranges)) };
}

interface Rule {
  re: RegExp;
  /** Index of the capture group holding the payload. */
  group: number;
}

const NOTE_RULES: Rule[] = [
  {
    re: /^(?:prends?|prenez)\s+(?:en\s+)?note\s*(?:que\s+|de\s+|d'|:)?\s*(.+)$/s,
    group: 1,
  },
  {
    re: /^(?:ajoute[rz]?|cree[rz]?|nouvelle|ecri[st]|enregistre[rz]?)\s*(?:une\s+|la\s+)?note\s*(?:que\s+|:)?\s*(.+)$/s,
    group: 1,
  },
  { re: /^note[rz]?\s*(?:que\s+|:)?\s*(.+)$/s, group: 1 },
  { re: /^(?:take\s+a\s+note|add\s+a\s+note|new\s+note)\s*(?:that\s+|:)?\s*(.+)$/s, group: 1 },
];

const TASK_RULES: Rule[] = [
  { re: /^(?:rappelle|rappelez)[- ]moi\s+(?:de\s+|d'|que\s+)?(.+)$/s, group: 1 },
  {
    re: /^(?:ajoute[rz]?|cree[rz]?|nouvelle|nouveau)?\s*(?:une\s+|un\s+|la\s+|le\s+)?(?:tache|rappel)\s*(?::|de\s+|d'|pour\s+)?\s*(.+)$/s,
    group: 1,
  },
  { re: /^remind\s+me\s+(?:to\s+)?(.+)$/s, group: 1 },
  { re: /^(?:add\s+)?(?:a\s+)?(?:new\s+)?task\s*:?\s*(.+)$/s, group: 1 },
];

const SEARCH_RULES: Rule[] = [
  {
    re: /^(?:cherche[rz]?|recherche[rz]?|trouve[rz]?|google|search(?:\s+for)?)\s+(?:sur\s+(?:le\s+web|internet|google)\s+)?(.+)$/s,
    group: 1,
  },
];

function payload(original: string, norm: string, rules: Rule[]): string | null {
  for (const rule of rules) {
    const m = rule.re.exec(norm);
    const captured = m?.[rule.group];
    if (m && captured) {
      const start = m.index + m[0].lastIndexOf(captured);
      return cleanup(original.slice(start, start + captured.length));
    }
  }
  return null;
}

export function interpret(input: string, now: Date = new Date()): Intent {
  const original = input.normalize("NFC").trim();
  const norm = normalize(original)
    .replace(/^(?:jarvis|dis jarvis|ok jarvis|hey jarvis)[\s,]+/, (m) => " ".repeat(m.length))
    .replace(/^(?:s'il te plait|stp|please)[\s,]+/, (m) => " ".repeat(m.length));
  const head = norm.trimStart();
  const offset = norm.length - head.length;
  const text = original.slice(offset);
  const n = head.replace(/[?!.\s]+$/, "");
  if (!n) return { kind: "unknown" };

  if (
    /^(?:quelles? sont |affiche[rz]? |montre[rz]?(?:[- ]moi)? |liste[rz]? |voir |show |list )?(?:mes |les |my )?(?:taches|rappels|tasks|reminders)(?: (?:du jour|en cours|a faire))?$/.test(
      n,
    ) ||
    /^(?:qu'est-ce que j'ai|qu'ai-je) a faire/.test(n)
  ) {
    return { kind: "listTasks" };
  }
  if (
    /^(?:quelles? sont |affiche[rz]? |montre[rz]?(?:[- ]moi)? |liste[rz]? |voir |show |list )?(?:mes |les |my )?notes$/.test(
      n,
    )
  ) {
    return { kind: "listNotes" };
  }

  const taskText = payload(text, n, TASK_RULES);
  if (taskText) {
    const { dueAt, rest } = parseDue(taskText, now);
    const title = capitalize(cleanup(rest.replace(/^(?:de |d'|to )/i, "")));
    if (title) return { kind: "task", title, dueAt };
  }

  const noteText = payload(text, n, NOTE_RULES);
  if (noteText) {
    const firstLine = noteText.split(/\n|(?<=[.!?])\s/)[0] ?? noteText;
    const title = capitalize(firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine);
    return { kind: "note", title, content: capitalize(noteText) };
  }

  const searchText = payload(text, n, SEARCH_RULES);
  if (searchText) {
    const query = cleanup(
      searchText.replace(/\s+(?:sur|on)\s+(?:le\s+web|internet|google|the\s+web)$/i, ""),
    );
    if (query) return { kind: "search", query };
  }

  if (/quelle heure|what time/.test(n)) return { kind: "time" };
  if (/quel jour|quelle date|what day|what's the date|date d'aujourd'hui/.test(n)) {
    return { kind: "date" };
  }
  if (/^(?:aide|help|commandes?|que (?:sais|peux)[- ]tu faire|qu'est-ce que tu (?:sais|peux) faire)/.test(n)) {
    return { kind: "help" };
  }
  if (/^(?:qui es[- ]tu|tu es qui|who are you|comment t'appelles[- ]tu)/.test(n)) {
    return { kind: "identity" };
  }
  if (/^(?:bonjour|salut|bonsoir|hello|hi|hey|coucou)\b/.test(n)) return { kind: "greeting" };
  return { kind: "unknown" };
}

export const HELP_TEXT = [
  "Voici ce que je sais faire sans connexion, directement sur cet appareil :",
  "• « Note : acheter du café » — enregistre une note",
  "• « Rappelle-moi d'appeler le garage demain à 9h » — crée une tâche datée",
  "• « Mes tâches » ou « Mes notes » — affiche ce qui est enregistré",
  "• « Cherche météo Lyon » — prépare une recherche web à ouvrir vous-même",
  "• « Quelle heure est-il ? » — heure et date de l'appareil",
].join("\n");