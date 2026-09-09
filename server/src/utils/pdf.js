/**
 * Générateur PDF — DYNIC ERP
 * Utilise PDFKit pour produire des factures et devis format A4 professionnels.
 * Retourne un Buffer contenant le PDF binaire.
 */

import PDFDocument from 'pdfkit';

// ─── Constantes visuelles ─────────────────────────────────────────────────────

// Palette alignée sur l'aperçu A4 (src/components/commercial/DocumentA4.tsx).
const C = {
  teal:      '#18a78a',
  tealDark:  '#129174',
  tealLight: '#e8f6f2',
  white:     '#FFFFFF',
  slate900:  '#0f1722',
  slate700:  '#334155',
  slate500:  '#64748B',
  slate400:  '#94A3B8',
  slate300:  '#CBD5E1',
  slate100:  '#eef0f3',
  slate50:   '#fafbfc',
};

const FONT_REGULAR = 'Helvetica';
const FONT_BOLD    = 'Helvetica-Bold';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Formate un montant en MAD */
const fmt = (n) => {
  const num = typeof n === 'string' ? parseFloat(n) : Number(n ?? 0);
  return num.toLocaleString('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/** Calcule le total HT d'une ligne (après remise) */
const ligneHT = (l) => {
  const base = parseFloat(l.prixUnitaire) * parseFloat(l.quantite);
  return base * (1 - (parseFloat(l.remise ?? 0)) / 100);
};

/** Calcule les totaux HT, TVA par taux, TTC */
function calcTotaux(lignes) {
  const tvaMap = {};
  let ht = 0;
  for (const l of lignes) {
    const h = ligneHT(l);
    ht += h;
    const taux = parseFloat(l.tva ?? 20);
    tvaMap[taux] = (tvaMap[taux] ?? 0) + h * taux / 100;
  }
  const totalTva = Object.values(tvaMap).reduce((s, v) => s + v, 0);
  return { ht, totalTva, ttc: ht + totalTva, tvaDetails: tvaMap };
}

/** Montant en lettres (français / MAD) */
const U = ['','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
const T = ['','','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt'];
function diz(n) {
  if (n < 20) return U[n];
  const t = Math.floor(n/10), u = n%10;
  if (t===7||t===9) return T[t]+(u===1&&t===7?'-et-':'-')+U[10+u];
  if (u===0) return T[t]+(t===8?'s':'');
  if (u===1&&t!==8) return T[t]+'-et-un';
  return T[t]+'-'+U[u];
}
function cent(n) {
  if (n<100) return diz(n);
  const c=Math.floor(n/100),r=n%100;
  return (c===1?'':U[c]+'-')+'cent'+(r===0&&c>1?'s':r>0?'-'+diz(r):'');
}
export function montantEnLettres(n) {
  const entier=Math.floor(n), centimes=Math.round((n-entier)*100);
  if (entier===0) return 'Zéro dirham';
  let s='';
  if (entier>=1_000_000) { const m=Math.floor(entier/1_000_000); s+=cent(m)+(m===1?' million ':' millions '); }
  if (entier>=1_000)     { const k=Math.floor(entier/1_000)%1_000; if(k===1)s+='mille '; else if(k>1)s+=cent(k)+' mille '; }
  const r=entier%1_000; if(r>0) s+=cent(r);
  s=s.trim()+(entier>1?' dirhams':' dirham');
  if(centimes>0) s+=' et '+diz(centimes)+(centimes>1?' centimes':' centime');
  return s.charAt(0).toUpperCase()+s.slice(1);
}

/** Dessine un rectangle arrondi (PDFKit n'a pas nativement) */
function roundRect(doc, x, y, w, h, r, fill, stroke) {
  doc.roundedRect(x, y, w, h, r);
  if (fill && stroke) doc.fillAndStroke(fill, stroke);
  else if (fill)   doc.fill(fill);
  else if (stroke) doc.stroke(stroke);
}

// ─── Générateur principal ─────────────────────────────────────────────────────

/**
 * @param {object} data
 * @param {'facture'|'devis'} data.type
 * @param {object} data.doc        — facture ou devis Prisma
 * @param {object} data.company    — infos entreprise
 * @returns {Promise<Buffer>}
 */
export function generatePdf({ type, doc, company }) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size:    'A4',
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      info: {
        Title:    `${type === 'facture' ? 'Facture' : 'Devis'} ${doc.numero}`,
        Author:   company?.nom ?? 'DYNIC Sarl',
        Subject:  doc.objet ?? '',
        Creator:  'DYNIC ERP',
      },
    });

    const chunks = [];
    pdf.on('data',  (c) => chunks.push(c));
    pdf.on('end',   ()  => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    const W    = pdf.page.width;   // 595.28
    const GUTTER = 40;             // marges gauche/droite
    const CW   = W - GUTTER * 2;  // largeur de contenu

    const isFacture = type === 'facture';
    const docLabel  = isFacture ? 'FACTURE' : 'DEVIS';
    const lignes    = doc.lignes ?? [];
    const client    = doc.client ?? {};
    const { ht, totalTva, ttc, tvaDetails } = calcTotaux(lignes);

    // Champs entreprise avec fallback
    const co = {
      nom:       company?.nom       ?? 'Mon Entreprise',
      adresse:   company?.adresse   ?? '',
      telephone: company?.telephone ?? '',
      email:     company?.email     ?? '',
      site:      company?.site      ?? '',
      ice:       company?.ice       ?? '',
      if_fiscal: company?.if_fiscal ?? '',
      rc:        company?.rc        ?? '',
      patente:   company?.patente   ?? '',
      cnss:      company?.cnss      ?? '',
    };

    let y = 0; // curseur vertical courant

    // ── 1. BANDE HEADER TEAL ────────────────────────────────────────────────────

    const headerH = 110;
    pdf.rect(0, 0, W, headerH).fill(C.teal);
    y = 0;

    // Logo texte : nom entreprise
    pdf
      .font(FONT_BOLD).fontSize(26).fillColor(C.white)
      .text(co.nom.toUpperCase(), GUTTER, 22, { lineBreak: false });

    // Sous-titre entreprise
    if (co.adresse) {
      pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.tealLight)
        .text(co.adresse, GUTTER, 52, { lineBreak: false });
    }
    if (co.telephone || co.email) {
      const contact = [co.telephone, co.email].filter(Boolean).join('  |  ');
      pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.tealLight)
        .text(contact, GUTTER, 63, { lineBreak: false });
    }

    // Bloc référence (droite)
    const refX = W - GUTTER - 180;
    pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.tealLight)
      .text(docLabel, refX, 22, { width: 180, align: 'right', lineBreak: false });
    pdf.font(FONT_BOLD).fontSize(22).fillColor(C.white)
      .text(doc.numero, refX, 32, { width: 180, align: 'right', lineBreak: false });

    // Statut badge
    const statutText = doc.statut ?? '—';
    pdf.font(FONT_BOLD).fontSize(8).fillColor(C.tealLight)
      .text(statutText, refX, 60, { width: 180, align: 'right', lineBreak: false });

    y = headerH;

    // ── 2. BANDE MÉTA (dates) ───────────────────────────────────────────────────

    const metaH = 24;
    pdf.rect(0, y, W, metaH).fill(C.tealDark);

    const dateDoc     = doc.date     ? new Date(doc.date).toLocaleDateString('fr-MA')     : '—';
    const dateEch     = (isFacture ? doc.echeance : doc.validite)
                        ? new Date(isFacture ? doc.echeance : doc.validite).toLocaleDateString('fr-MA')
                        : '—';
    const dateLabel2  = isFacture ? "Échéance" : "Validité";

    pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.tealLight);
    pdf.text(`Date : ${dateDoc}`,           GUTTER, y + 8, { lineBreak: false });
    pdf.text(`${dateLabel2} : ${dateEch}`,  GUTTER + 130, y + 8, { lineBreak: false });
    pdf.text(`Réf. : ${doc.numero}`,        GUTTER + 280, y + 8, { lineBreak: false });
    pdf.text('Devise : MAD',                GUTTER + 400, y + 8, { lineBreak: false });

    y += metaH + 18;

    // ── 3. BLOCS ÉMETTEUR / CLIENT ─────────────────────────────────────────────

    const boxH = 90;
    const boxW = (CW - 12) / 2;

    // Bloc émetteur
    roundRect(pdf, GUTTER, y, boxW, boxH, 5, C.slate50, C.slate300);
    pdf.font(FONT_BOLD).fontSize(7).fillColor(C.slate500)
      .text('ÉTABLI PAR', GUTTER + 10, y + 10);
    pdf.font(FONT_BOLD).fontSize(12).fillColor(C.slate900)
      .text(co.nom, GUTTER + 10, y + 22, { width: boxW - 20 });
    const coLines = [
      co.adresse,
      co.telephone && `Tél : ${co.telephone}`,
      co.email,
    ].filter(Boolean);
    pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.slate500)
      .text(coLines.join('\n'), GUTTER + 10, y + 42, { width: boxW - 20, lineGap: 1 });

    // Bloc client
    const clientX = GUTTER + boxW + 12;
    roundRect(pdf, clientX, y, boxW, boxH, 5, C.slate50, C.slate300);
    pdf.font(FONT_BOLD).fontSize(7).fillColor(C.slate500)
      .text("ÉTABLI À L'ATTENTION DE", clientX + 10, y + 10);
    pdf.font(FONT_BOLD).fontSize(12).fillColor(C.slate900)
      .text(client.nom ?? '—', clientX + 10, y + 22, { width: boxW - 20 });
    const clientLines = [
      client.adresse,
      client.ville,
      client.telephone && `Tél : ${client.telephone}`,
      client.email,
      client.ice && `ICE : ${client.ice}`,
    ].filter(Boolean);
    pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.slate500)
      .text(clientLines.length ? clientLines.join('\n') : 'Maroc', clientX + 10, y + 42, { width: boxW - 20, lineGap: 1 });

    y += boxH + 16;

    // Objet
    if (doc.objet) {
      pdf.font(FONT_REGULAR).fontSize(9).fillColor(C.slate500)
        .text(`Objet : `, GUTTER, y, { continued: true, lineBreak: false });
      pdf.font(FONT_BOLD).fillColor(C.slate900)
        .text(doc.objet, { lineBreak: false });
      y += 18;
    }

    // ── 4. TABLEAU DES LIGNES ──────────────────────────────────────────────────

    // En-tête du tableau
    const COL = {
      num:  { x: GUTTER,            w: 22,  align: 'center' },
      des:  { x: GUTTER + 22,       w: 175, align: 'left'   },
      qty:  { x: GUTTER + 197,      w: 38,  align: 'center' },
      unit: { x: GUTTER + 235,      w: 42,  align: 'center' },
      pu:   { x: GUTTER + 277,      w: 70,  align: 'right'  },
      rem:  { x: GUTTER + 347,      w: 42,  align: 'right'  },
      tva:  { x: GUTTER + 389,      w: 38,  align: 'right'  },
      tot:  { x: GUTTER + 427,      w: 88,  align: 'right'  },
    };
    const HEADERS = ['#', 'Désignation', 'Qté', 'Unité', 'PU HT', 'Remise', 'TVA', 'Total HT'];

    const thH = 22;
    pdf.rect(GUTTER, y, CW, thH).fill(C.teal);

    let cx = 0;
    Object.entries(COL).forEach(([, col], i) => {
      pdf.font(FONT_BOLD).fontSize(8).fillColor(C.white)
        .text(HEADERS[i], col.x, y + 7, { width: col.w, align: col.align, lineBreak: false });
      cx++;
    });

    y += thH;

    // Lignes du tableau
    lignes.forEach((l, idx) => {
      const ht_l  = ligneHT(l);
      const isEven = idx % 2 === 1;

      // Hauteur dynamique selon la désignation
      const desH = pdf.heightOfString(l.designation + (l.description ? `\n${l.description}` : ''), {
        width: COL.des.w - 4, fontSize: 9,
      });
      const rowH = Math.max(22, desH + 14);

      // Fond alterné
      if (isEven) pdf.rect(GUTTER, y, CW, rowH).fill(C.slate50);
      pdf.rect(GUTTER, y, CW, rowH).stroke(C.slate100);

      const ty = y + 6; // top de la ligne de texte

      pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.slate500)
        .text(String(idx + 1), COL.num.x, ty, { width: COL.num.w, align: 'center', lineBreak: false });

      // Désignation + description
      pdf.font(FONT_BOLD).fontSize(9).fillColor(C.slate900)
        .text(l.designation, COL.des.x, ty, { width: COL.des.w - 4, lineBreak: false });
      if (l.description) {
        pdf.font(FONT_REGULAR).fontSize(7.5).fillColor(C.slate500)
          .text(l.description, COL.des.x, ty + 11, { width: COL.des.w - 4, lineBreak: false });
      }

      pdf.font(FONT_REGULAR).fontSize(9).fillColor(C.slate700)
        .text(String(parseFloat(l.quantite)), COL.qty.x, ty, { width: COL.qty.w, align: 'center', lineBreak: false });
      pdf.text(l.unite ?? 'pcs', COL.unit.x, ty, { width: COL.unit.w, align: 'center', lineBreak: false });
      pdf.text(`${fmt(l.prixUnitaire)} MAD`, COL.pu.x, ty, { width: COL.pu.w, align: 'right', lineBreak: false });

      const remise = parseFloat(l.remise ?? 0);
      pdf.fillColor(remise > 0 ? C.slate700 : C.slate300)
        .text(remise > 0 ? `${remise}%` : '—', COL.rem.x, ty, { width: COL.rem.w, align: 'right', lineBreak: false });

      pdf.fillColor(C.slate500)
        .text(`${parseFloat(l.tva ?? 20)}%`, COL.tva.x, ty, { width: COL.tva.w, align: 'right', lineBreak: false });

      pdf.font(FONT_BOLD).fontSize(9).fillColor(C.slate900)
        .text(`${fmt(ht_l)} MAD`, COL.tot.x, ty, { width: COL.tot.w, align: 'right', lineBreak: false });

      y += rowH;
    });

    // Ligne de sous-total
    const stH = 20;
    pdf.rect(GUTTER, y, CW, stH).fill(C.slate100);
    pdf.font(FONT_BOLD).fontSize(9).fillColor(C.slate700)
      .text('Sous-total HT', GUTTER, y + 6, { width: CW - COL.tot.w - 4, align: 'right', lineBreak: false });
    pdf.font(FONT_BOLD).fontSize(9).fillColor(C.slate900)
      .text(`${fmt(ht)} MAD`, COL.tot.x, y + 6, { width: COL.tot.w, align: 'right', lineBreak: false });
    y += stH + 14;

    // ── 5. TOTAUX ──────────────────────────────────────────────────────────────

    const totW = 240;
    const totX = W - GUTTER - totW;

    // TVA par taux
    Object.entries(tvaDetails).forEach(([taux, montant]) => {
      pdf.font(FONT_REGULAR).fontSize(8.5).fillColor(C.slate500)
        .text(`TVA ${taux}%`, totX, y, { width: totW - 90, lineBreak: false });
      pdf.text(`${fmt(montant)} MAD`, totX, y, { width: totW, align: 'right', lineBreak: false });
      y += 15;
    });

    // Séparateur
    pdf.moveTo(totX, y).lineTo(W - GUTTER, y).stroke(C.slate300);
    y += 8;

    // Total TTC — fond teal
    const ttcH = 32;
    roundRect(pdf, totX, y, totW, ttcH, 5, C.teal);
    pdf.font(FONT_BOLD).fontSize(11).fillColor(C.white)
      .text('TOTAL TTC', totX + 12, y + 10, { lineBreak: false });
    pdf.font(FONT_BOLD).fontSize(14).fillColor(C.white)
      .text(`${fmt(ttc)} MAD`, totX, y + 9, { width: totW - 12, align: 'right', lineBreak: false });
    y += ttcH + 12;

    // ── 6. MONTANT EN LETTRES ──────────────────────────────────────────────────

    pdf.rect(GUTTER, y, CW, 28).stroke(C.slate300);
    pdf.font(FONT_REGULAR).fontSize(8).fillColor(C.slate500)
      .text('Arrêté à la somme de :', GUTTER + 10, y + 5, { lineBreak: false });
    pdf.font(FONT_BOLD).fontSize(9).fillColor(C.teal)
      .text(montantEnLettres(ttc), GUTTER + 10, y + 15, { width: CW - 20, lineBreak: false });
    y += 40;

    // ── 7. MODALITÉS DE PAIEMENT + NOTES ─────────────────────────────────────

    // Modalités de paiement : identiques à l'aperçu A4 (doc.conditions), masquables.
    if (doc.conditions && doc.conditionsVisibles !== false) {
      const modH = Math.max(30, pdf.heightOfString(doc.conditions, { width: CW - 20 }) + 20);
      pdf.rect(GUTTER, y, 3, modH).fill(C.teal);
      pdf.font(FONT_BOLD).fontSize(8).fillColor(C.teal)
        .text('Modalités de paiement :', GUTTER + 10, y + 4, { lineBreak: false });
      pdf.font(FONT_REGULAR).fontSize(8.5).fillColor(C.slate700)
        .text(doc.conditions, GUTTER + 10, y + 14, { width: CW - 20 });
      y += modH + 10;
    }

    if (doc.notes) {
      pdf.rect(GUTTER, y, 3, 30).fill(C.teal);
      pdf.font(FONT_BOLD).fontSize(8).fillColor(C.teal)
        .text('Notes :', GUTTER + 10, y + 4, { lineBreak: false });
      pdf.font(FONT_REGULAR).fontSize(8.5).fillColor(C.slate700)
        .text(doc.notes, GUTTER + 10, y + 14, { width: CW - 20 });
      y += 40;
    }

    // ── 8. SIGNATURES ─────────────────────────────────────────────────────────

    const sigY = Math.max(y + 10, pdf.page.height - 200);
    const sigW = (CW - 12) / 2;

    if (sigY < pdf.page.height - 120) {
      roundRect(pdf, GUTTER, sigY, sigW, 65, 5, null, C.slate300);
      pdf.font(FONT_BOLD).fontSize(7).fillColor(C.slate400)
        .text('✍ BON POUR ACCORD — CLIENT (signature & cachet)', GUTTER + 10, sigY + 8, { width: sigW - 20 });
      pdf.font(FONT_REGULAR).fontSize(7).fillColor(C.slate300)
        .text('Date : ___/___/______', GUTTER + 10, sigY + 50, { lineBreak: false });

      const sig2X = GUTTER + sigW + 12;
      roundRect(pdf, sig2X, sigY, sigW, 65, 5, null, C.slate300);
      pdf.font(FONT_BOLD).fontSize(7).fillColor(C.slate400)
        .text(`CACHET & SIGNATURE — ${co.nom.toUpperCase()}`, sig2X + 10, sigY + 8, { width: sigW - 20 });
      pdf.font(FONT_REGULAR).fontSize(7).fillColor(C.slate300)
        .text('Établi par : _______________________', sig2X + 10, sigY + 50, { lineBreak: false });
    }

    // ── 9. PIED DE PAGE LÉGAL ──────────────────────────────────────────────────

    const footY = pdf.page.height - 55;
    pdf.rect(0, footY, W, 55).fill('#f4faf8');
    pdf.moveTo(0, footY).lineTo(W, footY).lineWidth(2).stroke(C.teal);

    const legalLines = [
      `${co.nom} — ${[co.adresse].filter(Boolean).join(', ')}`,
      [
        co.ice      && `ICE : ${co.ice}`,
        co.if_fiscal && `IF : ${co.if_fiscal}`,
        co.rc       && `RC : ${co.rc}`,
        co.patente  && `Patente : ${co.patente}`,
        co.cnss     && `CNSS : ${co.cnss}`,
      ].filter(Boolean).join('  |  '),
      [co.telephone && `Tél : ${co.telephone}`, co.email, co.site].filter(Boolean).join('  |  '),
    ].filter(l => l.trim());

    pdf.font(FONT_REGULAR).fontSize(7).fillColor(C.tealDark);
    legalLines.forEach((line, i) => {
      pdf.text(line, GUTTER, footY + 10 + i * 11, { width: CW, align: 'center', lineBreak: false });
    });

    pdf.end();
  });
}
