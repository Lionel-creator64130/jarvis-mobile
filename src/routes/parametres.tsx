import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Page, PageHeader } from "@/components/jarvis/AppShell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { providerStatuses } from "@/jarvis/ai";
import { getWebLLMState } from "@/jarvis/ai/webllm";
import { useAssistant } from "@/jarvis/assistant";
import { buildBackup, parseBackup } from "@/jarvis/backup";
import { clearAllData, readSnapshot, writeSnapshot } from "@/jarvis/db";
import { watchVoices } from "@/jarvis/voice";
import { CloudAccountPanel } from "@/components/jarvis/CloudAccountPanel";

export const Route = createFileRoute("/parametres")({
  head: () => ({
    meta: [
      { title: "Paramètres — JARVIS MOBILE" },
      { name: "description", content: "Voix, intelligence, sauvegarde et confidentialité de JARVIS MOBILE." },
      { property: "og:title", content: "Paramètres — JARVIS MOBILE" },
      { property: "og:description", content: "Voix, intelligence, sauvegarde et confidentialité de JARVIS MOBILE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Parametres,
});

const STATE_LABEL = {
  ready: "Disponible",
  "not-configured": "Non configuré",
  unsupported: "Non pris en charge",
  loading: "Chargement",
  error: "Erreur",
} as const;

function Parametres() {
  const { settings, updateSettings, speakSupported, listenSupported, speakText, reload } = useAssistant();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => watchVoices(setVoices), []);
  const statuses = providerStatuses(settings, getWebLLMState(), "https:");

  const exportData = async () => {
    try {
      const blob = new Blob([buildBackup(await readSnapshot())], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `jarvis-mobile-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("L'export a échoué.");
    }
  };

  const importData = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    await writeSnapshot(parsed.snapshot, "merge");
    await reload();
    toast.success("Sauvegarde importée et fusionnée avec vos données.");
  };

  return (
    <Page>
      <PageHeader title="Paramètres" subtitle="Tout est enregistré sur cet appareil." />
      <div className="space-y-4">\n        <CloudAccountPanel />
        <section className="glass space-y-4 rounded-2xl p-4" aria-labelledby="titre-voix">
          <h2 id="titre-voix" className="text-lg font-semibold">Voix</h2>
          <p className="text-sm text-muted-foreground">
            {speakSupported
              ? "Les voix proposées sont celles installées sur cet appareil. Aucune voix d'acteur n'est incluse."
              : "Ce navigateur ne propose pas la lecture à voix haute."}{" "}
            {listenSupported
              ? "La dictée utilise le service vocal du navigateur, qui peut envoyer l'audio à son éditeur."
              : "La dictée n'est pas disponible ici (cas fréquent sur iPhone une fois l'application installée) : utilisez le clavier."}
          </p>
          {speakSupported ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="voix">Voix de l'appareil</Label>
                <Select
                  value={settings.voice.voiceURI || "defaut"}
                  onValueChange={(value) =>
                    updateSettings((s) => ({
                      ...s,
                      voice: { ...s.voice, voiceURI: value === "defaut" ? "" : value },
                    }))
                  }
                >
                  <SelectTrigger id="voix" className="h-12 rounded-xl bg-surface text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="defaut">Voix par défaut</SelectItem>
                    {voices.map((voice) => (
                      <SelectItem key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {voices.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucune voix détectée pour l'instant.</p>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="lecture-auto">Lire les réponses à voix haute</Label>
                <Switch
                  id="lecture-auto"
                  checked={settings.voice.autoSpeak}
                  onCheckedChange={(checked) =>
                    updateSettings((s) => ({ ...s, voice: { ...s.voice, autoSpeak: checked } }))
                  }
                />
              </div>
              <Button variant="glass" size="touch" onClick={() => speakText("Bonjour. Tous les systèmes sont opérationnels.")}>
                Tester la voix
              </Button>
            </>
          ) : null}
        </section>

        <section className="glass space-y-3 rounded-2xl p-4" aria-labelledby="titre-ia">
          <h2 id="titre-ia" className="text-lg font-semibold">Intelligence</h2>
          <p className="text-sm text-muted-foreground">
            Par défaut, JARVIS comprend des commandes précises sans IA générative et sans connexion.
            Aucun service payant ni distant n'est utilisé.
          </p>
          <ul className="space-y-2">
            {statuses.map((status) => (
              <li key={status.id} className="glass-soft rounded-xl p-3">
                <p className="flex items-center justify-between gap-3 text-sm font-semibold">
                  <span className="min-w-0 truncate">{status.label}</span>
                  <span className={status.state === "ready" ? "shrink-0 text-success" : "shrink-0 text-warning"}>
                    {STATE_LABEL[status.state]}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{status.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass space-y-3 rounded-2xl p-4" aria-labelledby="titre-donnees">
          <h2 id="titre-donnees" className="text-lg font-semibold">Données</h2>
          <p className="text-sm text-muted-foreground">
            Conversations, notes, tâches et réglages restent sur cet appareil. Aucun compte, aucun envoi.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="glass" size="touch" onClick={() => void exportData()}>
              Exporter en JSON
            </Button>
            <Button asChild variant="glass" size="touch">
              <label>
                Importer un JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => {
                    void importData(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
            </Button>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="touch" className="w-full">
                Effacer toutes les données
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Tout effacer ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Conversations, notes, tâches et réglages seront supprimés de cet appareil. Cette
                  action est définitive.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    void clearAllData()
                      .then(reload)
                      .then(() => toast.success("Toutes les données ont été effacées."));
                  }}
                >
                  Tout effacer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      </div>
    </Page>
  );
}