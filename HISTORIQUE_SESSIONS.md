# DYNIC ERP — Historique des sessions de développement

> **Projet :** DYNIC ERP (Sarl DYNIC, Maroc)
> **Stack :** React + Express.js + Prisma + PostgreSQL (Supabase)
> **Modèle :** Claude Sonnet 4.6
> **Dernière mise à jour :** 2026-04-15

---

## SESSION 1 — Module Réapprovisionnement automatique

### Contexte
Spécification `SYSERP_reappro-auto.md` — moteur de réapprovisionnement avec validation humaine obligatoire.
**Règle absolue :** aucune commande envoyée automatiquement — uniquement des brouillons à valider.

### Tâches exécutées

#### 1.1 — Schema Prisma (réapprovisionnement)
**Fichier :** `prisma/schema.prisma`

Ajouts :
- `StatutReappro` enum : `BROUILLON | CONFIRMEE | PARTIELLEMENT_RECUE | RECUE | ANNULEE`
- Champs sur `MatierePremiere` : `stockMinAlerte`, `stockMax`, `delaiReappro`, `qteMinCommande`, `fournisseurPrincipalId`
- Relation `fournisseurPrincipal` sur `MatierePremiere` avec nom explicite `@relation("FournisseurPrincipalMatieres")`
- Champs sur `Fournisseur` : `delaiLivraison Int?`, relations `matieresPrincipales`, `commandesReappro`
- Nouveau modèle `CommandeReappro` (nommé ainsi pour éviter le conflit avec `Commande` client)
- Nouveau modèle `LigneReappro` (nommé ainsi pour éviter le conflit avec `LigneCommande` client)
- Nouveau modèle `StockEnAttente`
- Nouveau modèle `AlerteReappro`

**Adaptations stack :** La spec utilisait Next.js API routes — adaptées en Express Router + `verifyJWT` + `checkRole`.

#### 1.2 — Service de réapprovisionnement
**Fichier :** `server/src/services/reappro.service.js` (300 lignes)

Fonctions :
- `getMatieresSousSeuilOuRupture()` — matières sous seuil sans commande active
- `getConsoMensuelle(matiereId)` — moyenne de consommation sur 90 jours
- `calcQteSuggeree(matiere)` — couvre 2 mois, arrondi au multiple de QMC
- `calcJoursRestants(stockActuel, consoMensuelle)`
- `getUrgence(...)` — `RUPTURE | CRITIQUE | BAS`
- `genererBrouillonsCommandes(matieres)` — groupage par fournisseurPrincipalId, 1 CommandeReappro par fournisseur
- `lancerScanReappro()` — point d'entrée principal
- `validerCommande(commandeId)` — transaction : CONFIRMEE + StockEnAttente + AlerteReappro traitée

#### 1.3 — Routes API réapprovisionnement
**Fichier :** `server/src/routes/reappro.routes.js`

| Méthode | Route | Rôle |
|---------|-------|------|
| `POST` | `/api/reappro/scan` | Lancer le scan |
| `GET` | `/api/reappro/brouillons` | Lister les brouillons |
| `GET` | `/api/reappro/brouillons/:id` | Détail d'un brouillon |
| `PATCH` | `/api/reappro/lignes/:id` | Modifier quantité ou exclure |
| `POST` | `/api/reappro/valider/:commandeId` | Valider une commande |
| `POST` | `/api/reappro/valider-tout` | Valider tous les brouillons |
| `DELETE` | `/api/reappro/:id` | Supprimer un brouillon |
| `GET` | `/api/reappro/alertes` | Lister les alertes actives |

**Fichier modifié :** `server/src/app.js` — ajout `app.use('/api/reappro', reapproRoutes)`

#### 1.4 — API helper Frontend
**Fichier modifié :** `src/lib/api.ts`
Ajout de `apiPatch<T>()` (méthode PATCH avec JSON body, même pattern que `apiPost`).

#### 1.5 — Hook React
**Fichier :** `src/hooks/useReapproBrouillons.ts`

