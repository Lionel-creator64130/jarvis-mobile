# JARVIS MOBILE

Assistant personnel mobile-first pour iPhone et Android. Le projet est désormais développé et versionné directement dans ce dépôt GitHub.

## Objectifs

- Priorité au fonctionnement local et gratuit.
- Données personnelles conservées sur l'appareil.
- Interface futuriste inspirée d'un assistant holographique.
- Fonctionnement sur iPhone et Android via une application web installable (PWA) dans un premier temps.

## Fonctions présentes dans le code

- Interface avec réacteur central et états idle / listening / thinking / speaking.
- Conversation et historique.
- Notes, tâches et rappels.
- Stockage local IndexedDB et export/import JSON.
- Adaptateur IA local WebLLM optionnel (WebGPU), téléchargé uniquement à la demande.
- Voix via les API vocales du navigateur, selon compatibilité.
- Recherche web déclenchée explicitement.
- Structure PWA et support hors ligne.

## Développement local

Prérequis : Node.js 22+ et npm.

```bash
git clone https://github.com/Lionel-creator64130/jarvis-mobile.git
cd jarvis-mobile
npm install
npm run dev
```

Commandes utiles :

```bash
npm run build
npm test
npm run lint
```

## Limites à vérifier

- La compatibilité des API vocales varie selon iOS, Android et le navigateur. Aucun mot de réveil permanent n'est garanti.
- L'inférence locale dépend de WebGPU, de la mémoire et des capacités du téléphone.
- Une PWA installable n'est pas encore une application native publiée sur l'App Store ou le Play Store.
- Les tests sur appareils réels restent nécessaires.

## Application Android native

Un premier module Android natif est disponible dans `android/`. Il ajoute un pont limité pour ouvrir certaines applications, lancer la dictée Android, ouvrir le composeur téléphonique, les réglages et Google Maps. Voir `android/README.md` pour la compilation dans Android Studio. Aucun APK signé n'est fourni et des essais sur téléphone réel restent nécessaires. Les SMS, notifications et le contrôle général du téléphone ne sont pas encore implémentés.

## Application Windows

Une version de bureau Windows est construite avec Electron à partir de la même interface React.

- Développement : `npm install`, puis `npm run build:preview`.
- Création locale de l'installateur Windows x64 : `npm run desktop:build`.
- Le programme utilise un stockage local propre au profil Windows ; les données du navigateur mobile ne sont pas automatiquement transférées.
- L'installateur est généré par le workflow GitHub Actions **JARVIS Windows installer** et publié comme artefact de build (conservation 30 jours).

La version Windows doit encore être validée sur un vrai PC Windows, notamment le micro, la lecture vocale, les routes et la persistance des données.

## État

Le code source de l'application et ses composants sont transférés dans ce dépôt. La compilation automatique GitHub Actions est en cours de validation.
