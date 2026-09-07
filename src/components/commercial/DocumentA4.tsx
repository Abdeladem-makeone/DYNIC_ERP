import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Download } from "lucide-react";
import { apiGet } from "@/lib/api";
import { Ligne, ligneHT, calcDoc, fmt, montantEnLettres } from "@/data/catalogue";

/**
 * Aperçu A4 repris du prototype « DYNIC — Gestion commerciale » (file2 DocumentA4).
 * Rendu écran + impression via fenêtre autonome — une seule source de balisage.
 */

export type A4Type = "devis" | "commande" | "facture" | "achat" | "avoir";

export interface A4Party {
  nom: string;
  adresse?: string | null;
  ville?: string | null;
  ice?: string | null;
  if_fiscal?: string | null;
  telephone?: string | null;
}

export interface A4Header {
  type: A4Type;
  typeLabel?: string;      // libellé affiché (sinon défaut par type)
  numero: string;
  date?: string | null;
  echeance?: string | null;
  statut?: string;         // enum DB — filigrane si BROUILLON / ANNULE*
  notes?: string | null;
  conditions?: string | null;        // modalités de paiement
  conditionsVisibles?: boolean;      // false → non imprimées
  reference?: string | null;   // ex: devis d'origine
  remiseGlobalPct?: number;
  acompte?: number;
  devise?: string | null;      // M5 — devise du document (MAD si absent)
  tauxChange?: number | null;
  acompteMode?: string | null;
  acompteDate?: string | null;
}

interface CompanyAPI {
  nom?: string; ice?: string; if_fiscal?: string; rc?: string; patente?: string;
  cnss?: string; adresse?: string; telephone?: string; email?: string; site?: string;
  logoUrl?: string; capitalSocial?: string | number;
}

const TYPE_LABEL: Record<A4Type, string> = {
  devis: "Devis",
  commande: "Confirmation de commande",
  facture: "Facture",
  achat: "Bon de commande",
  avoir: "Avoir",
};