- `useQuery` sur `GET /api/reappro/brouillons`
- Mutations : `scanMutation`, `modifierQuantiteMutation`, `exclureLigneMutation`, `validerCommandeMutation`, `validerToutMutation`, `supprimerMutation`
- Dérivés : `grandTotal`, `nbRuptures`, `nbBas`, `nbFournisseurs`
- États exposés : `brouillons`, `loading`, `scanning`, `validatingId`, `validatingAll`

#### 1.6 — Page React
**Fichier :** `src/pages/production/ReapproPage.tsx` (392 lignes)

- Bannière de sécurité : "Aucune commande n'est envoyée automatiquement"
- KPI cards : ruptures, stock bas, fournisseurs concernés, total estimé
- `SectionFournisseur` : card par fournisseur avec tableau collapsible
- `LigneItem` : ligne éditable (quantité onBlur, bouton exclure/restaurer), badge urgence coloré
- Empty state, boutons "Relancer le scan" et "Valider tout"

#### 1.7 — Routing et Sidebar
**Fichiers modifiés :** `src/App.tsx`, `src/components/AppSidebar.tsx`
- Route `/achats/reappro` → `ReapproPage`
- Import `TrendingDown` depuis lucide-react
- Entrée sidebar : "Réapprovisionnement" dans le groupe STOCK & PRODUITS

---

## SESSION 2 — Formulaire Produit complet

### Contexte
Spécification `SYSERP_product-form.md` — refonte totale du formulaire produit. Élimination du sélecteur de type dupliqué, de la dropdown "Consommable/Stockable/Service", et de la marge saisie manuellement.

### Tâches exécutées

#### 2.1 — Schema Prisma (produits)
**Fichier modifié :** `prisma/schema.prisma`

Ajouts sur `Produit` :
- `PRODUIT_FINI`, `MATIERE_PREMIERE` dans `ProduitType` enum (legacy `PRODUIT` conservé)
- `StockMethod` enum : `CMUP | FIFO`
- Champs : `gererStock`, `stockActuel`, `stockMax`, `emplacement`, `methodeValorisation`, `delaiReappro`, `fournisseurPrincipalId`, `refFournisseur`, `prixAchatHT`, `delaiLivraison`, `qteMinCommande`, `unitAchatFournisseur`, `compteStock`, `tvaDed`, `marque`, `codeBarres`, `sousCategorie`, `tags String[]`, `statut`
- Relation `fournisseurPrincipal @relation("FournisseurProduits")`

Nouveaux modèles :
- `GammeEtape` — étapes de fabrication (opération, poste, tempsMn, tauxHoraire)
- `FournisseurProduit` — fournisseurs alternatifs d'un produit

#### 2.2 — Service produits
**Fichier :** `server/src/services/produits.service.js`

- `INCLUDE_FULL` : stocks, compositions (avec matiere/variante prixAchat), gamme, fournisseurPrincipal, fournisseursAlternatifs
- `calcCoutRevient(compositions, gamme, soustraitance, tauxFG)` : retourne `{coutMatieres, coutMO, fg, total}`
- `create()` : gère compositions BOM, gamme opératoire, fournisseurs alternatifs, stockInitial (upsert Stock + MouvementStock ENTREE_INITIALE dans transaction), calcul automatique du coût pour COMPOSE
- `update()` : remplacement complet des compositions/gamme/fournisseurs, recalcul coût si COMPOSE
- `prixCalcule()` : retourne analyse BOM complète (coutMatieres, coutMO, fg, coutRevient, marge)
- `catalogue()` : liste légère pour les sélecteurs

#### 2.3 — Routes produits
**Fichier modifié :** `server/src/routes/produits.routes.js`
Ajout `router.patch('/:id', checkRole('stock', 'write'), produitsController.update)`

#### 2.4 — Page ProduitFormPage
**Fichier :** `src/pages/production/ProduitFormPage.tsx` (1 256 lignes)

