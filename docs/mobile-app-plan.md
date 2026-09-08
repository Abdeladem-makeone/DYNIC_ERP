# DYNIC ERP — Application mobile (APK) — Plan projet

> Projet **annexe** à DYNIC ERP. Application Android légère qui reprend les gestes
> quotidiens de l'ERP (saisie devis/factures, clients, export PDF, envoi) et se
> connecte au backend **principal** via une **clé API**. Aucune base de données
> propre côté serveur : la mobile est un client de plus de l'API existante.

---

## 1. Objectif & périmètre

**But** : permettre à un commercial / gérant de créer et suivre les documents
commerciaux depuis un téléphone, en déplacement, y compris hors connexion.

**Accès demandés** : création, modification, consultation, export PDF, envoi
(email / WhatsApp) — pour clients, devis, commandes, factures, paiements, et
consultation du tableau de bord / stock / catalogue.

**Hors périmètre (v1)** : comptabilité, paie, configuration de l'entreprise,
gestion des utilisateurs, administration — ça reste sur le web.

---

## 2. Principe de connexion : clé API

L'app ne fait pas de login e-mail/mot de passe classique. Elle est appairée à
l'ERP par une **clé API** générée depuis le web.

### 2.1 Modèle serveur (nouveau)

```prisma
model ApiKey {
  id         String    @id @default(cuid())
  label      String                  // "iPhone Karim", "Tablette atelier"
  prefix     String                  // 8 premiers car. affichés dans l'UI ("dynic_l_")
  keyHash    String    @unique       // sha256 de la clé complète (jamais stockée en clair)
  userId     String                  // la clé agit AU NOM de cet utilisateur (audit + rôle)
  scopes     Json      @default("[]")// [] = hérite du rôle ; sinon restriction ("devis:write"…)
  lastUsedAt DateTime?
  lastIp     String?
  expiresAt  DateTime?
  revokedAt  DateTime?
  createdById String
  createdAt  DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("api_keys")
}
```

Format de clé : `dynic_live_<40 car. base62>` (ou `dynic_test_…`). Affichée **une
seule fois** à la création.

### 2.2 Middleware serveur (nouveau)

`verifyApiKey` :

1. Lit `Authorization: Bearer dynic_live_…` (ou header `X-API-Key`).
2. `sha256(clé)` → recherche `ApiKey` par `keyHash`.
3. Rejette si absente, `revokedAt` non nul, ou `expiresAt` dépassé → `401`.
4. Charge l'utilisateur lié ; rejette si `!isActive` → `401`.
5. **Injecte `req.user = { id, email, roleId }`** — exactement la même forme que
   `verifyJWT` → **`checkRole(module, niveau)` fonctionne sans modification**.
6. Applique les `scopes` s'ils sont définis (sur-restriction au-dessus du rôle).
7. `lastUsedAt` / `lastIp` mis à jour en fire-and-forget.

Auth combinée : `verifyAuth = (req,res,next) => header commence par "dynic_" ?
verifyApiKey : verifyJWT`. On monte `verifyAuth` à la place de `verifyJWT` sur les
routes ouvertes à la mobile (toutes celles du périmètre).

### 2.3 Gestion des clés (web)

Nouvel onglet **Paramètres → API & Mobile** (admin, `parametres` = full) :

- Liste : label, préfixe, utilisateur lié, `lastUsedAt`, statut.
- Créer une clé : label + utilisateur + scopes → affiche la clé + **un QR code**
  (`dynic://pair?key=…&api=https://erp.dynic.ma`).
- Révoquer (kill switch immédiat).
- `POST/GET/DELETE /api/api-keys`.

### 2.4 Sécurité

| Risque | Mesure |
|---|---|
| Clé volée | Stockage **`expo-secure-store`** (Android Keystore) ; jamais dans AsyncStorage/logs |
| Téléphone perdu | Révocation serveur → prochain appel `401` → l'app efface le cache local |
| Accès non autorisé à l'app | Verrou **PIN / biométrie** (`expo-local-authentication`) à l'ouverture |
| Rejeu / abus | Rate-limit **par clé** ; TLS obligatoire ; `expiresAt` conseillé (90 j) + rotation |
| Traçabilité | Chaque requête clé → `activity_logs` avec label de clé + utilisateur |
| Moindre privilège | Par défaut = rôle de l'utilisateur ; `scopes` permet de restreindre (ex. lecture seule) |

---

## 3. Choix techniques

