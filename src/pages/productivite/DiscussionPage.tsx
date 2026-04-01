import { useState, useRef, useEffect } from "react";
import { Send, Paperclip, Hash, Users, Search, MoreVertical, Smile, Phone, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

const channels = [
  { nom: "général", unread: 2 },
  { nom: "production", unread: 0 },
  { nom: "commercial", unread: 5 },
  { nom: "design", unread: 1 },
  { nom: "direction", unread: 0 },
];

const messages = [
  { auteur: "Rachid Amrani", heure: "09:15", texte: "Bonjour à tous ! Le client Maroc Telecom a validé la maquette v3 des panneaux LED. On peut lancer la production.", avatar: "RA" },
  { auteur: "Nadia Hakimi", heure: "09:22", texte: "Super nouvelle ! J'envoie le BAT à l'atelier tout de suite. @Omar tu peux préparer les matériaux ?", avatar: "NH" },
  { auteur: "Omar Benchekroun", heure: "09:30", texte: "C'est noté. On a suffisamment de stock en vinyle et LEDs. Par contre il faut commander des profilés alu, on est juste.", avatar: "OB" },
  { auteur: "Samira El Idrissi", heure: "09:45", texte: "Je lance le BC chez AluMaroc. Livraison prévue sous 5 jours. Ça devrait coller avec le planning.", avatar: "SE" },
  { auteur: "Rachid Amrani", heure: "10:02", texte: "Parfait. N'oubliez pas qu'on a la réunion de suivi à 16h avec l'équipe OCP pour le stand salon. Salle de conf ou visio ?", avatar: "RA" },
  { auteur: "Hanane Chraibi", heure: "10:10", texte: "Visio serait mieux, Fatima de OCP est à Jorf Lasfar cette semaine.", avatar: "HC" },
];

export default function DiscussionPage() {
  const [activeChannel, setActiveChannel] = useState("général");
  const [newMessage, setNewMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeChannel]);

  const handleSend = () => {
    if (!newMessage.trim()) return;
    setNewMessage("");
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-0 bg-card rounded-xl border overflow-hidden shadow-sm">
      {/* Channels */}
      <div className="w-64 border-r bg-muted/30 flex flex-col">
        <div className="p-4 border-b">
          <h2 className="font-semibold text-foreground text-sm">Canaux</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {channels.map((c) => (
            <button
              key={c.nom}
              onClick={() => setActiveChannel(c.nom)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${activeChannel === c.nom ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted text-foreground"
                }`}
            >
              <span className="flex items-center gap-2"><Hash size={14} className="text-muted-foreground" />{c.nom}</span>
              {c.unread > 0 && <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold">{c.unread}</span>}
            </button>
          ))}
        </div>
        <div className="p-3 border-t">
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-background/50 p-2 rounded-md">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <Users size={14} />
            14 membres en ligne
          </div>
        </div>
      </div>

      {/* Chat */}
      <div className="flex-1 flex flex-col">
        <div className="px-5 py-3 border-b flex items-center justify-between bg-background/50 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Hash size={18} className="text-muted-foreground" />
            <span className="font-bold text-foreground">#{activeChannel}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8"><Phone size={16} /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8"><Video size={16} /></Button>
            <div className="w-px h-4 bg-border mx-1" />
            <Button variant="ghost" size="icon" className="h-8 w-8"><Search size={16} /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical size={16} /></Button>
          </div>
        </div>
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6 scroll-smooth">
          {messages.map((m, i) => (
            <div key={i} className="flex items-start gap-3 group">
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 border border-primary/20 shadow-sm">
                {m.avatar}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">{m.auteur}</span>
                  <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">{m.heure}</span>
                </div>
                <p className="text-sm text-foreground/80 mt-1 leading-relaxed bg-muted/30 p-2 rounded-r-lg rounded-bl-lg">
                  {m.texte}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="p-4 border-t bg-background">
          <div className="flex items-center gap-2 bg-muted/50 rounded-xl px-4 py-2 focus-within:ring-1 ring-primary/20 transition-all">
            <button className="p-2 hover:bg-background rounded-full transition-colors"><Paperclip size={18} className="text-muted-foreground" /></button>
            <input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={`Message #${activeChannel}...`}
              className="flex-1 bg-transparent py-2 text-sm outline-none text-foreground placeholder:text-muted-foreground"
            />
            <button className="p-2 hover:bg-background rounded-full transition-colors"><Smile size={18} className="text-muted-foreground" /></button>
            <button
              onClick={handleSend}
              disabled={!newMessage.trim()}
              className="p-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-all shadow-sm"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
