import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import InventairePhysiquePage from "./InventairePhysiquePage";
import ReapproPage from "./ReapproPage";

type InvTab = "inventaire" | "reappro";

export default function InventaireReapproPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as InvTab | null;
  const valid: InvTab[] = ["inventaire", "reappro"];
  const [tab, setTab] = useState<InvTab>(valid.includes(tabParam!) ? tabParam! : "inventaire");

  const switchTab = (t: InvTab) => {
    setTab(t);
    if (t === "inventaire") setSearchParams({});
    else setSearchParams({ tab: t });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Barre d'onglets */}
      <div className="border-b bg-background px-6 pt-4 shrink-0">
        <div className="flex gap-1">
          {([
            { key: "inventaire", label: "Inventaire physique" },
            { key: "reappro",    label: "Réapprovisionnement" },
          ] as { key: InvTab; label: string }[]).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              className={`px-4 py-2 text-sm font-medium rounded-t-md border-b-2 transition-colors ${
                tab === key
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenu */}
      <div className="flex-1 overflow-auto">
        {tab === "inventaire" && <InventairePhysiquePage />}
        {tab === "reappro"    && <ReapproPage />}
      </div>
    </div>
  );
}