| Sujet | Choix | Raison |
|---|---|---|
| Framework | **Expo (React Native) + TypeScript** | Réutilisation des compétences React de l'équipe, EAS Build → APK/AAB, écosystème mature (camera, secure-store, print, updates) |
| Navigation | `expo-router` (file-based) | Cohérent avec le web (React Router) |
| État serveur | **TanStack Query** (déjà utilisé côté web) | Cache, retry, invalidation identiques |
| Stockage local | `expo-sqlite` + **Drizzle ORM** | Mode hors-ligne, requêtes typées |
| Secrets | `expo-secure-store` | Clé API + PIN |
| PDF | Serveur (`GET /api/*/:id/pdf`) en priorité ; repli local `expo-print` sur le HTML `DocumentA4` | Rendu identique au web ; fonctionne hors-ligne en secours |
| Envoi email/WhatsApp | Appel des routes existantes `/api/*/envoyer`, `/api/*/whatsapp` | Zéro logique dupliquée |
| Build / OTA | **EAS Build** (`.apk` interne, `.aab` Store) + `expo-updates` (patchs JS) | Distribution simple |
| Push | `expo-notifications` + Expo Push (v1.5) | Relances, paiement reçu |

**Alternatives écartées** : Flutter (nouveau langage, aucune réutilisation) ;
PWA + TWA/Bubblewrap (le web actuel n'est pas optimisé mobile, pas d'offline
sérieux).

---

## 4. Organisation du code

### 4.1 Court terme — dépôt séparé

Nouveau dépôt privé **`DYNIC_ERP_mobile`**. On recopie 3 utilitaires purs depuis
le web (`calcDoc`, `montantEnLettres`, construction HTML de `DocumentA4`) dans
`src/shared/`. Démarrage rapide, risque de dérive accepté au début.

### 4.2 Cible — monorepo

Quand la duplication devient gênante, convertir le dépôt principal en workspaces :

```
DYNIC_ERP/
├─ apps/
│  ├─ web/         (frontend actuel)
│  ├─ server/      (backend actuel)
│  └─ mobile/      (Expo)
└─ packages/
   └─ shared/      calc totaux · montant en lettres · schémas Zod · types · builder HTML DocumentA4
```

`packages/shared` devient la **source unique** des calculs et de la validation,
consommée par le web, le serveur et la mobile.

---

## 5. API : réutilisation + ajouts

### 5.1 Réutilisées telles quelles

`clients`, `produits`, `stock` (lecture), `devis`, `commandes`, `factures`,
`paiements`, `company`, `devis/:id/pdf`, `factures/:id/pdf`,
`devis|factures/:id/envoyer`, `devis|factures/:id/whatsapp`, `dashboard`,
`upload/image`, `fichiers`.

### 5.2 Nouvelles (préfixe `/api/mobile`)

