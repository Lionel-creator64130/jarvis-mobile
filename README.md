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

## Commandes iPhone via l'app Raccourcis

La page GitHub Pages ne peut pas piloter librement iOS. Le code `jarvis.html` peut demander à iOS d'exécuter un raccourci nommé, via le lien système `shortcuts://run-shortcut`. L'utilisateur doit créer et autoriser les raccourcis sur son iPhone : le dépôt ne peut pas les installer à distance.

Créer dans l'app **Raccourcis** les raccourcis ci-dessous, en respectant exactement les noms. Chaque raccourci doit utiliser la variable **Entrée du raccourci** lorsqu'une valeur est nécessaire.

| Nom exact du raccourci | Action à configurer |
|---|---|
| JARVIS - Ouvrir WhatsApp (et les autres applications listées ci-dessous) | Action « Ouvrir l’app » puis choisir l’application correspondante |
| JARVIS - Appeler | Action « Appeler » avec le numéro fourni en entrée ; conserver la confirmation si iOS la demande |
| JARVIS - Itineraire | Action « Afficher l’itinéraire » avec la destination fournie en entrée |
| JARVIS - SMS | Séparer l'entrée au niveau du séparateur ` | ` puis utiliser le numéro et le texte dans « Envoyer un message » ; laisser la confirmation d'envoi activée |
| JARVIS - Reglages | Ouvrir l’app Réglages |
| JARVIS - Camera | Ouvrir l’app Appareil photo |

Pour l'ouverture d'applications, créer un raccourci distinct pour chaque nom reconnu : WhatsApp, YouTube, Instagram, Facebook, TikTok, Telegram, Discord, Spotify, Gmail, Chrome, Safari, Photos, Camera, Plans, Messages, Mail, Calendrier, Horloge, Notes et Reglages. Par exemple, la commande « Ouvre WhatsApp » lance « JARVIS - Ouvrir WhatsApp ».

**Important :** cette intégration est un déclencheur de raccourcis, pas un accès système complet. iOS peut afficher une confirmation ou empêcher certaines actions selon les réglages, l'état verrouillé du téléphone et les autorisations. Une page web ne peut pas lire les notifications, activer librement Wi-Fi/Bluetooth, ni contrôler toutes les interfaces d'applications. Test requis sur iPhone/Safari ; les raccourcis doivent être créés une seule fois manuellement.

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
