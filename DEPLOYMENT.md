# Déploiement — tout sur Vercel

Frontend **et** backend sur un seul projet Vercel.

```
https://<projet>.vercel.app
  ├─ /                 → SPA React/Vite (build statique, dossier dist/)
  └─ /api/*            → fonction serverless  api/[[...path]].js  (app Express)
                            └─►  Supabase PostgreSQL
  cron quotidien 07:00 → /api/cron/relances   (relances factures J+7 / J+15)
```

- **`api/[[...path]].js`** — catch-all : réutilise l'app Express existante
  (`createApp()` de `server/src/app.js`) comme handler serverless.
- **`api/cron/relances.js`** — remplace le `setInterval` de `server/index.js`
  (impossible en serverless), déclenché par un **Vercel Cron** (`vercel.json`).
- Frontend et API sur la **même origine** → pas de CORS, cookie `SameSite=Strict`.
- **`server/index.js`** n'est plus utilisé (il reste pour un run local / une alternative
  Railway via `railway.json`).

Config : [`vercel.json`](vercel.json), [`.vercelignore`](.vercelignore),
variables → [`.env.production.example`](.env.production.example).

---

## Prérequis

- Compte **Vercel** connecté au GitHub `Abdeladem-makeone/DYNIC_ERP`.
- Chaînes Supabase (`DATABASE_URL` pooler + `DIRECT_URL`).
- Secrets générés :
  ```bash
  openssl rand -base64 48   # JWT_SECRET
  openssl rand -base64 48   # JWT_REFRESH_SECRET (différent)
  openssl rand -hex 32      # CRON_SECRET
  ```

---

## Étape 1 — Importer le projet

1. Vercel → **Add New → Project → Import Git Repository →** `Abdeladem-makeone/DYNIC_ERP`.
2. Branche de production : `restyle/gestion-commerciale` (branche par défaut du repo).
3. **Framework Preset : Vite** (auto-détecté). Root Directory : `./`.
   Build Command / Output : lus depuis `vercel.json` — ne rien changer.
4. **Ne pas déployer tout de suite** → d'abord les variables (étape 2).

---

## Étape 2 — Variables d'environnement

Vercel → Project → **Settings → Environment Variables** (scope **Production**) :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | chaîne **pooler** Supabase (`...pooler.supabase.com:5432/postgres?connection_limit=1`) |
| `DIRECT_URL` | chaîne **directe** Supabase |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `JWT_REFRESH_SECRET` | autre `openssl rand -base64 48` |
| `APP_URL` | `https://<projet>.vercel.app` (l'URL que Vercel vient d'attribuer) |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `ALLOWED_ORIGINS` | *(optionnel)* domaine perso si ajouté, sinon laisser vide |

`NODE_ENV` est mis à `production` par Vercel automatiquement — ne pas l'ajouter.

---

## Étape 3 — Déployer

**Deploy**. Le build fait : `npm install` (→ `postinstall` = `prisma generate` avec le
binaire `rhel-openssl-3.0.x`) puis `npm run build` (Vite → `dist/`). Les fichiers `api/`
deviennent des fonctions serverless.

Après le premier déploiement, créer l'admin sur la base de prod (si pas déjà fait) :

```bash
# en local, avec le DATABASE_URL de prod dans l'environnement
DATABASE_URL="<prod pooler url>" DIRECT_URL="<prod direct url>" npm run reset-admin
```

---

## Étape 4 — Vérification

- `curl https://<projet>.vercel.app/api/health` → `{"status":"ok",...}`
- Ouvrir `https://<projet>.vercel.app` → connexion `admin@dynic.ma` / `Admin@2026`.
- Créer un devis, exporter le PDF, se déconnecter / reconnecter (teste le cookie refresh).
- Vercel → Project → **Cron Jobs** : `/api/cron/relances` visible, planifié à 07:00.
- Vercel → Project → **Logs** (Functions) pour tout diagnostic.

---

## Limites & points d'attention (serverless)

| Sujet | Détail |
|---|---|
| **Corps de requête** | Vercel plafonne à ~**4,5 Mo**. L'import de sauvegarde d'une grosse base peut échouer — le faire en local contre la prod si besoin. |
| **Timeout fonction** | `maxDuration: 60` dans `vercel.json` (nécessite le plan **Pro** ; en Hobby : 10 s). Génération PDF / export lourd à surveiller. |
| **Cold start** | Chaque invocation à froid recrée la connexion Prisma → 1re requête plus lente. |
| **Connexions DB** | `connection_limit=1` + plusieurs lambdas concurrentes peut saturer le pooler Supabase. Monter la limite si charge. |
| **Cron Hobby** | 1 exécution/jour max (`0 7 * * *` OK). Sous-quotidien = plan Pro. |
| **Supabase free tier** | Se met en pause après quelques minutes → 503/lenteur au réveil. Passer en tier payant pour une vraie prod. |
| **Schéma DB** | Pas de `prisma db push` au build. Quand le schéma change : `npx prisma db push` en local contre la prod, puis redéployer. |
| **Logs fichier** | `logs/error.log` est ignoré en serverless (FS en lecture seule) — les logs partent sur stdout → visibles dans Vercel Logs. |

---

## Alternative : backend séparé sur Railway

`railway.json` est conservé si vous préférez un backend persistant (pas de cold start,
pas de limite de corps, cron natif). Dans ce cas : déployer `server/` sur Railway,
remettre dans `vercel.json` un rewrite `/api/* → https://<railway>/api/*`, et régler
`ALLOWED_ORIGINS` + `COOKIE_SAMESITE` selon que le proxy est utilisé ou non.
