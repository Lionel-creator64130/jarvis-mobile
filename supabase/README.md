# Backend cloud JARVIS

Projet Supabase dédié : `yrmekdwbukzfdqptzyuf` (région `eu-west-1`).
URL API : `https://yrmekdwbukzfdqptzyuf.supabase.co`.

## État
- Schéma initial appliqué et versionné dans `migrations/20261222190000_initial_schema.sql`.
- Types générés dans `src/jarvis/database.types.ts`.
- Tables : profiles, conversations, messages, memories, notes, tasks, devices, assistant_settings.
- RLS activée sur toutes les tables. Les politiques limitent les lignes à `auth.uid()`.
- Aucun secret serveur ni clé de fournisseur IA n'est stocké dans ce dépôt.

## Configuration cliente à venir
La configuration cliente devra utiliser uniquement :
- `VITE_SUPABASE_URL=https://yrmekdwbukzfdqptzyuf.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` : clé publishable du projet, disponible dans Supabase > Project Settings > API Keys.

Ne jamais placer une clé `sb_secret_*`, `service_role` ou un secret de fournisseur IA dans une variable `VITE_*` ou dans le navigateur.

## Authentification et synchronisation
La connexion utilisateur et la synchronisation des conversations, mémoires, notes et tâches restent à implémenter dans le client. Les données locales existantes ne sont pas automatiquement transférées vers le cloud. Prévoir un import contrôlé après connexion, sans écraser les données locales.

## IA
La base de données ne fournit pas à elle seule un modèle IA. Le mode IA local existant reste indépendant. Une IA cloud nécessitera un fournisseur et une clé côté serveur ; aucune dépense ni clé payante ne doit être activée sans accord explicite.