| Route | Rôle |
|---|---|
| `GET /api/mobile/bootstrap` | 1er appel : company, utilisateur, permissions, référentiels (taux TVA, unités, gabarit modalités), snapshot catalogue + `syncCursor` |
| `GET /api/mobile/sync?since=<cursor>` | Delta : clients / produits / devis / factures modifiés depuis le curseur (pour l'offline) |
| `GET /api/mobile/min-version` | Version minimale d'app acceptée → écran de mise à jour forcée |

En-tête client obligatoire : `X-Client: dynic-mobile/<version>`.

### 5.3 Règle importante — numérotation

Le `numero` final d'un document est **toujours** attribué par le serveur
(`nextNumero`, `INSERT … ON CONFLICT` atomique). Un document créé hors-ligne
porte une référence temporaire `LOCAL-xxxx` jusqu'à sa synchronisation.

---

## 6. Mode hors-ligne (Phase 4)

- **Lecture** : miroir SQLite alimenté par `bootstrap` puis `sync` incrémental.
- **Écriture** : file de mutations locale (`create/update` devis, facture,
  client, paiement) + UI optimiste. Rejeu à la reconnexion.
- **Conflits** : comparaison `updatedAt` local vs serveur → *last-write-wins* par
  défaut, écran de résolution si divergence sur un document déjà converti/envoyé.
- **PDF hors-ligne** : rendu local via `expo-print` sur le HTML `DocumentA4`.
- **Garde-fous** : pas de conversion devis→commande hors-ligne ; pas
  d'encaissement d'une facture non synchronisée.

---

## 7. Écrans (v1)

Onglets bas : **Accueil · Clients · Documents · + Nouveau · Plus**

- **Accueil** — KPIs (CA du mois, impayés, devis en attente), documents récents, alertes.
- **Clients** — recherche, fiche, création/édition rapide, historique documents.
- **Documents** — filtres par type/statut ; détail avec aperçu A4 + actions
  (PDF, email, WhatsApp, marquer accepté/payé, convertir).
- **+ Nouveau** — assistant : choisir client → ajouter lignes (catalogue +
  ligne libre) → remise / TVA / modalités → aperçu → enregistrer / envoyer.
- **Plus** — état de synchro, changer de PIN, à propos, dissocier l'appareil.

Extras : scan **code-barres/QR** produit, **photo** (appareil → `upload/image` →
pièce jointe), capture de **signature** « bon pour accord » (v2).

---

## 8. Modifications backend — checklist

- [ ] Modèle `ApiKey` + `prisma db push`
- [ ] Middleware `verifyApiKey` + `verifyAuth` (JWT **ou** clé)
- [ ] Basculer les routes du périmètre sur `verifyAuth`
- [ ] `GET/POST/DELETE /api/api-keys` (admin) + onglet **Paramètres → API & Mobile** (clé + QR)
- [ ] `GET /api/mobile/bootstrap`, `GET /api/mobile/sync`, `GET /api/mobile/min-version`
- [ ] Rate-limit par clé ; `lastUsedAt` / `lastIp`
- [ ] Audit : requêtes clé taguées (label + utilisateur) dans `activity_logs`
- [ ] `updatedAt` exposé partout où le sync en a besoin (déjà présent sur la plupart des modèles)
- [ ] (Prod) sortir Supabase du *free tier* : le *pause* automatique casserait les appels mobile ; revoir `connection_limit`

Toutes additives — **aucune rupture** pour le web.

---

## 9. Découpage en phases

| Phase | Contenu | Estimation (1 dev) | Livrable |
|---|---|---|---|
| **P0 — Socle serveur** | `ApiKey`, `verifyApiKey`, gestion des clés + QR, `bootstrap` | ~1 sem | Clé générable, testée via curl |
| **P1 — Squelette app** | Expo + router, appairage par QR/clé, secure-store, verrou PIN, navigation, thème (teal `#18a78a`) | ~1 sem | APK interne qui s'appaire et affiche l'accueil |
| **P2 — Clients + Devis** | Liste/recherche/fiche client, création client, création/édition devis, aperçu A4, PDF, envoi email/WhatsApp, conversion | ~2 sem | Un devis complet réalisable depuis le tel |
| **P3 — Factures + Paiements + KPIs** | Factures (création, statuts), saisie paiement, tableau de bord | ~1,5 sem | **MVP utilisable en production** |
| **P4 — Hors-ligne** | Miroir SQLite, `sync` delta, file de mutations, résolution de conflits, PDF local | ~2 sem | Saisie terrain sans réseau |
| **P5 — Terrain +** | Photo pièce jointe, scan code-barres, notifications push (relances, paiement) | ~1,5 sem | Confort d'usage |
| **P6 — Durcissement & diffusion** | Certificate pinning (option), tests appareils, Detox/Maestro, EAS Build `.aab`, doc utilisateur, canal de test Play Store / APK signé | ~1 sem | App diffusable |

**Total ≈ 10 semaines** ; MVP dès la fin de P3 (~5,5 semaines).

---

## 10. Tests & CI

- **`packages/shared`** : Vitest (calculs, montant en lettres, schémas) — commun web/serveur/mobile.
- **App** : tests de composants (`@testing-library/react-native`), e2e **Maestro**
  (flux appairage → devis → PDF).
- **Serveur** : ajouter `server/tests/api-key.test.mjs` (clé valide / révoquée /
  expirée / scope insuffisant ; `checkRole` toujours appliqué).
- **CI** : sur tag `mobile-v*` → `eas build --platform android --profile production`.

---

## 11. Distribution

1. **Interne** : `.apk` signé, lien de téléchargement privé ou MDM.
2. **Play Store** : piste de test interne (pas de revue publique), puis production
   si besoin.
3. **Mises à jour** : `expo-updates` (OTA) pour le JS ; nouveau build seulement si
   modules natifs modifiés. `min-version` force la MAJ quand l'API casse la compat.

---

## 12. Risques & points d'attention

| Risque | Mitigation |
|---|---|
| Supabase *free tier* se met en pause → 503 côté mobile | Passer en tier payant pour la prod ; écran « service indisponible » clair |
| `connection_limit=1` : contention web + mobile | Pooler dédié / augmenter la limite avant mise en charge |
| Cohérence PDF (déjà un sujet côté web) | Réutiliser le PDF serveur ; repli local sur le **même** HTML `DocumentA4` |
| Conflits offline sur documents partagés | Verrouillage optimiste par `updatedAt` + écran de résolution ; interdits sur documents convertis/envoyés |
| Clé API = accès large | `scopes`, `expiresAt`, révocation immédiate, audit, verrou PIN |
| Dérive de code (dépôt séparé) | Migrer vers le monorepo + `packages/shared` dès que ça coince |

---

## 13. Prochaine étape concrète

Valider ce plan, puis démarrer **P0** dans le dépôt principal (branche
`feat/api-key-auth`) : modèle `ApiKey`, middleware, endpoint `bootstrap`, onglet
de gestion des clés. C'est la seule partie qui touche l'ERP existant ; le reste
vit dans le dépôt/app mobile.
