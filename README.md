# JARVIS MOBILE

Assistant personnel mobile-first pour iPhone et Android, avec priorité au fonctionnement local et à la confidentialité.

## État du projet

Le code initial a été généré dans Lovable. Le dépôt GitHub a été créé séparément et reçoit maintenant cette base. La synchronisation automatique Lovable ↔ GitHub n'est pas encore configurée.

## Fonctions présentes dans le code source Lovable

- Interface mobile futuriste avec réacteur central et états idle / listening / thinking / speaking.
- Conversation et historique.
- Notes, tâches et rappels.
- Stockage local IndexedDB et export/import JSON.
- Adaptateur de modèle local WebLLM optionnel (WebGPU), dont le téléchargement est déclenché explicitement par l'utilisateur.
- Voix via les API vocales du navigateur, selon compatibilité.
- Recherche web déclenchée explicitement.
- Structure PWA et support hors ligne.

## Limites à vérifier

- La compatibilité des API vocales varie selon iOS, Android et le navigateur. Pas de mot de réveil permanent garanti.
- L'inférence locale dépend de WebGPU, de la mémoire et des capacités du téléphone.
- L'installation comme PWA n'est pas équivalente à une application native App Store / Play Store.
- Le build, les tests et l'installation sur appareils doivent encore être vérifiés.

## Source de développement

Projet Lovable : https://lovable.dev/projects/9519f7b6-dcb0-45c7-8ff2-8f455d9516dc

Preview : https://id-preview--9519f7b6-dcb0-45c7-8ff2-8f455d9516dc.lovable.app