const fmtDate = (d?: string | null) => {
  if (!d) return "";
  const dt = new Date(d);
  return isNaN(+dt) ? String(d) : dt.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const A4_CSS = `
  .a4 { width:210mm; min-height:297mm; background:#fff; padding:18mm 16mm 26mm; box-sizing:border-box;
        font-family:'Inter',system-ui,sans-serif; font-size:10.5pt; color:#111; line-height:1.45; position:relative;
        -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .a4 * { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .a4 .doc-head { display:flex; justify-content:space-between; align-items:flex-start;
        border-bottom:2px solid #18a78a; padding-bottom:8mm; margin-bottom:6mm; }
  .a4 .brand .logo { height:14mm; max-width:70mm; object-fit:contain; }
  .a4 .brand .name { font-size:16pt; font-weight:800; letter-spacing:-.01em; color:#0f1722; }
  .a4 .brand .tagline { font-size:8.5pt; color:#555; margin-top:2mm; }
  .a4 .meta { text-align:right; font-size:9.5pt; color:#333; }
  .a4 .meta .doc-type { font-size:18pt; font-weight:700; letter-spacing:.04em; color:#0f1722;
        margin-bottom:2mm; text-transform:uppercase; line-height:1.05; }
  .a4 .meta .doc-no { font-size:11pt; font-weight:600; color:#129174; }
  .a4 .meta .doc-date { color:#555; margin-top:1mm; }
  .a4 .parties { display:grid; grid-template-columns:1fr 1fr; gap:6mm; margin-bottom:6mm; }
  .a4 .party { border:1px solid #ddd; padding:4mm 5mm; border-radius:2mm; font-size:9.5pt; }
  .a4 .party.self { background:#fafbfc; }
  .a4 .party h4 { margin:0 0 2mm; font-size:8.5pt; text-transform:uppercase; letter-spacing:.08em;
        color:#129174; font-weight:600; }
  .a4 .party .pname { font-weight:600; font-size:10.5pt; margin-bottom:1mm; color:#111; }
  .a4 .party .lines { color:#444; line-height:1.55; }
  .a4 .party .lines div { margin-bottom:.3mm; }
  .a4 .party .k { color:#777; }
  .a4 .doc-table { width:100%; border-collapse:collapse; margin:0 0 4mm; font-size:9.5pt; }
  .a4 .doc-table thead th { background:#18a78a; color:#fff; font-weight:600; padding:2.5mm 3mm;
        text-align:left; font-size:9pt; }
  .a4 .doc-table thead th.num { text-align:right; }
  .a4 .doc-table tbody td { padding:2.5mm 3mm; border-bottom:1px solid #e5e8ec; vertical-align:top; }
  .a4 .doc-table tbody td.num { text-align:right; font-variant-numeric:tabular-nums; }
  .a4 .doc-table tbody td.desig { white-space:pre-wrap; }
  .a4 .doc-table tbody tr:nth-child(even) td { background:#fafbfc; }
  .a4 .totals-block { display:grid; grid-template-columns:1fr 75mm; gap:6mm; margin-top:4mm; }
  .a4 .totals-notes { font-size:9pt; color:#444; }
  .a4 .note-box { background:#fdf6dd; border-left:3px solid #b9860b; padding:3mm 4mm; margin-top:2mm;
        border-radius:0 2mm 2mm 0; }
  .a4 .note-box strong { color:#7a5a00; }
  .a4 .totals { border:1px solid #0f1722; border-radius:1mm; overflow:hidden; font-size:9.5pt; }
  .a4 .totals .row { display:flex; justify-content:space-between; padding:2mm 4mm; border-bottom:1px solid #ddd;
        font-variant-numeric:tabular-nums; }
  .a4 .totals .row:last-child { border-bottom:0; }
  .a4 .totals .row.advance { background:#fdf6dd; color:#7a5a00; }
  .a4 .totals .row.ttc { background:#0f1722; color:#fff; font-weight:700; font-size:11pt; }
  .a4 .totals .row.due { background:#18a78a; color:#fff; font-weight:700; font-size:11pt; }
  .a4 .amount-words { margin-top:5mm; padding:3mm 4mm; background:#fafbfc; border:1px solid #ddd;
        border-radius:1mm; font-size:9pt; color:#333; }
  .a4 .amount-words .lbl { color:#777; font-style:italic; }
  .a4 .signature { margin-top:6mm; display:grid; grid-template-columns:1fr 1fr; gap:8mm; }
  .a4 .signature .box { border:1px solid #ccc; border-radius:1mm; padding:3mm 4mm; min-height:22mm; font-size:9pt; }
  .a4 .signature .box .lbl { text-transform:uppercase; font-size:8.5pt; color:#777; letter-spacing:.06em; margin-bottom:1mm; }
  .a4 .doc-foot { position:absolute; bottom:12mm; left:16mm; right:16mm; border-top:2px solid #18a78a;
        padding-top:3mm; font-size:8pt; color:#555; display:flex; justify-content:space-between; gap:6mm; line-height:1.5; }
  .a4 .doc-foot .blk { flex:1; }
  .a4 .doc-foot .blk strong { color:#0f1722; display:block; font-size:8.2pt; margin-bottom:.5mm;
        text-transform:uppercase; letter-spacing:.04em; }
  .a4 .watermark { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        pointer-events:none; font-size:92pt; font-weight:800; color:rgba(226,59,44,.06); letter-spacing:.12em;
        transform:rotate(-22deg); text-transform:uppercase; }
`;

function buildInnerHtml(
  header: A4Header,
  party: A4Party,
  lignes: Ligne[],
  company: CompanyAPI,
  mode: "client" | "fournisseur",
): string {
  const t = calcDoc(lignes, { remiseGlobalPct: header.remiseGlobalPct ?? 0, acompte: header.acompte ?? 0 });
  const typeLabel = header.typeLabel ?? TYPE_LABEL[header.type];
  const isAchat = header.type === "achat";
  const isFacture = header.type === "facture";
  const isDevis = header.type === "devis";
  const isAvoir = header.type === "avoir";
  const statut = (header.statut ?? "").toUpperCase();
  const watermark = statut === "BROUILLON" ? "Brouillon" : /ANNUL/.test(statut) ? "Annulé" : "";
  const partyTitle = isAchat ? "Fournisseur" : mode === "fournisseur" ? "Fournisseur" : "Client";

  const rows = lignes.map((l) => `
    <tr>
      <td class="desig">${esc(l.designation)}${l.description ? `\n${esc(l.description)}` : ""}</td>
      <td>${esc(l.unite)}</td>
      <td class="num">${Number(l.quantite).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}</td>
      <td class="num">${fmt(l.prixUnitaire)}</td>
      <td class="num">${fmt(ligneHT(l))}</td>
    </tr>`).join("");

  const tvaRows = t.tvaGroups.length
    ? t.tvaGroups.map((g) => `<div class="row"><span>TVA ${g.taux}%</span><span>${fmt(g.montant)}</span></div>`).join("")
    : `<div class="row"><span>TVA</span><span>0,00</span></div>`;

  const logo = company.logoUrl
    ? `<img class="logo" src="${esc(company.logoUrl)}" alt="${esc(company.nom || "")}"/>`
    : `<div class="name">${esc(company.nom || "DYNIC Sarl")}</div>`;

  const dateLine = [
    header.date ? `${esc(fmtDate(header.date))}` : "",
    isFacture && header.echeance ? `Échéance : ${esc(fmtDate(header.echeance))}` : "",
  ].filter(Boolean).map((s) => `<div class="doc-date">${s}</div>`).join("");

  return `
  ${watermark ? `<div class="watermark">${watermark}</div>` : ""}
  <div class="doc-head">
    <div class="brand">${logo}${company.site ? `<div class="tagline">${esc(company.site)}</div>` : ""}</div>
    <div class="meta">
      <div class="doc-type">${esc(typeLabel)}</div>
      <div class="doc-no">N° ${esc(header.numero)}</div>
      ${dateLine}
      ${header.reference ? `<div class="doc-date">Réf. : ${esc(header.reference)}</div>` : ""}
    </div>
  </div>

  <div class="parties">
    <div class="party self">
      <h4>Émetteur</h4>
      <div class="pname">${esc(company.nom || "DYNIC Sarl")}</div>
      <div class="lines">
        ${company.adresse ? `<div>${esc(company.adresse)}</div>` : ""}
        ${company.telephone ? `<div><span class="k">Tél :</span> ${esc(company.telephone)}</div>` : ""}
        ${company.ice ? `<div><span class="k">ICE :</span> ${esc(company.ice)}</div>` : ""}
        ${company.if_fiscal ? `<div><span class="k">IF :</span> ${esc(company.if_fiscal)}</div>` : ""}
      </div>
    </div>
    <div class="party">
      <h4>${partyTitle}</h4>
      <div class="pname">${esc(party.nom || "—")}</div>
      <div class="lines">
        ${party.adresse ? `<div>${esc(party.adresse)}</div>` : ""}
        ${party.ville ? `<div>${esc(party.ville)}</div>` : ""}
        ${party.ice ? `<div><span class="k">ICE :</span> ${esc(party.ice)}</div>` : ""}
        ${party.if_fiscal ? `<div><span class="k">IF :</span> ${esc(party.if_fiscal)}</div>` : ""}
        ${party.telephone ? `<div><span class="k">Tél :</span> ${esc(party.telephone)}</div>` : ""}
      </div>
    </div>
  </div>

  <table class="doc-table">
    <thead><tr>
      <th style="width:52%">Désignation</th>
      <th style="width:8%">UM</th>
      <th class="num" style="width:10%">Qté</th>
      <th class="num" style="width:14%">PU (HT)</th>
      <th class="num" style="width:16%">Total (HT)</th>
    </tr></thead>
    <tbody>${rows || `<tr><td colspan="5" style="text-align:center;color:#999;padding:6mm">Aucune ligne</td></tr>`}</tbody>
  </table>

  <div class="totals-block">
    <div class="totals-notes">
      ${(header.acompte ?? 0) > 0 ? `<div class="note-box"><strong>Avance reçue :</strong> ${fmt(header.acompte!)} MAD${header.acompteMode ? ` — ${esc(header.acompteMode)}` : ""}${header.acompteDate ? ` le ${esc(fmtDate(header.acompteDate))}` : ""}</div>` : ""}
      ${header.conditions && header.conditionsVisibles !== false ? `<div style="margin-top:2mm;white-space:pre-wrap"><strong>Modalités de paiement :</strong> ${esc(header.conditions)}</div>` : ""}
      ${header.notes ? `<div style="margin-top:2mm;white-space:pre-wrap"><strong>Notes :</strong> ${esc(header.notes)}</div>` : ""}
      ${isDevis ? `<div style="margin-top:2mm;font-style:italic">Devis valable 30 jours.</div>` : ""}
      ${isFacture ? `<div style="margin-top:2mm;font-style:italic">Règlement par virement bancaire.${header.echeance ? ` Échéance le ${esc(fmtDate(header.echeance))}.` : ""}</div>` : ""}
      ${isAchat ? `<div style="margin-top:2mm;font-style:italic">Merci de nous livrer les articles ci-dessus dans les délais convenus.</div>` : ""}
      ${isAvoir ? `<div style="margin-top:2mm;font-style:italic">Avoir porté au crédit du client${header.reference ? `, imputé sur la facture ${esc(header.reference)}` : ""}.</div>` : ""}
    </div>
    <div class="totals">
      <div class="row"><span>Sous-total HT</span><span>${fmt(t.sousTotal)}</span></div>
      ${t.remise > 0 ? `<div class="row"><span>Remise</span><span>− ${fmt(t.remise)}</span></div>` : ""}
      <div class="row" style="font-weight:600"><span>Total HT</span><span>${fmt(t.totalHT)}</span></div>
      ${tvaRows}
      ${(header.acompte ?? 0) > 0 ? `<div class="row advance"><span>Avance</span><span>− ${fmt(header.acompte!)}</span></div>` : ""}
      <div class="row ttc"><span>Total TTC</span><span>${fmt(t.totalTTC)}</span></div>
      ${(header.acompte ?? 0) > 0 ? `<div class="row due"><span>Net à payer</span><span>${fmt(t.netAPayer)}</span></div>` : ""}
    </div>
  </div>

  <div class="amount-words">
    <span class="lbl">Arrêté${header.type === "facture" ? "e la présente facture" : ""} à la somme de :</span>
    <strong>${esc(montantEnLettres((header.acompte ?? 0) > 0 ? t.netAPayer : t.totalTTC))} TTC</strong>
  </div>
  ${header.devise && header.devise !== "MAD" ? `<div class="amount-words" style="margin-top:2mm">
    <span class="lbl">Devise : ${esc(header.devise)}${header.tauxChange ? ` — taux appliqué 1 ${esc(header.devise)} = ${fmt(header.tauxChange)} MAD` : ""}. Comptabilisé en MAD.</span>
  </div>` : ""}

  <div class="signature">
    <div class="box"><div class="lbl">Bon pour accord — ${esc(partyTitle)}</div></div>
    <div class="box"><div class="lbl">Cachet et signature ${esc(company.nom || "DYNIC")}</div></div>
  </div>

  <div class="doc-foot">
    <div class="blk"><strong>Coordonnées</strong>${esc(company.nom || "DYNIC Sarl")}${company.capitalSocial ? ` · Capital ${esc(company.capitalSocial)}` : ""}<br/>${esc(company.adresse || "")}<br/>${company.telephone ? `Tél : ${esc(company.telephone)}` : ""}</div>
    <div class="blk"><strong>Identifiants</strong>ICE : ${esc(company.ice || "—")} · IF : ${esc(company.if_fiscal || "—")}<br/>RC : ${esc(company.rc || "—")} · Patente : ${esc(company.patente || "—")}</div>
    <div class="blk"><strong>Contact</strong>${esc(company.email || "")}<br/>${esc(company.site || "")}</div>
  </div>`;
}

export function DocumentA4({
  open,
  onClose,
  header,
  party,
  lignes,
  mode = "client",
}: {
  open: boolean;
  onClose: () => void;
  header: A4Header;
  party: A4Party;
  lignes: Ligne[];
  mode?: "client" | "fournisseur";
}) {
  const { data: company = {} } = useQuery<CompanyAPI>({
    queryKey: ["company"],
    queryFn: () => apiGet("/api/company"),
    staleTime: 5 * 60_000,
  });

  const inner = buildInnerHtml(header, party, lignes, company, mode);

  const handlePrint = () => {
    const w = window.open("", "_blank", "width=900,height=1200");
    if (!w) return;
    w.document.write(
      `<!doctype html><html lang="fr"><head><meta charset="utf-8"/>` +
        `<title>${esc(header.typeLabel ?? TYPE_LABEL[header.type])} ${esc(header.numero)}</title>` +
        `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"/>` +
        `<style>@page{size:A4;margin:0}` +
        `body{margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
        `${A4_CSS}</style></head>` +
        `<body><div class="a4">${inner}</div></body></html>`,
    );
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto p-0">
        <DialogTitle className="sr-only">
          Aperçu {header.typeLabel ?? TYPE_LABEL[header.type]} {header.numero}
        </DialogTitle>
        <div className="sticky top-0 z-10 flex items-center gap-2 px-4 py-2.5 bg-card border-b">
          <Button size="sm" variant="outline" className="gap-1.5" onClick={onClose}>
            <ArrowLeft size={14} /> Fermer
          </Button>
          <span className="text-sm text-muted-foreground">
            Aperçu — {header.numero}
          </span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handlePrint}>
              <Printer size={14} /> Imprimer
            </Button>
            <Button size="sm" className="gap-1.5" onClick={handlePrint}>
              <Download size={14} /> Exporter PDF
            </Button>
          </div>
        </div>

        <div className="bg-muted p-6 flex justify-center overflow-x-auto">
          <div
            className="origin-top shadow-card-hover shrink-0"
            style={{ transform: "scale(0.86)" }}
          >
            <style>{A4_CSS}</style>
            <div className="a4" dangerouslySetInnerHTML={{ __html: inner }} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
