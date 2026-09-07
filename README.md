# DYNIC ERP

ERP full-stack pour **DYNIC Sarl** (société marocaine — enseignes, signalétique, découpe).
Gestion commerciale, finance, stock, production, RH et services dans une seule application.

- **Frontend** : React 18 + Vite + TypeScript, Tailwind + shadcn/ui, TanStack Query, React Router v6
- **Backend** : Node.js + Express 5, Prisma ORM
- **Base de données** : PostgreSQL (Supabase)
- **Auth** : JWT (access 15 min + refresh 7 j en cookie httpOnly), rôles par module

---

## Sommaire

- [Aperçu fonctionnel](#aperçu-fonctionnel)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Base de données](#base-de-données)
- [Lancer l'application](#lancer-lapplication)
- [Scripts npm](#scripts-npm)
- [Tests](#tests)
- [Structure du projet](#structure-du-projet)
- [API](#api)
- [Comptes & mots de passe](#comptes--mots-de-passe)
- [Sauvegarde & restauration](#sauvegarde--restauration)
- [Sécurité](#sécurité)
- [Déploiement](#déploiement)

---

## Aperçu fonctionnel

| Module | Contenu |
|---|---|
| **Tableau de bord** | KPIs, CA vs dépenses (6 mois), documents récents, activité, alertes |
| **CRM & Ventes** | Clients, opportunités, rendez-vous, devis, commandes |
| **Documents commerciaux** | Devis / commande / facture / avoir / bon de commande — éditeur de lignes, remise, TVA multi-taux, aperçu A4 (montant en lettres, filigrane brouillon), multi-devise |
| **Finance** | Factures & paiements, avoirs, dépenses, trésorerie prévisionnelle, échéancier, comptabilité (CGNC), états réglementaires (journal des ventes, aging, CA, TVA) |
| **Achats & fournisseurs** | Bons de commande, factures fournisseurs, rapprochement 3-way, paiements, dettes fournisseurs, réapprovisionnement |
| **Stock** | Catalogue produits, niveaux de stock, mouvements, inventaires, matières premières & variantes |
| **Production** | Ordres de fabrication, nomenclatures, gammes, **machines & découpe** (composants, recettes de découpe, jobs, coût horaire / feuille / pièce) |
| **Projets** | Projets, tâches, suivi du temps |
| **Équipe / RH** | Employés, présences, contrats, congés & soldes, heures supplémentaires, ébauche de paie |
| **Services / SAV** | Interventions, tickets de support |
| **Envoi** | Documents par **email** (SMTP) et **WhatsApp** (Meta Cloud API), relances automatiques |
| **Paramètres** | Infos entreprise & légales, fiscalité (TVA, devises), gabarits de documents, intégrations SMTP/WhatsApp, utilisateurs & rôles, sauvegarde/restauration, réinitialisation |

---

## Architecture

```
Navigateur
  └─ Vite (dev :3001)  ──[proxy /api]──►  Express (:3000)  ──►  Prisma ORM  ──►  PostgreSQL (Supabase)
```

- **Chaîne de middlewares** : `contextMiddleware` (AsyncLocalStorage) → `verifyJWT` → `checkRole(module, niveau)` → contrôleur
- **Backend** : `server/src/{routes,controllers,services,middleware,utils,jobs}/`
- **Frontend** : appels API via `src/lib/api.ts` (`apiGet/apiPost/apiPut/apiDelete`, injection du Bearer, événements `dynic:session-expired` / `dynic:network-error`). Aucune donnée en dur — tout passe par `useQuery` + `/api`.
- **Audit** : extension Prisma `$allOperations` (fire-and-forget) → table `activity_logs` / `audit`
- **PDF** : aperçu HTML A4 partagé (`src/components/commercial/DocumentA4.tsx`) ; `pdfkit` (`server/src/utils/pdf.js`) uniquement pour les pièces jointes email/WhatsApp

---

## Prérequis

- **Node.js ≥ 20** (développé sous Node 22/25)
- **npm ≥ 10**
- Une base **PostgreSQL** (un projet **Supabase** gratuit suffit)
- Optionnel : compte SMTP (envoi d'emails), WhatsApp Business / Meta Cloud API (envoi WhatsApp)

---

## Installation

```bash
git clone git@github.com:Abdeladem-makeone/DYNIC_ERP.git
cd DYNIC_ERP
npm install
cp .env.example .env      # puis éditer .env (voir ci-dessous)
```

Générer le client Prisma et pousser le schéma :

```bash
npx prisma generate
npx prisma db push
```

Créer le compte administrateur :

```bash
npm run reset-admin      # crée / réinitialise admin@dynic.ma
```

---

## Variables d'environnement

Fichier `.env` à la racine (jamais commité — voir `.env.example`) :

| Variable | Obligatoire | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL via le **pooler** Supabase (transaction), `?connection_limit=1` |
| `DIRECT_URL` | ✅ | Connexion **directe** (migrations Prisma) |
| `JWT_SECRET` | ✅ | ≥ 32 caractères, unique. Le serveur refuse de démarrer sinon. `openssl rand -base64 48` |
| `JWT_REFRESH_SECRET` | ✅ | Différent de `JWT_SECRET`, ≥ 32 caractères |
| `PORT` | — | Port du backend (défaut `3000`) |
| `NODE_ENV` | — | `development` \| `production` \| `test` |
| `ALLOWED_ORIGINS` | — | Origines CORS autorisées (correspondance exacte, séparées par des virgules). En dev, le réseau local (`192.168.x.x`, etc.) est autorisé automatiquement. |
| `VITE_API_URL` | — | Vide en dev (proxy Vite) ; URL du backend en prod |
| `APP_URL` | — | Base des liens envoyés par email (ex. lien « mot de passe oublié ») |

> ⚠️ `NODE_ENV=test` : les rate-limiters sont désactivés et l'envoi email/WhatsApp est simulé (aucun appel réseau).

---

## Base de données

Schéma : `prisma/schema.prisma` — **66 modèles** (Auth, Company, CRM, Finance, Stock, Production, Machines, Projets, Équipe/RH, Services, Analytics).

```bash
npx prisma db push          # synchroniser le schéma (sans migration)
npx prisma migrate dev      # créer une migration
npx prisma studio           # explorateur de données
```

### Seeds

| Commande | Contenu |
|---|---|
| `npm run reset-admin` | Compte admin (`prisma/seed-admin.js`) — accepte `ADMIN_EMAIL` / `ADMIN_PASSWORD` en override |
| `npx prisma db seed` | Jeu de données de démonstration complet (`prisma/seed.js`) |
| `npm run seed:referentiel` | Référentiels métier (plan comptable, unités, taux…) |
| `npm run seed:metier` | Données métier (clients, produits, documents…) |

Points d'attention : `Employe.actif` (booléen, pas `statut`) ; `Stock` est un modèle séparé lié à `Produit` ; le pooler impose `connection_limit=1` → toutes les opérations DB sont sérialisées (ne jamais instancier un nouveau `prisma` dans un `$transaction`).

---

## Lancer l'application

```bash
npm run dev:full     # frontend (:3001) + backend (:3000) en parallèle
```

ou séparément :

```bash
npm run server       # backend seul  (Express, port 3000, --watch)
npm run dev          # frontend seul (Vite, port 3001)
```

Application : <http://localhost:3001>

Accès depuis un autre poste du réseau local : ouvrir `http://<ip-locale>:3001` — le CORS autorise automatiquement les IP privées en développement.

---

## Scripts npm

| Script | Rôle |
|---|---|
| `npm run dev` | Frontend Vite (port 3001) |
| `npm run server` | Backend Express (port 3000, rechargement `--watch`) |
| `npm run dev:full` | Frontend + backend en parallèle |
| `npm run build` | Build de production → `dist/` |
| `npm run preview` | Sert le build de production |
| `npm run lint` | ESLint |
| `npm test` | Vitest (tout) |
| `npm run test:api` | Tests API (serveur requis sur `:3000`) |
| `npm run test:e2e` | Parcours d'intégration bout-en-bout (`server/tests/e2e.mjs`) |
| `npm run test:ui` | Tests navigateur Playwright (frontend + backend requis) |
| `npm run reset-admin` | (Ré)initialise le compte administrateur |

---

## Tests

Les tests API supposent le serveur lancé en mode test :

```bash
# Terminal 1
NODE_ENV=test node server/index.js

# Terminal 2
npm run test:api      # 149 tests — sécurité, validation, robustesse, features
npm run test:e2e      # 36 assertions — client → devis → commande → facture → paiement
```

Tests navigateur (Playwright) :

```bash
npx playwright install chromium   # première fois
npm run dev:full                  # dans un autre terminal
npm run test:ui
```

Architecture des tests : `server/tests/helpers.mjs` (auth, fetch, cleanup), `security.test.mjs` (401/403), `negative.test.mjs` (validation), `robustness.test.mjs` (payloads malformés, concurrence), plus un fichier par phase / feature.

---

## Structure du projet

```
DYNIC_ERP/
├─ src/                        # Frontend React
│  ├─ pages/                   # Une page par module (vente/, finance/, production/, machines/, equipe/, services/, analyse/…)
│  ├─ components/
│  │  ├─ ui/                   # shadcn/ui
│  │  └─ commercial/           # DocumentA4, éditeur de lignes, panneau totaux…
│  ├─ contexts/                # AuthContext
│  ├─ lib/                     # api.ts, image.ts, utils
│  ├─ data/                    # calculs partagés (totaux, montant en lettres) — les fichiers statiques restants sont *legacy*
│  ├─ hooks/  i18n/
│  ├─ App.tsx  main.tsx  index.css
├─ server/
│  ├─ index.js                 # point d'entrée
│  └─ src/
│     ├─ app.js                # montage des routes + middlewares
│     ├─ routes/  controllers/  services/  middleware/  utils/  jobs/
│     ├─ db.js                 # client Prisma partagé
│     └─ schemas.js            # schémas Zod
│  └─ tests/                   # Vitest + e2e
├─ prisma/
│  ├─ schema.prisma            # 66 modèles
│  └─ seed*.js
├─ .claude/                    # skills & config Claude Code, .mcp.json (connecteur Supabase MCP)
├─ vite.config.ts  tailwind.config.ts  tsconfig.json
└─ .env.example
```

---

## API

Toutes les routes sont préfixées par `/api` et exigent un JWT (sauf `/api/auth/login`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/health`, `/api/setup`). L'autorisation fine se fait par module via `checkRole(module, 'read' | 'write' | 'full')`.

<details>
<summary>Liste des points d'entrée</summary>

`auth` · `dashboard` · `clients` · `opportunites` · `rendez-vous` · `devis` · `commandes` ·
`factures` · `avoirs` · `paiements` · `depenses` · `tresorerie` · `ecritures` · `plan-comptable` ·
`rapports` · `fournisseurs` · `achats` · `factures-fournisseurs` · `reappro` ·
`produits` · `stock` · `stock-config` · `matieres` · `fabrication` · `machines` · `decoupe` ·
`projets` · `taches` · `temps` · `employes` · `rh` · `interventions` ·
`preferences` · `company` · `users` · `roles` · `notifications` · `fichiers` · `audit` ·
`setup` · `backup` · `upload`

</details>

---

## Comptes & mots de passe

- Identifiants par défaut : **`admin@dynic.ma`** / **`Admin@2026`** (`npm run reset-admin`)
- Création de comptes personnel : **Paramètres → Utilisateurs**
- Réinitialisation d'un mot de passe utilisateur : icône 🔑 dans la liste des utilisateurs
- Mot de passe oublié (self-service) : lien « Mot de passe oublié ? » sur l'écran de connexion → lien envoyé par email (SMTP requis ; sinon le lien apparaît dans les logs serveur). Jeton valable 1 h, usage unique, sessions révoquées après changement.
- Admin bloqué (aucun autre compte admin) : `ADMIN_PASSWORD='NouveauMotDePasse2026' npm run reset-admin`
- Règle : ≥ 12 caractères, au moins une lettre et un chiffre.

---

## Sauvegarde & restauration

**Paramètres → Sauvegarde** :

- **Export** : fichier `backup-AAAA-MM-JJ-HHMM.json` — **données métier uniquement**. Les comptes, mots de passe et secrets d'intégration (SMTP / WhatsApp) ne sont **jamais** inclus.
- **Import** : restaure les données métier (les données actuelles sont écrasées). Les comptes utilisateurs **ne sont pas touchés** ; les clés étrangères vers les comptes sont recâblées sur les comptes existants.
- **Réinitialiser l'application** : efface tout (confirmation `RESET`) et relance l'assistant de configuration.

---

## Sécurité

- JWT access court (15 min, `sessionStorage`) + refresh long (7 j, cookie httpOnly, table `sessions`, rotation à chaque refresh)
- `helmet`, CORS à correspondance exacte (+ IP privées en dev)
- Rate-limiting : connexion (20/15 min par IP+email), « mot de passe oublié » (5/15 min)
- Mots de passe : `bcrypt` (12 tours). Emails normalisés en minuscules.
- Upload d'images : validation du type réel par *magic bytes*, SVG refusé (risque XSS), limite 1 Mo, redimensionnement côté client
- `.env` (secrets DB / JWT) est dans `.gitignore` — **jamais commité**

---

## Déploiement

1. `npm ci && npm run build` → sert `dist/` (Nginx, Caddy, Vercel static…)
2. Backend : `NODE_ENV=production node server/index.js` (ou PM2 / systemd) derrière un reverse-proxy
3. Renseigner `.env` de production : `DATABASE_URL`, `DIRECT_URL`, secrets JWT, `ALLOWED_ORIGINS` (domaine réel), `VITE_API_URL`, `APP_URL`
4. `npx prisma migrate deploy` (ou `db push`) sur la base de prod
5. `npm run reset-admin` pour le premier compte

---

## Connecteur MCP (Claude Code)

`.mcp.json` déclare le serveur **Supabase MCP** (`https://mcp.supabase.com/mcp`) utilisé pendant le développement avec Claude Code. L'authentification se fait par OAuth interactif (`/mcp` dans une session `claude` interactive) — aucun secret n'est stocké dans le dépôt.

---

*Projet privé — DYNIC Sarl.*