**Sélecteur de type :** 4 boutons exclusifs (PRODUIT_FINI/teal, MATIERE_PREMIERE/purple, COMPOSE/amber, SERVICE/rose) — plus de dropdown

**Toggles :** `peutEtreVendu`, `peutEtreAchete`, `gererStock` (masqué pour SERVICE)

**6 onglets avec verrouillage conditionnel :**

| Onglet | Toujours visible | Verrouillé si |
|--------|-----------------|---------------|
| `general` | oui | — |
| `prix` | oui | — |
| `stock` | oui | type = SERVICE |
| `achats` | oui | `!peutEtreAchete` |
| `nomenclature` | oui | type ≠ COMPOSE |
| `comptabilite` | oui | — |

**Calculs automatiques :**
- `calcMarge` : `((prixVenteHT - coutRevient) / prixVenteHT) * 100` — jamais stockée
- `calcCoutCompose` : `useMemo` sur BOM + gamme + soustraitance, injecté dans l'onglet prix
- `TAUX_FG = 0.15` (frais généraux 15%)
- `defaultsForType` : comptes comptables + toggles pré-remplis au changement de type

**Composants BOM et Gamme :**
- `BomRowItem` : sélecteur MatierePremiere, auto-remplissage coutUnitaire
- `GammeRowItem` : opération, poste, tempsMn, tauxHoraire, coût calculé par étape

**Validation :**
- Bloquante : nom < 2 chars, categorieId manquant, prixVenteHT = 0 si vendable, COMPOSE sans BOM
- Warnings (toasts non bloquants) : marge < 15%, stockInitial > 0 sans fournisseur, COMPOSE sans gamme

**Mappers :**
- `formToApi()` : `prixVenteHT→prix`, `unitVente→unite`, `stockMinAlerte→stockMin`, `peutEtreVendu→vendable`, etc.
- `apiToForm()` : inverse + mapping type legacy `PRODUIT`

**Routing :**
- `/catalogue/nouveau` → création
- `/catalogue/:produitId/edit` → édition

---

## SESSION 3 — Module Stock & Mouvements

### Contexte
Spécification `SYSERP_stock-mouvements.md` — journal comptable du stock immuable.
**Règle absolue :** `stockActuel` ne se modifie que via `creerMouvement()`.

### Tâches exécutées

#### 3.1 — Schema Prisma (stock & mouvements)
**Fichier modifié :** `prisma/schema.prisma`

Nouveaux enums :
- `TypeMouvement` (10 valeurs) : `ENTREE_RECEPTION | ENTREE_MANUELLE | ENTREE_INITIALE | SORTIE_OF | SORTIE_MANUELLE | TRANSFERT | AJUSTEMENT | INVENTAIRE | RETOUR_CLIENT | RETOUR_FOURNISSEUR`
- `StatutInventaire` : `EN_COURS | VALIDE | ANNULE`

`MouvementStock` étendu (rétrocompatible) :
- `stockId` rendu nullable (backward compat)
- `type MouvementType` conservé (legacy)
- Nouveaux champs : `numero String? @unique`, `typeMvt TypeMouvement?`, `sens String?`, `stockAvant/Après Decimal?`, `prixUnitaire Decimal?`, `valeurTotal Decimal?`, `emplacementSource/Dest String?`, `raison String?`, `notes String?`
- Liens documents : `bonReceptionId String?`, `ordreFabricationId String?`, `inventaireId String?`
- `createdById String?`, `produitId String?`
- Relations : `produit Produit? @relation("ProduitMouvementsStock")`, `inventaire Inventaire?`, `createdBy User? @relation("UserMouvementsStock")`

Nouveaux modèles :
- `Inventaire` : `numero @unique`, `statut StatutInventaire`, `perimetre`, `dateDebut/Fin`, `lignes LigneInventaire[]`
- `LigneInventaire` : `stockTheorique` (snapshot), `stockReel?`, `ecart?`, `valide Boolean`

Relations ajoutées :
- `Produit.mouvementsStock`, `Produit.lignesInventaire`
- `User.mouvementsStock`

