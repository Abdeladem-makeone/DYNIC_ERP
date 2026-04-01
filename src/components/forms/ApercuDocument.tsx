import { useRef } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { Ligne, ligneHT, tvaDetails, calcTotaux, fmt, TAUX_TVA } from "@/data/catalogue";

// ─── Montant en lettres ───────────────────────────────────────────────────────

const U = ["","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"];
const T = ["","","vingt","trente","quarante","cinquante","soixante","soixante","quatre-vingt","quatre-vingt"];
function diz(n: number): string {
  if (n < 20) return U[n];
  const t = Math.floor(n/10), u = n%10;
  if (t===7||t===9) return T[t]+(u===1&&t===7?"-et-":"-")+U[10+u];
  if (u===0) return T[t]+(t===8?"s":"");
  if (u===1&&t!==8) return T[t]+"-et-un";
  return T[t]+"-"+U[u];
}
function cent(n: number): string {
  if (n<100) return diz(n);
  const c=Math.floor(n/100),r=n%100;
  return (c===1?"":U[c]+"-")+"cent"+(r===0&&c>1?"s":r>0?"-"+diz(r):"");
}
export function montantEnLettres(n: number): string {
  const entier=Math.floor(n), centimes=Math.round((n-entier)*100);
  if (entier===0) return "Zéro dirham";
  let s="";
  if (entier>=1_000_000) { const m=Math.floor(entier/1_000_000); s+=cent(m)+(m===1?" million ":" millions "); }
  if (entier>=1_000) { const k=Math.floor(entier/1_000)%1_000; if(k===1)s+="mille "; else if(k>1)s+=cent(k)+" mille "; }
  const r=entier%1_000; if(r>0) s+=cent(r);
  s=s.trim()+(entier>1?" dirhams":" dirham");
  if(centimes>0) s+=" et "+diz(centimes)+(centimes>1?" centimes":" centime");
  return s.charAt(0).toUpperCase()+s.slice(1);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type DocType = "devis" | "commande" | "facture" | "bon-commande";

export interface DocHeader {
  ref: string;
  client: string;        // pour devis/commande/facture
  fournisseur?: string;  // pour bon-commande
  objet: string;
  date: string;
  dateEcheance?: string; // facture
  dateLivraison?: string;// commande / bon-commande
  validite?: string;     // devis
  statut: string;
  notes?: string;
}

const DOC_LABELS: Record<DocType, { titre: string; dateLabel: string; dateLabel2: string }> = {
  "devis":        { titre: "DEVIS",                    dateLabel: "Date",          dateLabel2: "Valide jusqu'au" },
  "commande":     { titre: "CONFIRMATION DE COMMANDE", dateLabel: "Date commande", dateLabel2: "Livraison prévue" },
  "facture":      { titre: "FACTURE",                  dateLabel: "Date facture",  dateLabel2: "Date d'échéance" },
  "bon-commande": { titre: "BON DE COMMANDE",          dateLabel: "Date commande", dateLabel2: "Livraison prévue" },
};

const STATUS_STYLE: Record<string, string> = {
  "Accepté":       "border-green-500 text-green-600",
  "Refusé":        "border-red-500 text-red-600",
  "Envoyé":        "border-blue-500 text-blue-600",
  "En attente":    "border-amber-500 text-amber-600",
  "Payée":         "border-green-500 text-green-600",
  "En retard":     "border-red-500 text-red-600",
  "Émise":         "border-amber-500 text-amber-600",
  "Confirmé":      "border-blue-500 text-blue-600",
  "Livré":         "border-green-500 text-green-600",
  "En cours":      "border-blue-500 text-blue-600",
};

// ─── Print CSS ────────────────────────────────────────────────────────────────

const PRINT_CSS = `
  @page { size: A4; margin: 15mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; color: #1a1a1a; margin:0; background:#fff; }
  .hbar { background:#0d9488; color:#fff; padding:18px 24px; display:flex; justify-content:space-between; align-items:flex-start; }
  .hbar h1 { margin:0; font-size:22px; font-weight:800; letter-spacing:-0.5px; }
  .hbar .sub { margin:2px 0 0; font-size:10px; opacity:0.7; }
  .hbar .addr { margin-top:6px; font-size:9px; opacity:0.5; }
  .hbar .ref-block { text-align:right; }
  .hbar .doc-type { font-size:9px; text-transform:uppercase; letter-spacing:1px; opacity:0.7; }
  .hbar .doc-num { font-size:20px; font-weight:800; }
  .meta { background:#0f766e; color:#99f6e4; font-size:9px; padding:6px 24px; display:flex; gap:24px; }
  .meta b { color:#ccfbf1; }
  .stamp { display:inline-block; border:2px solid; border-radius:4px; padding:2px 8px; font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:1px; margin-top:6px; }
  .body { padding:18px 24px 0; }
  .two-col { display:flex; gap:12px; }
  .col-box { flex:1; border:1px solid #e2e8f0; border-radius:6px; padding:12px 14px; background:#f8fafc; }
  .lbl { font-size:8px; text-transform:uppercase; letter-spacing:1px; color:#94a3b8; margin-bottom:6px; font-weight:600; }
  .cname { font-size:14px; font-weight:700; color:#0f172a; margin:0 0 4px; }
  .cinfo { font-size:9px; color:#64748b; line-height:1.5; }
  table.lines { width:100%; border-collapse:collapse; margin-top:16px; }
  table.lines thead tr { background:#0d9488; color:#fff; }
  table.lines th { padding:8px 10px; font-size:9px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600; }
  table.lines th.r, table.lines td.r { text-align:right; }
  table.lines th.c, table.lines td.c { text-align:center; }
  table.lines tbody tr { border-bottom:1px solid #f1f5f9; }
  table.lines tbody tr:nth-child(even) { background:#f8fafc; }
  table.lines td { padding:8px 10px; font-size:10px; vertical-align:top; }
  .badge-p { display:inline-block; font-size:8px; padding:1px 5px; border-radius:3px; background:#dbeafe; color:#1d4ed8; margin-top:2px; }
  .badge-s { display:inline-block; font-size:8px; padding:1px 5px; border-radius:3px; background:#f3e8ff; color:#7c3aed; margin-top:2px; }
  .totals-wrap { padding:12px 24px; display:flex; justify-content:flex-end; }
  .totals-box { width:260px; border:1px solid #e2e8f0; border-radius:6px; overflow:hidden; }
  .t-row { display:flex; justify-content:space-between; padding:7px 12px; border-bottom:1px solid #f1f5f9; font-size:10px; }
  .t-row.tva { color:#94a3b8; font-size:9px; }
  .t-row.ttc { background:#0d9488; color:#fff; font-weight:700; font-size:13px; border:none; }
  .arrete { margin:0 24px 12px; border:1px dashed #cbd5e1; border-radius:6px; padding:10px 14px; font-size:9px; color:#475569; }
  .arrete b { color:#0d9488; }
  .notes { margin:0 24px 10px; border-left:3px solid #0d9488; padding:8px 12px; background:#f0fdfa; border-radius:0 4px 4px 0; font-size:9px; color:#0f766e; }
  .conds { margin:0 24px; display:flex; gap:12px; }
  .cond { flex:1; border:1px solid #e2e8f0; border-radius:6px; padding:10px 14px; background:#f8fafc; }
  .cond ul { margin:4px 0 0; padding-left:14px; font-size:9px; color:#475569; line-height:1.7; }
  .sigs { margin:14px 24px 0; display:flex; gap:12px; }
  .sig { flex:1; border:1px solid #e2e8f0; border-radius:6px; padding:10px 14px; min-height:70px; }
  .sig-lbl { font-size:9px; color:#94a3b8; margin-bottom:24px; }
  .sig-foot { font-size:8px; color:#cbd5e1; border-top:1px solid #f1f5f9; padding-top:4px; margin-top:4px; }
  .footer { margin-top:14px; background:#f0fdfa; border-top:2px solid #0d9488; padding:8px 24px; text-align:center; font-size:8px; color:#0f766e; line-height:1.8; }
  .footer b { color:#0d9488; }
  @media print { body,table.lines thead tr,.t-row.ttc,.hbar,.meta { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
`;

function buildPrintHtml(type: DocType, header: DocHeader, lignes: Ligne[]): string {
  const labels = DOC_LABELS[type];
  const { ht } = calcTotaux(lignes);
  const details = tvaDetails(lignes);
  const totalTVA = details.reduce((s, t) => s + t.montant, 0);
  const totalTTC = +(ht + totalTVA).toFixed(2);
  const destinataire = header.fournisseur ?? header.client;
  const date2 = header.validite ?? header.dateEcheance ?? header.dateLivraison ?? "—";

  const lignesHtml = lignes.length === 0
    ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:#94a3b8;font-style:italic">Aucune ligne</td></tr>`
    : lignes.map((l, i) => `<tr>
        <td class="c" style="color:#94a3b8;font-size:9px">${i+1}</td>
        <td><div style="font-weight:600">${l.designation}</div>${l.description?`<div style="font-size:9px;color:#94a3b8">${l.description}</div>`:""}<span class="${l.typeItem==="Produit"?"badge-p":"badge-s"}">${l.typeItem}</span></td>
        <td class="c">${l.quantite}</td><td class="c" style="color:#64748b">${l.unite}</td>
        <td class="r">${fmt(l.prixUnitaire)}</td><td class="r" style="color:#94a3b8">${l.remise>0?l.remise+"%":"—"}</td>
        <td class="r" style="color:#94a3b8">${l.tva}%</td><td class="r" style="font-weight:700">${fmt(ligneHT(l))}</td>
      </tr>`).join("");

  const tvaHtml = details.length === 0
    ? `<div class="t-row tva"><span>TVA (exonéré)</span><span>0,00 MAD</span></div>`
    : details.map(t => `<div class="t-row tva"><span>TVA ${t.taux}% / base ${fmt(t.base)}</span><span>${fmt(t.montant)} MAD</span></div>`).join("");

  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"/><title>${labels.titre} ${header.ref}</title><style>${PRINT_CSS}</style></head><body>
    <div class="hbar">
      <div><h1>DYNIC</h1><div class="sub">Communication visuelle &amp; Signalétique</div><div class="addr">Zone Industrielle Salé — Maroc</div></div>
      <div class="ref-block">
        <div class="doc-type">${labels.titre}</div>
        <div class="doc-num">${header.ref||"—"}</div>
        <div><span class="stamp" style="border-color:#99f6e4;color:#ccfbf1">${header.statut}</span></div>
      </div>
    </div>
    <div class="meta">
      <span><b>${labels.dateLabel} :</b> ${header.date||"—"}</span>
      <span><b>${labels.dateLabel2} :</b> ${date2}</span>
      <span><b>Réf. :</b> ${header.ref||"—"}</span>
      <span><b>Devise :</b> MAD</span>
    </div>
    <div class="body">
      <div class="two-col">
        <div class="col-box"><div class="lbl">${header.fournisseur?"Fournisseur":"Établi à l'attention de"}</div>
          <div class="cname">${destinataire||"—"}</div><div class="cinfo">Maroc</div></div>
        <div class="col-box"><div class="lbl">Objet</div><div style="font-weight:600">${header.objet||"—"}</div>
          ${type==="facture"?`<div style="margin-top:8px"><div class="lbl">Conditions de paiement</div><div style="font-size:9px;color:#475569">30% à la commande • 70% à la livraison</div></div>`:""}
        </div>
      </div>
      <table class="lines">
        <thead><tr>
          <th class="c" style="width:28px">#</th><th>Désignation</th>
          <th class="c" style="width:42px">Qté</th><th class="c" style="width:52px">Unité</th>
          <th class="r" style="width:80px">PU HT</th><th class="r" style="width:50px">Remise</th>
          <th class="r" style="width:42px">TVA</th><th class="r" style="width:90px">Total HT</th>
        </tr></thead>
        <tbody>${lignesHtml}</tbody>
        ${lignes.length>0?`<tfoot><tr style="background:#f8fafc;border-top:2px solid #e2e8f0">
          <td colspan="7" style="padding:8px 10px;font-size:9px;color:#94a3b8;text-align:right;font-style:italic">${lignes.length} ligne${lignes.length>1?"s":""}</td>
          <td class="r" style="padding:8px 10px;font-weight:700;font-size:12px">${fmt(ht)}</td>
        </tr></tfoot>`:""}
      </table>
    </div>
    <div class="totals-wrap">
      <div class="totals-box">
        <div class="t-row"><span style="color:#475569">Total HT</span><span style="font-weight:600">${fmt(ht)} MAD</span></div>
        ${tvaHtml}
        <div class="t-row ttc"><span>TOTAL TTC</span><span>${fmt(totalTTC)} MAD</span></div>
      </div>
    </div>
    <div class="arrete">Arrêté à la somme de :<br/><b>${montantEnLettres(totalTTC)}</b></div>
    ${header.notes?`<div class="notes"><b>Notes :</b> ${header.notes}</div>`:""}
    <div class="conds">
      <div class="cond"><div class="lbl">Modalités de paiement</div><ul><li>30% d'acompte à la signature</li><li>70% à la livraison / réception</li><li>Règlement par virement ou chèque</li></ul></div>
      <div class="cond"><div class="lbl">Délais &amp; livraison</div><ul><li>Délai selon planning convenu</li><li>Livraison sur site client incluse</li><li>Toute modification fait l'objet d'un avenant</li></ul></div>
    </div>
    <div class="sigs">
      <div class="sig"><div class="sig-lbl">✍ Bon pour accord — ${header.fournisseur?"Fournisseur":"Client"} (signature &amp; cachet)</div><div class="sig-foot">Date : ___/___/______</div></div>
      <div class="sig"><div class="sig-lbl">Cachet &amp; signature DYNIC Sarl</div><div class="sig-foot">Établi par : _______________________</div></div>
    </div>
    <div class="footer"><b>DYNIC Sarl</b> — SARL au capital de 500 000 MAD — Zone Industrielle, Salé, Maroc<br/>
    ICE : 001234567000089 | RC : 56789 Salé | IF : 12345678 | Patente : 12345678 | CNSS : 1234567<br/>
    Tél : +212 537 XXX XXX | Email : contact@dynic.ma | Web : www.dynic.ma</div>
  </body></html>`;
}

// ─── Composant React ──────────────────────────────────────────────────────────

export function ApercuDocument({ open, onClose, type, header, lignes }: {
  open: boolean;
  onClose: () => void;
  type: DocType;
  header: DocHeader;
  lignes: Ligne[];
}) {
  const labels = DOC_LABELS[type];
  const { ht } = calcTotaux(lignes);
  const details = tvaDetails(lignes);
  const totalTVA = details.reduce((s, t) => s + t.montant, 0);
  const totalTTC = +(ht + totalTVA).toFixed(2);
  const destinataire = header.fournisseur ?? header.client;
  const date2 = header.validite ?? header.dateEcheance ?? header.dateLivraison ?? "—";

  const handlePrint = () => {
    const html = buildPrintHtml(type, header, lignes);
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  const statusStyle = STATUS_STYLE[header.statut] ?? "border-teal-300 text-teal-100";

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto p-0">

        {/* Barre de contrôle */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3 bg-teal-600 text-white rounded-t-lg border-b border-teal-500">
          <div className="flex items-center gap-3">
            <FileText size={16} className="text-teal-100" />
            <span className="font-semibold text-sm">{labels.titre} — {header.ref || "…"}</span>
            <span className={`text-[10px] border rounded px-2 py-0.5 font-semibold uppercase tracking-wide ${statusStyle}`}>
              {header.statut}
            </span>
          </div>
          <Button size="sm" onClick={handlePrint}
            className="h-7 text-xs gap-1.5 bg-teal-700 hover:bg-teal-500 text-white border-0 mr-6">
            🖨️ Imprimer / PDF
          </Button>
        </div>

        {/* Document */}
        <div className="bg-teal-50 p-4">
          <div className="bg-white shadow-lg rounded-sm overflow-hidden text-[11px] text-gray-800">

            {/* En-tête */}
            <div className="bg-teal-600 text-white flex justify-between items-start px-6 py-5">
              <div>
                <h1 className="text-2xl font-black tracking-tight">DYNIC</h1>
                <p className="text-teal-100 text-[10px] mt-0.5">Communication visuelle &amp; Signalétique</p>
                <p className="text-teal-200 text-[9px] mt-3">Zone Industrielle Salé — Maroc</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-teal-100 uppercase tracking-widest">{labels.titre}</p>
                <p className="text-2xl font-black mt-0.5">{header.ref || "—"}</p>
                <span className={`inline-block mt-2 border rounded px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${statusStyle}`}>
                  {header.statut}
                </span>
              </div>
            </div>

            {/* Méta */}
            <div className="bg-teal-700 text-teal-100 text-[9px] flex gap-6 px-6 py-2">
              <span><b className="text-teal-50">{labels.dateLabel} :</b> {header.date || "—"}</span>
              <span><b className="text-teal-50">{labels.dateLabel2} :</b> {date2}</span>
              <span><b className="text-teal-50">Réf. :</b> {header.ref || "—"}</span>
              <span><b className="text-teal-50">Devise :</b> MAD</span>
            </div>

            {/* Blocs info */}
            <div className="grid grid-cols-2 gap-4 px-6 py-5">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                  {header.fournisseur ? "Fournisseur" : "Établi à l'attention de"}
                </p>
                <p className="font-bold text-base text-slate-900">{destinataire || "—"}</p>
                <p className="text-[9px] text-slate-500 mt-1">Maroc</p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3">
                <div>
                  <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1">Objet</p>
                  <p className="font-semibold text-slate-900">{header.objet || "—"}</p>
                </div>
                {type === "facture" && (
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1">Conditions</p>
                    <p className="text-[9px] text-slate-500">30% à la commande • 70% à la livraison</p>
                  </div>
                )}
              </div>
            </div>

            {/* Tableau lignes */}
            <div className="px-6 pb-2">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-teal-600 text-white">
                    {["#","Désignation / Description","Qté","Unité","PU HT (MAD)","Remise","TVA","Total HT (MAD)"].map((h, i) => (
                      <th key={i} className={`py-2.5 px-3 text-[9px] uppercase tracking-wide font-semibold ${i===0?"w-8 text-center":i>=4?"text-right":i<=3&&i>=2?"text-center":"text-left"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.length === 0 ? (
                    <tr><td colSpan={8} className="py-10 text-center text-slate-400 italic text-xs">
                      Aucune ligne — ajoutez des produits ou services dans le formulaire
                    </td></tr>
                  ) : lignes.map((l, i) => (
                    <tr key={l.id} className={`border-b border-slate-100 ${i%2===1?"bg-slate-50/60":"bg-white"}`}>
                      <td className="py-2.5 px-3 text-center text-slate-400 text-[9px]">{i+1}</td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900">{l.designation}</p>
                        {l.description && <p className="text-[9px] text-slate-400 mt-0.5">{l.description}</p>}
                        <span className={`inline-block mt-1 text-[8px] px-1.5 py-0.5 rounded font-medium ${l.typeItem==="Produit"?"bg-blue-50 text-blue-600":"bg-purple-50 text-purple-600"}`}>
                          {l.typeItem}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">{l.quantite}</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">{l.unite}</td>
                      <td className="py-2.5 px-3 text-right">{fmt(l.prixUnitaire)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">{l.remise>0?`${l.remise}%`:"—"}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">{l.tva}%</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">{fmt(ligneHT(l))}</td>
                    </tr>
                  ))}
                  {lignes.length > 0 && (
                    <tr className="bg-slate-100 border-t-2 border-slate-300">
                      <td colSpan={7} className="py-2 px-3 text-right text-[9px] text-slate-500 italic">
                        {lignes.length} ligne{lignes.length>1?"s":""}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-slate-900 text-sm">{fmt(ht)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Totaux */}
            <div className="flex justify-end px-6 py-4">
              <div className="w-72 border border-slate-200 rounded-lg overflow-hidden text-[10px]">
                <div className="flex justify-between items-center px-4 py-2.5 border-b border-slate-100">
                  <span className="text-slate-500">Total HT</span>
                  <span className="font-semibold text-slate-800">{fmt(ht)} MAD</span>
                </div>
                {details.length === 0
                  ? <div className="flex justify-between px-4 py-2 text-[9px] text-slate-400"><span>TVA (exonéré)</span><span>0,00 MAD</span></div>
                  : details.map(t => (
                    <div key={t.taux} className="flex justify-between px-4 py-2 text-[9px] text-slate-400 border-b border-slate-50">
                      <span>TVA {t.taux}% / base {fmt(t.base)} MAD</span><span>{fmt(t.montant)} MAD</span>
                    </div>
                  ))
                }
                <div className="flex justify-between items-center px-4 py-3 bg-teal-600 text-white rounded-b-lg">
                  <span className="font-bold tracking-wide">TOTAL TTC</span>
                  <span className="font-black text-base">{fmt(totalTTC)} MAD</span>
                </div>
              </div>
            </div>

            {/* Montant en lettres */}
            <div className="mx-6 mb-4 border border-dashed border-slate-300 rounded-lg px-4 py-3 bg-slate-50 text-[9px] text-slate-500">
              Arrêté à la somme de :<br/>
              <span className="font-semibold text-teal-700 text-[10px]">{montantEnLettres(totalTTC)}</span>
            </div>

            {/* Notes */}
            {header.notes && (
              <div className="mx-6 mb-4 border-l-4 border-teal-500 pl-3 pr-4 py-2.5 bg-teal-50 rounded-r-lg text-[9px] text-teal-800">
                <span className="font-semibold">Notes : </span>{header.notes}
              </div>
            )}

            {/* Conditions */}
            <div className="grid grid-cols-2 gap-4 px-6 pb-4">
              {[
                { title:"Modalités de paiement", items:["30% d'acompte à la signature","70% à la livraison / réception","Règlement par virement ou chèque"] },
                { title:"Délais & livraison",    items:["Délai selon planning convenu","Livraison sur site client incluse","Toute modification fait l'objet d'un avenant"] },
              ].map(({ title, items }) => (
                <div key={title} className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                  <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-2">{title}</p>
                  <ul className="text-[9px] text-slate-500 space-y-1 list-disc list-inside leading-relaxed">
                    {items.map(it => <li key={it}>{it}</li>)}
                  </ul>
                </div>
              ))}
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-2 gap-4 px-6 pb-6">
              {[
                { label: `✍ Bon pour accord — ${header.fournisseur?"Fournisseur":"Client"}`, sub: "Signature & cachet", foot: "Date : ___/___/______" },
                { label: "Cachet & signature DYNIC Sarl", sub: "Établi par", foot: "______________________________" },
              ].map(({ label, sub, foot }) => (
                <div key={label} className="border border-slate-200 rounded-lg p-4 min-h-[80px] bg-white">
                  <p className="text-[8px] font-bold uppercase tracking-widest text-slate-400 mb-1">{label}</p>
                  <p className="text-[8px] text-slate-400 mb-4">{sub}</p>
                  <div className="border-t border-slate-200 pt-2">
                    <p className="text-[8px] text-slate-300">{foot}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Pied légal */}
            <div className="bg-teal-50 border-t-2 border-teal-600 px-6 py-3 text-center text-[8px] text-teal-700 leading-relaxed">
              <span className="text-teal-900 font-semibold">DYNIC Sarl</span> — SARL au capital de 500 000 MAD — Zone Industrielle, Salé, Maroc<br/>
              ICE : 001234567000089 | RC : 56789 Salé | IF : 12345678 | Patente : 12345678 | CNSS : 1234567<br/>
              Tél : +212 537 XXX XXX | Email : contact@dynic.ma | Web : www.dynic.ma
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
