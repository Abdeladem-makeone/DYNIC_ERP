# Déploiement — Vercel (frontend) + Railway (backend)

```
Navigateur
  └─ https://<projet>.vercel.app        Frontend (build Vite statique)
       └─ /api/*  ──[proxy vercel.json]──►  https://<service>.up.railway.app   Backend Express
                                                 └─►  Supabase PostgreSQL
```

- **Frontend** : SPA React/Vite → **Vercel**. `vercel.json` proxifie `/api/*` vers Railway
  (tout reste *same-origin* : pas de CORS, cookies `SameSite=Strict` OK).
- **Backend** : Express + Prisma (process persistant) → **Railway** (`railway.json`).
- **Base** : Supabase PostgreSQL (inchangée).

Fichiers de config déjà dans le repo : [`vercel.json`](vercel.json), [`railway.json`](railway.json),
[`.env.production.example`](.env.production.example).

---

## Prérequis

- Compte **Railway** et compte **Vercel**, connectés à GitHub (`Abdeladem-makeone/DYNIC_ERP`).
- Les chaînes de connexion Supabase (`DATABASE_URL` pooler + `DIRECT_URL` directe).
- Deux secrets JWT forts :
  ```bash
  openssl rand -base64 48   # JWT_SECRET
  openssl rand -base64 48   # JWT_REFRESH_SECRET (différent)
  ```

---

## Étape 1 — Backend sur Railway

1. **New Project → Deploy from GitHub repo →** `Abdeladem-makeone/DYNIC_ERP`.
2. Branche : `restyle/gestion-commerciale` (branche par défaut du repo).
   Railway détecte automatiquement `railway.json` (build Nixpacks + `prisma generate` +
   `prisma db push`, start `node server/index.js`, healthcheck `/api/health`).
3. Onglet **Variables** — coller (voir `.env.production.example` pour le détail) :

   | Variable | Valeur |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | chaîne **pooler** Supabase (`...pooler.supabase.com:5432/postgres?connection_limit=1`) |
   | `DIRECT_URL` | chaîne **directe** Supabase |
   | `JWT_SECRET` | `openssl rand -base64 48` |
   | `JWT_REFRESH_SECRET` | autre `openssl rand -base64 48` |
   | `ALLOWED_ORIGINS` | `https://<projet>.vercel.app` *(à compléter après l'étape 2)* |
   | `APP_URL` | `https://<projet>.vercel.app` *(idem)* |

   ⚠️ Ne **pas** définir `PORT` : Railway l'injecte, le serveur lit `process.env.PORT`.

4. **Settings → Networking → Generate Domain**. Copier l'URL, ex.
   `https://dynic-erp-production.up.railway.app`.
5. Vérifier : `curl https://<railway-url>/api/health` → `{"status":"ok",...}`.

---

## Étape 2 — Frontend sur Vercel

1. **Add New → Project → Import Git Repository →** `Abdeladem-makeone/DYNIC_ERP`.
2. Framework **Vite** (auto-détecté). Root Directory : `./`. Build / Output : lus depuis
   `vercel.json` (`npm run build` → `dist`).
3. Aucune variable d'environnement nécessaire (le proxy `/api` gère tout).
   *(Alternative sans proxy : définir `VITE_API_URL=https://<railway-url>` et mettre
   `COOKIE_SAMESITE=none` sur Railway — non recommandé, cross-site.)*
4. **Deploy**. Copier l'URL de production, ex. `https://dynic-erp.vercel.app`.

---

## Étape 3 — Câblage des URLs

1. **`vercel.json`** — remplacer le placeholder par l'URL Railway :
   ```json
   { "source": "/api/:path*", "destination": "https://<railway-url>/api/:path*" }
   ```
   Committer + pousser → Vercel redéploie automatiquement.
2. **Railway → Variables** — mettre `ALLOWED_ORIGINS` et `APP_URL` à l'URL Vercel exacte,
   puis **Redeploy**.

---

## Étape 4 — Vérification

- Ouvrir `https://<projet>.vercel.app` → écran de connexion.
- Se connecter avec `admin@dynic.ma` / `Admin@2026` (créé par `npm run reset-admin`).
  Si le compte n'existe pas encore sur la base de prod :
  Railway → service → **⋮ → Run command** → `npm run reset-admin`.
- `curl https://<projet>.vercel.app/api/health` → `200`.
- Créer un devis, exporter le PDF, se déconnecter / reconnecter (teste le refresh cookie).

---

## Points d'attention

- **Supabase free tier** se met en pause après quelques minutes d'inactivité → premières
  requêtes en erreur/lenteur. Pour une vraie prod : passer la base en tier payant, ou
  garder un ping régulier sur `/api/health`.
- **`prisma db push` à chaque build Railway** : synchronise le schéma sans migration.
  Si un jour vous introduisez des migrations (`prisma/migrations/`), remplacer par
  `npx prisma migrate deploy` dans `railway.json`.
- **`connection_limit=1`** (pooler) : toutes les requêtes DB se sérialisent. Sous charge,
  augmenter la limite / utiliser un pooler dédié.
- **Secrets** : ne jamais committer `.env`. Rotation des secrets JWT = déconnexion de
  toutes les sessions (attendu).
- **Domaine perso** : l'ajouter côté Vercel, puis l'ajouter à `ALLOWED_ORIGINS` (Railway)
  et `APP_URL`.
- **Previews Vercel** : les URLs de preview (aléatoires) ne sont pas dans `ALLOWED_ORIGINS`
  et ne pourront pas s'authentifier contre le backend de prod — comportement voulu.