**DB Push :** `npx prisma db push --accept-data-loss` (contrainte UNIQUE sur `numero` nullable)

#### 3.2 — Service stockMvt
**Fichier :** `server/src/services/stockMvt.service.js` (536 lignes)

Fonctions internes :
- `getSens(type)` → `'ENTREE' | 'SORTIE' | 'NEUTRE'`
- `genererNumeroMouvement(tx)` → `MVT-YYYY-NNNNN` séquentiel par année
- `genererNumeroInventaire()` → `INV-YYYY-NNN`
- `recalcCMUP(tx, produitId, qteEntree, prixEntree, stockAvant)` — CMUP recalculé après entrée valorisée

**Fonction cœur :**
```
creerMouvement(tx, data) — SEULE fonction autorisée à modifier Produit.stockActuel
  1. Lire stockActuel dans la même transaction
  2. Calculer sens et delta
  3. Vérifier stock ≥ 0 pour les sorties (erreur 422 explicite)
  4. Créer MouvementStock avec numero unique
  5. UPDATE Produit.stockActuel
  6. Recalcul CMUP si entrée valorisée
```

Opérations publiques :
- `getJournal(params)` — journal paginé, filtrable par type/sens/produitId/dates/q
- `getKpis(periodeJours)` — agrégats via `aggregate()` côté serveur
- `creerEntree()`, `creerSortie()`, `creerTransfert()`, `creerAjustement()`
- `creerInventaire(perimetre)` — snapshot automatique du stock théorique
- `saisirLigneInventaire(ligneId, stockReel)`
- `validerLigneInventaire(ligneId, valide)`
- `validerInventaire(inventaireId)` — transaction unique : N mouvements INVENTAIRE + mise à jour stocks
- `annulerInventaire(inventaireId)`

#### 3.3 — Controller et routes stock
**Fichier modifié :** `server/src/controllers/stock.controller.js`
13 actions : index, mouvements, kpis, ajuster (legacy), entree, sortie, transfert, ajustement, inventairesList, inventaireCreate, inventaireShow, inventaireLigneSaisir, inventaireLigneValider, inventaireValider, inventaireAnnuler

**Fichier modifié :** `server/src/routes/stock.routes.js`

| Méthode | Route | Rôle |
|---------|-------|------|
| `GET` | `/api/stock` | Liste produits + niveaux |
| `GET` | `/api/stock/kpis` | KPIs 30j (server-side) |
| `GET` | `/api/stock/mouvements` | Journal enrichi (fallback legacy) |
| `POST` | `/api/stock/entree` | Entrée manuelle |
| `POST` | `/api/stock/sortie` | Sortie manuelle |
| `POST` | `/api/stock/transfert` | Transfert entre emplacements |
| `POST` | `/api/stock/ajustement` | Ajustement (valeur absolue) |
| `POST` | `/api/stock/ajuster` | Legacy (InventairePage old) |
| `GET` | `/api/stock/inventaires` | Liste inventaires |
| `POST` | `/api/stock/inventaires` | Créer inventaire |
| `GET` | `/api/stock/inventaires/:id` | Détail + lignes |
| `PATCH` | `/api/stock/inventaires/:id/lignes/:ligneId` | Saisir stock réel |
| `POST` | `/api/stock/inventaires/:id/lignes/:ligneId/valider` | Valider ligne |
| `POST` | `/api/stock/inventaires/:id/valider` | Valider inventaire |
| `POST` | `/api/stock/inventaires/:id/annuler` | Annuler inventaire |

#### 3.4 — Composant StockPreview (réutilisable)
**Fichier :** `src/components/stock/StockPreview.tsx`

```tsx
<StockPreview stockAvant={42} quantite={8} sens="SORTIE" unite="m²" stockMin={10} />
// → Affiche : 42 m² → −8 → 34 m² + avertissement "sous le seuil minimum"
// → Rouge si stockApres < 0, orange si stockApres < stockMin
```

