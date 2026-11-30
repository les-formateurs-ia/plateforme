// Copier un jeu en direct dans une ou plusieurs entreprises (y compris la
// sienne, pour le dupliquer) : chaque copie est un jeu indépendant, que l'on
// peut modifier ou supprimer sans toucher à l'original.
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Search, Building2 } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { useAuth } from "@/app/state/auth-context";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import { DialogHero, HueButton, GhostButton, Loading, ErrorText } from "@/app/components/entreprise/EntrepriseKit";
import { listCompanies, type CompanyRow } from "@/app/lib/entreprise/companies";
import { copyCompanyGame, gameErrorMessage, type CompanyGame } from "@/app/lib/entreprise/companyGames";

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CopyGameDialog({ game, onClose, onCopied }: {
  game: CompanyGame | null; onClose: () => void; onCopied: (companyIds: string[]) => void;
}) {
  const th = useTh();
  const { user } = useAuth();
  const [companies, setCompanies] = useState<CompanyRow[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!game) return;
    setSelected(new Set());
    setQuery("");
    setError(null);
    if (!companies) listCompanies().then(setCompanies).catch((err) => { console.error(err); setError("Impossible de charger les entreprises."); setCompanies([]); });
  }, [game?.id]);

  // L'entreprise du jeu en tête, puis les autres par ordre alphabétique.
  const sorted = useMemo(() => {
    if (!companies || !game) return [];
    return [...companies].sort((a, b) =>
      a.id === game.companyId ? -1 : b.id === game.companyId ? 1 : a.name.localeCompare(b.name, "fr"));
  }, [companies, game?.companyId]);
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return q ? sorted.filter((c) => normalize(c.name).includes(q) || normalize(c.city ?? "").includes(q)) : sorted;
  }, [sorted, query]);

  const toggle = (id: string) => setSelected((cur) => {
    const next = new Set(cur);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));
  const toggleVisible = () => setSelected((cur) => {
    const next = new Set(cur);
    for (const c of visible) { if (allVisibleSelected) next.delete(c.id); else next.add(c.id); }
    return next;
  });

  const handleCopy = async () => {
    if (!game || !user || !selected.size || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ids = [...selected];
      const n = await copyCompanyGame(game, ids, user.id);
      toast.success(n > 1 ? `Jeu copié dans ${n} entreprises.` : ids[0] === game.companyId ? "Jeu dupliqué." : "Jeu copié.");
      onCopied(ids);
      onClose();
    } catch (err) {
      setError(gameErrorMessage(err, "Impossible de copier ce jeu."));
    } finally {
      setSaving(false);
    }
  };

  const n = selected.size;
  return (
    <Dialog open={!!game} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-xl max-h-[88vh] flex flex-col">
        <DialogHero Icon={Copy} title={`Copier « ${game?.title ?? ""} »`}
          desc="Choisissez une ou plusieurs entreprises. Chaque copie est un jeu indépendant : la modifier ou la supprimer ne change rien à l'original, et inversement." />

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: th.fg3 }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une entreprise…"
            className="w-full rounded-[4px] pl-9 pr-3 py-2.5 text-sm g-input" />
        </div>

        {companies === null ? <Loading /> : (
          <div className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1 space-y-1.5 max-h-[46vh]">
            {visible.length > 1 && (
              <button type="button" onClick={toggleVisible} className="text-xs font-semibold hover:opacity-70 mb-1" style={{ color: th.fg2 }}>
                {allVisibleSelected ? "Tout désélectionner" : query.trim() ? "Sélectionner les résultats" : "Tout sélectionner"}
              </button>
            )}
            {visible.map((c) => {
              const checked = selected.has(c.id);
              const own = c.id === game?.companyId;
              return (
                <label key={c.id} className="flex items-center gap-3 rounded-[6px] px-3 py-2.5 cursor-pointer transition-colors"
                  style={{ border: `1px solid ${checked ? th.ink : th.sep}`, background: th.card }}>
                  <input type="checkbox" checked={checked} onChange={() => toggle(c.id)} className="w-4 h-4 shrink-0" style={{ accentColor: th.ink }} />
                  <Building2 className="w-4 h-4 shrink-0" style={{ color: th.fg3 }} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold truncate" style={{ color: th.fg }}>{c.name}</span>
                    {(own || c.city) && (
                      <span className="block text-xs truncate" style={{ color: th.fg3 }}>
                        {own ? "Cette entreprise : le jeu sera dupliqué ici" : c.city}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
            {!visible.length && <p className="text-sm py-4 text-center" style={{ color: th.fg3 }}>Aucune entreprise ne correspond.</p>}
          </div>
        )}

        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex items-center justify-end gap-2 pt-1">
          <GhostButton onClick={onClose} disabled={saving}>Annuler</GhostButton>
          <HueButton Icon={Copy} onClick={() => void handleCopy()} disabled={!n || saving}>
            {saving ? "Copie…" : n > 1 ? `Copier dans ${n} entreprises` : "Copier"}
          </HueButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
