import { FileText, Image, File, Download } from "lucide-react";

const documents = [
  { nom: "Contrat_MarocTelecom_2026.pdf", type: "Contrat", taille: "2.4 MB", modifie: "28/03/2026", auteur: "Admin DYNIC" },
  { nom: "Devis_OCP_Stand_v3.pdf", type: "Devis", taille: "1.1 MB", modifie: "25/03/2026", auteur: "Rachid Amrani" },
  { nom: "Maquette_Inwi_PLV.png", type: "Maquette", taille: "8.7 MB", modifie: "24/03/2026", auteur: "Nadia Hakimi" },
  { nom: "BOM_Panneaux_LED_v2.xlsx", type: "Production", taille: "340 KB", modifie: "22/03/2026", auteur: "Omar Benchekroun" },
  { nom: "Facture_PrintSupply_Mars.pdf", type: "Facture", taille: "520 KB", modifie: "20/03/2026", auteur: "Samira El Idrissi" },
  { nom: "Cahier_Charges_RAM.docx", type: "Cahier des charges", taille: "1.8 MB", modifie: "18/03/2026", auteur: "Admin DYNIC" },
];

const iconMap: Record<string, typeof FileText> = { Contrat: FileText, Devis: FileText, Maquette: Image, Production: File, Facture: FileText, "Cahier des charges": File };

export default function DocumentsPage() {
  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Gestion des documents</h1>
        <button className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">+ Importer</button>
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Nom</th><th>Type</th><th>Taille</th><th>Modifié</th><th>Auteur</th><th></th></tr></thead>
          <tbody>
            {documents.map((d) => {
              const Icon = iconMap[d.type] || File;
              return (
                <tr key={d.nom}>
                  <td className="flex items-center gap-2 font-medium text-foreground"><Icon size={16} className="text-primary" />{d.nom}</td>
                  <td><span className="badge-primary">{d.type}</span></td>
                  <td className="text-muted-foreground">{d.taille}</td>
                  <td className="text-muted-foreground">{d.modifie}</td>
                  <td>{d.auteur}</td>
                  <td><button className="p-1 hover:bg-muted rounded"><Download size={14} className="text-muted-foreground" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