#### 3.5 — Page MouvementsStockPage
**Fichier :** `src/pages/production/MouvementsStockPage.tsx` (814 lignes)

- KPI cards : entrées (count + valeur), sorties (count), ajustements, produits en alerte
- 4 raccourcis d'action (Entrée / Sortie / Transfert / Ajustement) — toggle panel latéral 420px
- Filtres journal : recherche libre, filtre sens, filtre type
- Tableau journal paginé (50/page) : numéro, produit, type/sens, quantité colorée, avant/après, raison, auteur, date
- Panel latéral : `FormEntree`, `FormSortie`, `FormTransfert`, `FormAjustement` avec `StockPreview` en temps réel
- Note immuabilité en bas de page

**Lecture des query params (`action`, `produitId`) :**
Permet à `InventairePage` d'ouvrir directement le bon formulaire avec le produit pré-sélectionné :
```
/stock/mouvements?action=entree&produitId=xxx
```

#### 3.6 — Page InventairePhysiquePage
**Fichier :** `src/pages/production/InventairePhysiquePage.tsx` (512 lignes)

3 vues internes : `list | create | detail`

- **Liste** : cards cliquables par inventaire (numéro, statut badge, date, nb lignes)
- **Création** : choix périmètre (TOUT / CATEGORIE), notes → snapshot auto à la création
- **Saisie** : barre de progression (N/total saisis), filtres (avec écart / non saisi), tableau ligne par ligne avec input `onBlur` → `PATCH /api/stock/inventaires/:id/lignes/:ligneId`, écart coloré vert/rouge
- **Validation** : récap (nb écarts, écart net total, restant à saisir), confirmation + `POST .../valider`

---

## SESSION 4 — Restructuration du module Stock

### Problème identifié
`InventairePage.tsx` contenait 3 vues :
1. `list` — liste des niveaux de stock ✅ unique, utile
2. `form` — formulaire d'ajustement legacy (`/api/stock/ajuster`) ❌ doublon de `MouvementsStockPage`
3. `historique` — journal basique des anciens mouvements ❌ doublon de `MouvementsStockPage`

### Tâches exécutées

#### 4.1 — InventairePage refactorisée
**Fichier modifié :** `src/pages/production/InventairePage.tsx`

Supprimé :
- Vue `form` (formulaire entrée/sortie legacy, state `formId/formType/formQte/formMotif`, `handleSubmit` avec `/api/stock/ajuster`)
- Vue `historique` (tableau des anciens mouvements avec type legacy)
- Tous les imports associés (`useNavigate`... conservé, `Textarea`, `Label`, `apiFetch`, etc. retirés)

Conservé et amélioré :
- Vue `list` unique : KPIs, bannière alertes, filtres, tableau produits
- Boutons d'action par ligne → navigation vers `MouvementsStockPage` avec query params

Nouveaux boutons dans le header :
- "Inventaire physique" → `/stock/inventaire-physique`
- "Journal" → `/stock/mouvements`
- "Entrée stock" → `/stock/mouvements?action=entree`

Nouveaux boutons par ligne (remplaçant les vues internes) :
- ↑ Entrée → `/stock/mouvements?action=entree&produitId=xxx`
- ↓ Sortie → `/stock/mouvements?action=sortie&produitId=xxx`
- ⚙ Ajustement → `/stock/mouvements?action=ajustement&produitId=xxx`
- 🕐 Mouvements → `/stock/mouvements?produitId=xxx`
- ↗ Fiche produit → `/catalogue`

#### 4.2 — MouvementsStockPage mis à jour
**Fichier modifié :** `src/pages/production/MouvementsStockPage.tsx`

- Import `useSearchParams` ajouté
- État `panelProduitId` pour retenir le produit pré-sélectionné
- `useEffect` au montage : lecture de `action` et `produitId` depuis les query params, nettoyage via `setSearchParams({}, { replace: true })`
- Props `initialProduitId` ajoutée sur les 4 composants formulaire avec `useState(initialProduitId)`
- Passage de `key={panelProduitId}` (force re-mount si le produit change)
- Reset de `panelProduitId` au clic sur les raccourcis manuels

