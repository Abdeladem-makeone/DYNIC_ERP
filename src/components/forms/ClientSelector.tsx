import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ChevronsUpDown, Check, Building2, Briefcase, User, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ClientCRM {
  id: string;
  type: string;   // enum: ENTREPRISE | PARTICULIER | PROFESSION_LIBERALE
  nom: string;
  contact?: string;
  email?: string;
  telephone?: string;
  ville?: string;
  statut: string; // enum: PROSPECT | CLIENT | INACTIF
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  ENTREPRISE:          <Building2 size={12} />,
  PROFESSION_LIBERALE: <Briefcase size={12} />,
  PARTICULIER:         <User size={12} />,
};

const STATUT_LABEL: Record<string, string> = {
  CLIENT:   "Client",
  PROSPECT: "Prospect",
  INACTIF:  "Inactif",
};

export function ClientSelector({
  value,
  onChange,
  onSelect,
  placeholder = "Rechercher un client…",
}: {
  value: string;
  onChange: (nom: string) => void;
  onSelect?: (client: { id: string; nom: string }) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  const { data: clients = [] } = useQuery<ClientCRM[]>({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await apiFetch("/api/clients");
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : (json.items ?? json.data ?? []);
    },
  });

  const selected = clients.find(c => c.nom === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring h-10"
        >
          {selected ? (
            <span className="flex items-center gap-2">
              <span className="text-muted-foreground">{TYPE_ICON[selected.type] ?? <Building2 size={12} />}</span>
              <span className="font-medium">{selected.nom}</span>
              {selected.ville && <span className="text-muted-foreground text-xs">· {selected.ville}</span>}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown size={14} className="text-muted-foreground shrink-0 ml-2" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[420px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Nom, ville, type…" />
          <CommandList>
            <CommandEmpty>
              {clients.length === 0 ? "Aucun client dans le CRM." : "Aucun client trouvé."}
            </CommandEmpty>
            {clients.length > 0 && (
              <CommandGroup heading={`${clients.length} client${clients.length > 1 ? "s" : ""}`}>
                {clients.map(c => (
                  <CommandItem
                    key={c.id}
                    value={`${c.nom} ${c.ville ?? ""} ${c.type}`}
                    onSelect={() => {
                      onChange(c.nom);
                      onSelect?.({ id: c.id, nom: c.nom });
                      setOpen(false);
                    }}
                    className="flex items-center gap-3 py-2.5"
                  >
                    <Check size={14} className={value === c.nom ? "opacity-100" : "opacity-0"} />
                    <span className="text-muted-foreground shrink-0">{TYPE_ICON[c.type] ?? <Building2 size={12} />}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{c.nom}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {[c.contact, c.ville, STATUT_LABEL[c.statut] ?? c.statut].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      c.statut === "CLIENT" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
                    }`}>
                      {STATUT_LABEL[c.statut] ?? c.statut}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {value && !clients.find(c => c.nom === value) && (
              <CommandGroup heading="Saisie libre">
                <CommandItem
                  value={`__libre__${value}`}
                  onSelect={() => setOpen(false)}
                  className="flex items-center gap-2 text-sm"
                >
                  <Plus size={13} /> Utiliser «&nbsp;<strong>{value}</strong>&nbsp;»
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
