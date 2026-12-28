# JARVIS Android (prototype natif)

Ce module Android Studio enveloppe la version web JARVIS existante dans une WebView et expose un pont natif limité : lancement d'applications connues, ouverture du composeur téléphonique, itinéraires Google Maps, réglages Android et dictée vocale Android.

## Ouvrir et compiler

1. Ouvrir le dossier `android/` dans Android Studio (JDK 17 requis).
2. Laisser Gradle synchroniser le projet avec Android Gradle Plugin 8.7.3.
3. Connecter un téléphone Android, accepter l'autorisation micro au premier usage et lancer l'application.
4. Générer l'APK via **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

L'application charge `https://lionel-creator64130.github.io/jarvis-mobile/jarvis.html`. Elle nécessite donc une connexion internet pour charger l'interface et l'IA Gemini. La clé Gemini reste saisie dans le stockage local du WebView ; ne la partage jamais.

## Commandes prises en charge

- « Ouvre WhatsApp / YouTube / Maps / Gmail / Chrome / Spotify / Instagram / Facebook / Photos »
- « Appelle [numéro] » : ouvre le composeur, sans lancer l'appel automatiquement.
- « Itinéraire vers [destination] » : ouvre Google Maps.
- « Ouvre les réglages » et « ouvre le Bluetooth » (ouvre les réglages Bluetooth, sans activer le service automatiquement).
- « Ouvre l'appareil photo », « ouvre mes contacts », « ouvre mon calendrier ».
- « Envoie un SMS à [numéro] [texte] » : ouvre le composeur SMS prérempli, l'envoi reste manuel.
- « Cherche sur Google [termes] » : ouvre une recherche web.

La liste des applications est volontairement limitée à une liste blanche. Les SMS, la lecture des notifications et le contrôle général de l'écran ne sont pas inclus : ils nécessitent des interfaces et autorisations Android distinctes, à ajouter et tester explicitement.

Ce dépôt contient le code source Android, pas un APK signé. La compilation et les essais sur un appareil Android réel restent indispensables avant publication.


## Compilation automatique sur GitHub

Le workflow `.github/workflows/android-apk.yml` compile l'APK debug à chaque push qui touche `android/**` ou manuellement depuis l'onglet Actions. L'APK est publié comme artefact téléchargeable pendant 14 jours. Il s'agit d'un APK debug non signé pour la distribution Play Store.


## Écoute « Hey JARVIS » (prototype expérimental)

La version Android inclut un service au premier plan de veille vocale. Au premier lancement, autorise le microphone et les notifications. Le service démarre lorsque l'application est ouverte et conserve une notification persistante ; il peut continuer après avoir quitté l'écran de JARVIS (si Android ou le fabricant ne l'arrête pas).

- Dire « Hey JARVIS, ouvre Spotify », « Hey JARVIS, ouvre WhatsApp » ou « Hey JARVIS, itinéraire vers Pau » déclenche les actions locales prises en charge.
- Pour une demande générale à l'IA, la notification permet de revenir dans JARVIS ; l'IA Gemini nécessite toujours une connexion et la clé configurée dans l'application.
- Le bouton « Veille ON/OFF » permet d'activer ou d'arrêter le service.
- La reconnaissance utilise le service vocal configuré sur Android. La préférence de reconnaissance hors ligne n'est pas une garantie : selon le moteur installé, la reconnaissance peut utiliser le réseau. Le microphone reste actif tant que la veille est activée.
- Pour désactiver complètement l'écoute, utiliser « Veille OFF » dans JARVIS ou arrêter le service depuis Android.
- Un arrêt forcé depuis les paramètres Android, un redémarrage du téléphone ou certaines optimisations agressives de batterie interrompent la veille. Relancer JARVIS après un redémarrage.
- L'écoute permanente augmente la consommation de batterie. Ce prototype doit être testé sur le modèle Android réel ; la stabilité de la reconnaissance continue dépend du moteur vocal et du constructeur.
