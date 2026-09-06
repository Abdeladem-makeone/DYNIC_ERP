# Plan de remédiation — DYNIC ERP

Couvre **toutes** les failles de l'audit (`audit-dynic-erp.html`) : sécurité `SEC-*`,
incohérences logiques `LOG-*`, capacités ERP manquantes `M*`, UX `UX-*`.

Organisé en **phases exécutables l'une après l'autre**. Chaque phase est autonome :
objectif, tâches (référencées à l'audit), fichiers, migration éventuelle, vérification.
On avance **phase par phase** — chacune se termine par un commit dédié et une suite de
tests verte.

> Déjà livré (session de refonte) : `SEC-1..5`, `LOG-1`. Non repris ici.

Légende effort : ▪ faible · ▪▪ moyen · ▪▪▪ élevé — Impact : ● élevé · ◐ moyen · ○ faible

---

## Phase 0 — Filet de sécurité (tests) ▪▪ ●

**Pré-requis à toute modification de logique métier.** On ne refactore pas le lien
stock ⇄ facturation sans garde-fou.

- Faire tourner `npm run test:api` (suite `server/tests/`) et `npm run test:e2e` ;
  réparer ce qui est cassé (schéma décalé, helpers).
- Ajouter des tests de bout en bout sur les parcours qui vont bouger :
  - devis → conversion commande → conversion facture → paiement → statut dérivé
  - facture directe confirmée → décrément stock → mouvement `SORTIE`
  - annulation facture → mouvement inverse (rouge aujourd'hui, servira de cible)
- Documenter la commande unique de vérification : `npm run test:all`.

**Fichiers** : `server/tests/*.mjs`, `package.json` (scripts).
**Migration** : non.
**Fin de phase** : `test:all` vert, commit `test: filet de sécurité avant remédiation`.

---

## Phase 1 — Durcissement sécurité rapide ▪ ●

Faible effort, pas de changement de schéma. Referme `SEC-6..10`.

| Réf | Tâche |
|---|---|
| `SEC-6` | `authService.refresh` : recharger l'utilisateur et refuser si `isActive === false`. Idéalement, `verifyJWT` charge `req.user` complet (ou TTL access réduit à 5 min). |
| `SEC-7` | Rotation du refresh token à chaque `/refresh` (créer la nouvelle session, supprimer l'ancienne). Endpoint `POST /api/auth/logout-all`. Purge des sessions expirées (tâche planifiée légère ou nettoyage opportuniste). |
| `SEC-8` | `POST /api/upload/logo` : vérifier le magic-number (PNG/JPEG/WebP/SVG assaini), borner la taille décodée (~512 Ko), rejeter sinon avec message clair. Re-encodage `sharp` optionnel (dépendance). |
| `SEC-9` | Politique mot de passe : 12 caractères min. **à la création** (`/api/users`) et au changement. `rateLimit` sur `POST /api/users`. |
| `SEC-10` | `helmet()` dans `app.js` (CSP adaptée au front). Passer `GET /api/auth/roles` derrière `verifyJWT` ou le supprimer (auto-inscription déjà désactivée). |

**Fichiers** : `server/src/services/auth.service.js`, `server/src/middleware/{verifyJWT,rateLimit}.js`,
`server/src/routes/{auth,users,upload}.routes.js`, `server/src/controllers/users.controller.js`,
`server/src/app.js`, `package.json` (helmet, éventuellement sharp).
**Migration** : non.
**Vérification** : serveur démarre ; utilisateur désactivé bloqué au refresh ; logo 5 Mo rejeté ;
en-têtes `helmet` présents (`curl -I`) ; `test:api` vert.
**Commit** : `sécurité: durcissement auth, upload, en-têtes (SEC-6..10)`.

---

## Phase 2 — Verrous documents & statuts dérivés ▪ ●

Règles métier, risque faible. Referme `LOG-5, LOG-6, LOG-10, LOG-12`.

| Réf | Tâche |
|---|---|
| `LOG-5` | `devisService.update` : si une `Commande` est liée, n'autoriser que `notes` (et refuser lignes/montants). Miroir UI dans `DevisPage` (lecture seule après conversion, comme `LOG-1` pour les factures). |
| `LOG-6` | Le statut de règlement d'une facture (`EN_ATTENTE / PARTIELLEMENT_PAYEE / PAYEE`) devient **dérivé** de `montantPaye` vs `total`, non modifiable via `update`. Le formulaire ne propose que `ENVOYEE / EN_RETARD / ANNULEE`. `addPaiement` / `deletePaiement` restent seuls à écrire ces trois-là. |
| `LOG-10` | `clientsService.remove` : refuser si le client porte des devis/commandes/factures/projets/interventions, message métier + suggestion « passez-le en `INACTIF` ». |
| `LOG-12` | Décision : **implémenter** la remise globale `%` (le composant front `calcDoc` la gère déjà). `devisService.calcTotaux` et `facturesService`/`commandesService` appliquent `remiseGlobal` avant TVA. Sinon, retirer `remiseGlobal` + `acompte` (sur devis) du schéma et de l'UI. |

**Fichiers** : `server/src/services/{devis,factures,commandes,clients}.service.js`,
`server/src/schemas.js` (si retrait de champs), `src/pages/vente/DevisPage.tsx`,
`src/pages/finance/FacturationPage.tsx`, éventuellement `prisma/schema.prisma` + migration si retrait.
**Migration** : seulement si on choisit de retirer `remiseGlobal`/`acompte`.
**Vérification** : impossible d'éditer un devis converti ; impossible de forcer `PAYEE` sans paiement ;
suppression client à factures refusée avec message ; `test:api` vert.
**Commit** : `logique: verrous devis/facture, statut règlement dérivé (LOG-5,6,10,12)`.

---

## Phase 3 — Numérotation atomique & conforme ▪▪ ●

Referme `LOG-7` et `M7`.

- Nouveau modèle `DocumentCounter { type String, annee Int, valeur Int, @@id([type, annee]) }`.
- Helper unique `nextNumero(tx, type)` : incrément atomique
  (`UPDATE document_counter SET valeur = valeur + 1 WHERE ... RETURNING valeur`, ou
  `upsert` + `update({ data: { valeur: { increment: 1 } } })` dans la transaction),
  remise à zéro quand l'année change, préfixe par type (`DEV/CMD/FAC/BC/AV`), format
  `PREFIX-YY-NNNN`.
- Remplacer les 4+ `nextNumeroTx` dupliqués (devis, commande, facture, achat) et
  `ecritures.routes.js:nextRef`. `server/src/utils/reference.js` existe — centraliser là.
- Migration : créer la table + **backfill** des compteurs depuis `MAX(numero)` existant par type/année.

**Fichiers** : `prisma/schema.prisma`, `prisma/backfill-counters.js` (nouveau),
`server/src/utils/reference.js` (`nextNumero`), `server/src/services/{devis,commandes,factures}.service.js`,
`server/src/routes/{achats,ecritures}.routes.js`, `vitest.config.ts` (`fileParallelism: false`).
**Migration** : `npx prisma db push` (ce dépôt n'utilise pas `migrate`) **puis**
`node prisma/backfill-counters.js` pour reprendre les séquences existantes.
**Format** : `PREFIX-YYYY-NNNN` (`DEV-2026-0005`…), séquence par (type, année),
incrément atomique via `INSERT … ON CONFLICT DO UPDATE valeur = valeur + 1 RETURNING`.
Les documents seedés (`DEV-0001`…) coexistent (chaînes distinctes) — non repris.
**Vérification** : `server/tests/phase3.test.mjs` — 20 créations concurrentes → 0 collision,
format respecté ; `test:all` vert.
**Commit** : `Phase 3 — numérotation atomique par type/année (LOG-7, M7)`.

---

## Phase 4 — Stock ⇄ facturation unifié ▪▪▪ ●

Le refactor de cohérence central. Referme `LOG-2, LOG-3, LOG-4` (et `UX-5`).

- Extraire `stockMvtService` : `engagerVente(tx, ligne, ref, motif)` /
  `annulerVente(tx, ligne, ref, motif)` — validation (vendable, quantité) + `Stock` +
  `MouvementStock` (`SORTIE` / `ENTREE`), emplacement `Principal`.
- `facturesService.create` : utilise ce service (au lieu du code inline actuel).
- `commandesService.convertToFacture` : passe par le **même** chemin (validation + décrément)
  dans sa transaction — plus de `tx.facture.create` nu.
- `facturesService.update` : la transition `BROUILLON → (ENVOYEE|EN_ATTENTE|PAYEE…)` est
  l'événement qui **engage** le stock ; `→ ANNULEE` et `remove()` déclenchent le
  mouvement **inverse**.
- Idempotence : champ `Facture.stockEngage Boolean @default(false)` — on n'engage/annule
  qu'une fois. Recalcul possible depuis `MouvementStock` référencés par `numero`.

**Fichiers** : `prisma/schema.prisma` (`stockEngage`) + migration,
`server/src/services/{factures,commandes,stockMvt}.service.js`, tests dédiés.
**Migration** : **oui** (champ booléen, défaut `false`).
**Vérification** : parcours devis→commande→facture décrémente le stock ;
`BROUILLON→PAYEE` décrémente une seule fois ; `→ANNULEE` restaure ; double appel = no-op ;
tests Phase 0 sur l'annulation passent au vert.
**Commit** : `stock: engagement unifié à la facturation + mouvements inverses (LOG-2,3,4)`.

---

## Phase 5 — Avoir / note de crédit ▪▪▪ ●

Referme `M2`, complète `LOG-4`.

- Schéma : `Avoir { numero, factureId?, clientId, date, motif, statut, sousTotal, montantTva, total }`
  + `LigneAvoir` (miroir de `LigneFacture`).
- Routes `/api/avoirs` (CRUD) + `POST /api/factures/:id/avoir` (génère un avoir depuis
  tout ou partie d'une facture).
- Effet **stock** : entrée compensatoire via `stockMvtService` (Phase 4).
- Effet **règlement** : l'avoir réduit le dû de la facture liée (ou crédite le client).
- Effet **compta** : écritures inverses (Phase 6, si déjà faite).
- Frontend : `src/pages/finance/AvoirsPage.tsx` réutilisant `src/components/commercial/*`
  (`DocumentA4` gère déjà `type: "avoir"` côté maquette — à brancher), route dans
  `App.tsx`, entrée `AppSidebar`.

**Fichiers** : `prisma/schema.prisma` + migration, `server/src/{routes,controllers,services}/avoirs.*`,
`server/src/app.js`, `src/pages/finance/AvoirsPage.tsx`, `src/App.tsx`, `src/components/AppSidebar.tsx`,
`src/components/commercial/DocumentA4.tsx` (type `avoir`).
**Migration** : **oui**.
**Vérification** : créer un avoir depuis une facture payée → dû client réduit, stock restauré,
PDF « AVOIR » correct ; `test:api` vert.
**Commit** : `finance: avoirs / notes de crédit (M2, LOG-4)`.

---

## Phase 6 — Comptabilité alimentée automatiquement ▪▪▪ ●

Referme `M1`. Le plus lourd — à cadrer avec le plan comptable (CGNC Maroc).

- `comptaService` : `ecrituresPourFacture(facture)`, `...Paiement(paiement)`,
  `...Depense(depense)`, `...Avoir(avoir)` → génèrent les écritures **partie double**
  (client 3421, ventes 71xx, TVA collectée 4455 ; banque/caisse 51xx/5161, TVA
  déductible 3455 ; fournisseurs 4411…), avec contrôle `Σ débit = Σ crédit` par pièce.
- Hooks : à la validation d'une facture (transition `BROUILLON→confirmé`, cf. Phase 4),
  à `addPaiement`, à l'approbation d'une `Depense`, à la création d'un `Avoir`.
- **Lettrage automatique** paiement ↔ facture sur le compte 3421.
- Idempotence : lier `EcritureComptable` à sa source
  (`sourceType String?`, `sourceId String?`) — ne pas re-générer.
- Comptes par défaut configurables dans `Company` (ou `PlanComptable`).

**Fichiers** : `prisma/schema.prisma` (`EcritureComptable.sourceType/sourceId`) + migration,
`server/src/services/compta.service.js` (nouveau) + hooks dans `factures/paiements/depenses` services,
`server/src/routes/ecritures.routes.js` (déjà là pour la lecture : balance, grand-livre, TVA).
**Migration** : **oui**.
**Vérification** : facture confirmée → écritures 3421 / 71xx / 4455 équilibrées ;
paiement → 51xx / 3421 + lettrage ; `GET /api/ecritures/balance` équilibrée ;
`GET /api/ecritures/tva` non nul ; `test:api` vert.
**Commit** : `compta: écritures partie double générées depuis les opérations (M1)`.

---

## Phase 7 — Facturation partielle / situations ▪▪▪ ◐

Referme `LOG-9`, `M4`.

- Lever la garde `409` de `convertToFacture` : `POST /api/commandes/:id/facturer`
  accepte `{ mode: "solde" | "pourcentage" | "lignes", valeur }`.
- Suivi `resteAFacturer` = `total commande − Σ factures (hors ANNULEE)` ; refuser le
  dépassement.
- Acompte : rapprocher `Commande.acompteRecu` avec un `Paiement` de type acompte sur la
  première facture (ou un modèle `Acompte` léger).
- Frontend : bouton « Facturer » dans `CommandesPage` avec choix (solde / % / lignes
  cochées) ; badge « facturée à 30 % » sur la commande.

**Fichiers** : `server/src/services/commandes.service.js`, `server/src/routes/commandes.routes.js`,
`src/pages/vente/CommandesPage.tsx`, `src/pages/finance/FacturationPage.tsx`.
**Migration** : non (ou `Facture.typeSituation` optionnel).
**Vérification** : commande facturée en 30 % puis 70 % → 2 factures, reste à facturer = 0 ;
sur-facturation refusée ; `test:api` (`commande-facturer.test.mjs`) étendu et vert.
**Commit** : `finance: facturation partielle des commandes (LOG-9, M4)`.

---

## Phase 8 — Envoi des documents & relances ▪▪ ◐

Referme `M6`, `M13`.

- Service email `nodemailer` (dépendance) utilisant la config SMTP de `Company`
  (`smtpHost/Port/User/Pass/Actif`).
- `POST /api/devis/:id/envoyer` et `POST /api/factures/:id/envoyer` : PDF (généré par
  `pdf.controller`) en pièce jointe, `statut → ENVOYE(E)`, trace `envoyeLe DateTime?`.
- Relances : tâche planifiée (`node-cron` ou équivalent) — factures échues non soldées
  → `Notification` + email de relance à J+7 / J+15 (paramétrable dans `Company`).
- UI : bouton « Envoyer par email » sur devis/facture, affichage « envoyé le … ».

**Fichiers** : `prisma/schema.prisma` (`envoyeLe`) + migration, `server/src/services/email.service.js`,
`server/src/routes/{devis,factures}.routes.js`, un scheduler (`server/src/jobs/relances.js`),
`server/index.js` (démarrage du scheduler), pages front.
**Migration** : **oui** (`envoyeLe`).
**Vérification** : envoi test (MailHog / SMTP de test) reçoit le PDF ; statut passe à `ENVOYE` ;
job de relance crée les notifications sur une facture échue.
**Commit** : `finance: envoi email des documents + relances automatiques (M6, M13)`.

---

## Phase 9 — Audit trail & pièces jointes ▪▪ ◐

Referme `M11`, `M12`.

- **Audit** : extension Prisma (`$extends` / client middleware) sur `create/update/delete`
  des modèles sensibles (`Facture`, `Paiement`, `Devis`, `Client`, `Produit`, `User`,
  `Role`, `Company`) → `AuditLog` (avant/après, `userId` porté par un `AsyncLocalStorage`
  alimenté dans `verifyJWT`, `ip`, `userAgent`).
- **Fichiers** : `POST /api/fichiers` (multipart ou base64) avec `entityType`/`entityId`,
  `GET /api/fichiers?entityType=&entityId=`, `DELETE`. Stockage : base64 en DB pour
  démarrer, chemin d'évolution vers stockage objet + URL signée.
- UI : zone « Pièces jointes » sur les fiches client / facture / dépense / intervention.

**Fichiers** : `server/src/db.js` (extension), `server/src/middleware/verifyJWT.js` (contexte user),
`server/src/{routes,controllers,services}/fichiers.*`, `server/src/app.js`,
composant `src/components/FichiersJointes.tsx` + intégration dans les fiches.
**Migration** : non (`AuditLog` et `Fichier` sont déjà au schéma).
**Vérification** : modifier une facture → une ligne `AuditLog` avec `avant`/`apres` ;
uploader un justificatif sur une dépense → visible et téléchargeable.
**Commit** : `traçabilité: audit trail automatique + pièces jointes (M11, M12)`.

---

## Phase 10 — UX & résilience ▪▪ ◐

Referme `UX-1, UX-2, UX-3, UX-4, UX-6` (`UX-5` réglé en Phase 4).

| Réf | Tâche |
|---|---|
| `UX-1` | `src/lib/api.ts` : distinguer 401 « session expirée » d'une erreur réseau ; au lieu du `window.location.href = "/login"` brutal, ouvrir une **modale de reconnexion** qui préserve la route et le formulaire ; brouillon auto-sauvegardé (`localStorage`) sur les éditeurs. |
| `UX-2` | Pagination **serveur** réelle sur les listes (devis, commandes, factures, achats, clients, produits) : passer `page`/`limit`/`search`/`statut` à l'API, composant `Pagination` partagé. Retirer les `?limit=200`. |
| `UX-3` | Remplacer les `confirm()` natifs par un `ConfirmDialog` typé cohérent ; toast avec action « Annuler » (5 s) pour les suppressions réversibles. |
| `UX-4` | Bandeau bloquant « Complétez vos informations légales (ICE, IF, RC, RIB) avant d'émettre un document » sur devis/factures tant que `Company` est incomplète ; étape dédiée dans le setup. |
| `UX-6` | Extraire les libellés en dur restants vers i18n ; vue **mobile** de l'éditeur de document (colonne unique < 900 px, lignes en cartes) ; passe d'accessibilité (focus-visible systématique, skip-link, landmarks, titres de dialogue). |

**Fichiers** : `src/lib/api.ts`, `src/components/{Pagination,ConfirmDialog}.tsx`,
toutes les pages listes, `src/i18n/*`, `src/components/commercial/DocLinesEditor.tsx`,
`src/pages/SetupPage.tsx`.
**Migration** : non.
**Vérification** : couper l'API en pleine saisie → modale, pas de perte ; liste de 500
documents paginée ; suppression annulable ; `Company` vide → bandeau ; audit Lighthouse
a11y ≥ 95.
**Commit** : `ux: résilience session, pagination serveur, confirmations, a11y (UX-1..6)`.

---

## Phase 11 — Modules ERP restants (cadrage séparé) ▪▪▪ ○→◐

Chacun est un mini-projet, à prioriser selon le besoin réel. À **cadrer** avant de coder.

| Réf | Module | Note |
|---|---|---|
| `M5` | Multi-devise | `devise` + `taux` sur les documents, conversion à la date, `Company.devise` de base. Impacte tous les calculs. |
| `M8` | États réglementaires | Journal des ventes, balance âgée clients (aging), CA par période exportable (CSV/Excel), déclaration TVA au format administration. S'appuie sur Phase 6. |
| `M9` | RH | Congés/absences validés, soldes, heures supplémentaires, ébauche de paie, contrats. |
| `M10` | Dettes fournisseurs / 3-way match | Dette générée à la réception d'achat (Phase 4 côté stock), rapprochement BC ⇄ réception ⇄ facture fournisseur, échéancier décaissements. |
| `M14` | Trésorerie prévisionnelle | Projection encaissements (échéances factures) vs décaissements (dépenses, achats à payer, salaires) sur 30/60/90 j. |

**Commit** : un par module.

---

## Suivi

- [x] Phase 0 — Filet de sécurité (tests) — `aac5734` · `test:all` vert (66 API + 36 e2e)
- [x] Phase 1 — Durcissement sécurité rapide (SEC-6..10) — test:all vert (74 API + 36 e2e)
- [x] Phase 2 — Verrous documents & statuts dérivés (LOG-5,6,10,12) — test:all vert (78 API + 36 e2e)
- [x] Phase 3 — Numérotation atomique par type/année (LOG-7, M7) — test:all vert (80 API + 36 e2e)
- [x] Phase 4 — Stock ⇄ facturation unifié (LOG-2,3,4) — test:all vert (82 API + 36 e2e)
- [x] Phase 5 — Avoirs / notes de crédit (M2, LOG-4) — test:all vert (86 API + 36 e2e)
- [x] Phase 6 — Comptabilité automatique (M1) — test:all vert (92 API + 36 e2e)
- [x] Phase 7 — Facturation partielle (LOG-9, M4) — test:all vert (96 API + 36 e2e)
- [x] Phase 8 — Envoi & relances (M6, M13) — test:all vert (106 API + 36 e2e)
- [x] Phase 9 — Audit trail & pièces jointes (M11, M12) — test:all vert (101 API + 36 e2e)
- [~] Phase 10 — UX & résilience — UX-1 (reconnexion sans redirection + NetworkError), UX-3 (ConfirmDialog partout), UX-4 (bandeau mentions légales), a11y (skip-link, landmark) faits ; UX-2 : pagination serveur + `/factures/stats` sur **Facturation** (référence) + param `search` API devis/commandes/factures — reste à recâbler Devis/Commandes/Achats/Clients/Produits ; UX-6 (sweep i18n, éditeur mobile) différé. test:all vert (110 API + 36 e2e)
- [~] Phase 11 — Modules restants : [x] M14 Trésorerie prévisionnelle ; [x] M8 États réglementaires ; [~] M10 Dettes fournisseurs / 3-way match — code complet (modèles `FactureFournisseur`/`LigneFactureFournisseur`/`PaiementFournisseur`, `/api/factures-fournisseurs` CRUD + rapprochement + litige + paiements + échéancier, hooks compta AC, page « Dettes fournisseurs », prévisionnel M14 branché dessus) ; `tsc`/`build`/import serveur OK ; **`prisma db push` + `test:api` en attente** (base Supabase re-suspendue). [ ] M5 multi-devise, M9 RH (à cadrer)
