import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { useConfirm } from "@/components/ConfirmDialog";
import { Paperclip, Upload, Trash2, Download, FileText } from "lucide-react";

interface FichierAPI {
  id: string;
  nom: string;
  url: string;
  mimeType: string | null;
  taille: number | null;
  createdAt: string;
}

const MAX_BYTES = 5 * 1024 * 1024;

const readAsDataURL = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

const humanSize = (n: number | null) => {
  if (!n) return "";
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1)} Mo`;
};

/**
 * Zone « Pièces jointes » polymorphique (M12).
 * `<FichiersJointes entityType="Facture" entityId={id} />`
 */
export function FichiersJointes({
  entityType,
  entityId,
  titre = "Pièces jointes",
}: {
  entityType: string;
  entityId: string;
  titre?: string;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const key = ["fichiers", entityType, entityId];
  const { data: fichiers = [] } = useQuery<FichierAPI[]>({
    queryKey: key,
    queryFn: () => apiGet(`/api/fichiers?entityType=${entityType}&entityId=${entityId}`),
    enabled: !!entityId,
  });

  const uploadMut = useMutation({
    mutationFn: (body: object) => apiPost("/api/fichiers", body),
    onSuccess: () => { toast.success("Pièce jointe ajoutée"); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/fichiers/${id}`),
    onSuccess: () => { toast.success("Pièce jointe supprimée"); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) { toast.error("Fichier trop volumineux (max 5 Mo)"); return; }
    setBusy(true);
    try {
      const data = await readAsDataURL(file);
      await uploadMut.mutateAsync({ nom: file.name, entityType, entityId, data });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Paperclip size={14} /> {titre}
          {fichiers.length > 0 && (
            <span className="text-xs text-muted-foreground font-normal">({fichiers.length})</span>
          )}
        </h3>
        <input ref={inputRef} type="file" className="hidden" onChange={onPick}
          accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.csv,.txt,.xlsx,.docx,.doc,.xls" />
        <Button size="sm" variant="outline" className="gap-1.5"
          onClick={() => inputRef.current?.click()} disabled={busy || uploadMut.isPending}>
          <Upload size={13} /> Ajouter
        </Button>
      </div>

      {fichiers.length === 0 ? (
        <p className="text-xs text-muted-foreground">Aucune pièce jointe.</p>
      ) : (
        <ul className="space-y-1.5">
          {fichiers.map((f) => (
            <li key={f.id} className="flex items-center gap-2 text-sm rounded-md border bg-background px-2.5 py-1.5">
              <FileText size={14} className="text-muted-foreground shrink-0" />
              <span className="truncate flex-1" title={f.nom}>{f.nom}</span>
              <span className="text-xs text-muted-foreground shrink-0">{humanSize(f.taille)}</span>
              <a href={f.url} download={f.nom} title="Télécharger"
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                <Download size={13} />
              </a>
              <button onClick={async () => { if (await confirm({ title: `Supprimer « ${f.nom} » ?`, confirmText: "Supprimer", destructive: true })) deleteMut.mutate(f.id); }}
                title="Supprimer"
                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