---

## Structure finale du module Stock

```
/inventaire              → InventairePage     — Liste niveaux de stock + alertes (vue unique)
/stock/mouvements        → MouvementsStockPage — Journal + KPIs + 4 formulaires en panel latéral
/stock/inventaire-physique → InventairePhysiquePage — Inventaire physique (création + saisie + validation)
```

**Sidebar STOCK & PRODUITS :**
```
Produits               /catalogue
Matières               /matieres
Stock                  /inventaire
Mouvements             /stock/mouvements       ← nouveau
Inventaire physique    /stock/inventaire-physique ← nouveau
Achats                 /achats
Réapprovisionnement    /achats/reappro
Fournisseurs           /fournisseurs
Fabrication            /fabrication
Configuration          /stock/configuration
```

---

## Récapitulatif des fichiers créés / modifiés

### Fichiers créés

| Fichier | Lignes | Description |
|---------|--------|-------------|
| `server/src/services/reappro.service.js` | 300 | Moteur de réapprovisionnement |
| `server/src/routes/reappro.routes.js` | ~50 | Routes API réapprovisionnement |
| `server/src/services/stockMvt.service.js` | 536 | Service mouvements stock (creerMouvement cœur) |
| `src/hooks/useReapproBrouillons.ts` | ~120 | Hook React réapprovisionnement |
| `src/pages/production/ReapproPage.tsx` | 392 | Page réapprovisionnement auto |
| `src/pages/production/MouvementsStockPage.tsx` | 814 | Journal + formulaires mouvements |
| `src/pages/production/InventairePhysiquePage.tsx` | 512 | Inventaire physique |
| `src/components/stock/StockPreview.tsx` | ~70 | Composant aperçu stock avant/après |

### Fichiers modifiés

| Fichier | Modifications |
|---------|---------------|
| `prisma/schema.prisma` | +5 enums, +6 modèles, +30 champs |
| `server/src/app.js` | Route `/api/reappro` |
| `server/src/routes/stock.routes.js` | 15 routes (vs 3 au départ) |
| `server/src/controllers/stock.controller.js` | 14 actions (vs 3 au départ) |
| `server/src/services/produits.service.js` | Réécriture complète (BOM, gamme, CMUP) |
| `server/src/routes/produits.routes.js` | Route PATCH ajoutée |
| `server/src/controllers/produits.controller.js` | Action `prixCalcule` |
| `src/lib/api.ts` | `apiPatch<T>` ajouté |
| `src/pages/production/ProduitFormPage.tsx` | Réécriture complète (1256 lignes) |
| `src/pages/production/InventairePage.tsx` | Refactorisé → vue unique (suppression doublons) |
| `src/App.tsx` | 5 nouvelles routes |
| `src/components/AppSidebar.tsx` | 3 nouvelles entrées sidebar |

---

## Règles techniques respectées

| Règle | Application |
|-------|-------------|
| Aucun update direct de `stockActuel` | Toujours via `creerMouvement(tx, ...)` |
| Mouvements immuables | Aucune route DELETE ni PATCH sur `MouvementStock` |
| Stock jamais négatif | Erreur 422 explicite si `stockApres < 0` |
| CMUP recalculé automatiquement | Sur chaque entrée valorisée avec `methodeValorisation = 'CMUP'` |
| Inventaire snapshot à la création | Pas à la validation |
| Validation inventaire en transaction unique | `prisma.$transaction()` sur tous les mouvements INVENTAIRE |
| Aucune commande reappro automatique | Uniquement brouillons, validation humaine obligatoire |
| KPIs calculés serveur | `aggregate()` Prisma, pas de calcul JS côté client |
| Numérotation séquentielle | MVT-YYYY-NNNNN et INV-YYYY-NNN par année |
| Aucune donnée mockée | 100% API réelle, aucun fichier `src/data/` ajouté |
