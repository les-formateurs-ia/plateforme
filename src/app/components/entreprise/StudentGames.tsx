// Rubrique "Jeux" de l'espace collaborateur : la partie lancée par le
// formateur apparaît d'elle-même (temps réel), avec le bouton pour la
// rejoindre ; en dessous, les parties déjà jouées et la place obtenue.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, Gamepad2, Trophy } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { EmptyState, ItemCard, ItemList, KitHeading, Pill, Loading } from "@/app/components/entreprise/EntrepriseKit";
import { StagePanel, formatPoints, ordinal } from "@/app/components/games/GameKit";
import {
  listCompanyGameSessions, listMyGameResults, subscribeCompanyGameSessions, isSessionLive, type GameSession,
} from "@/app/lib/entreprise/companyGames";

export const gamePlayPath = (sessionId: string) => `/jeux/${sessionId}`;

// Parties de l'entreprise, tenues à jour en direct.
export function useCompanyGameSessions(companyId: string) {
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = () => listCompanyGameSessions(companyId, 20)
      .then((s) => { if (alive) setSessions(s); })
      .catch((err) => console.error(err))
      .finally(() => { if (alive) setLoading(false); });
    void load();
    const unsubscribe = subscribeCompanyGameSessions(companyId, () => void load());
    return () => { alive = false; unsubscribe(); };
  }, [companyId]);
  return { sessions, live: sessions.filter(isSessionLive), loading };
}

// Bandeau "partie en cours" : en tête de l'accueil et de la rubrique.
export function LiveGameBanner({ session, onJoin, preview }: { session: GameSession; onJoin: () => void; preview?: boolean }) {
  return (
    <StagePanel className="fade-up">
      <div className="p-5 sm:p-7 flex flex-wrap items-center gap-5">
        <div className="flex-1 min-w-[200px]">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest" style={{ color: "#6adeb1" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#6adeb1" }} />Partie en direct
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-[-0.02em]">{session.title}</p>
          <p className="mt-1 text-sm text-white/60">{session.status === "lobby" ? "Ton formateur attend les participants." : "La partie a commencé : tu peux encore la rejoindre."}</p>
        </div>
        <button type="button" onClick={onJoin}
          className="sweep inline-flex items-center gap-2.5 min-h-[50px] px-6 rounded-[2px] bg-white text-black text-base font-semibold">
          {preview ? "Voir la partie" : "Rejoindre"}<ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </StagePanel>
  );
}

export function StudentGames({ companyId, profileId, preview }: { companyId: string; profileId: string; preview?: boolean }) {
  const th = useTh();
  const navigate = useNavigate();
  const { sessions, live, loading } = useCompanyGameSessions(companyId);
  const [results, setResults] = useState<Map<string, { score: number; rank: number; total: number }>>(new Map());

  useEffect(() => {
    if (preview) return;
    listMyGameResults(profileId)
      .then((rows) => setResults(new Map(rows.map((r) => [r.sessionId, r]))))
      .catch((err) => console.error(err));
  }, [profileId, preview, sessions.length]);

  const played = sessions.filter((s) => !isSessionLive(s) && results.has(s.id));

  if (loading) return <Loading />;

  return (
    <div className="space-y-8">
      {live.length ? (
        <div className="space-y-3">
          {live.map((s) => <LiveGameBanner key={s.id} session={s} preview={preview} onJoin={() => navigate(gamePlayPath(s.id))} />)}
        </div>
      ) : (
        <EmptyState Icon={Gamepad2} title="Aucune partie en cours"
          hint="Pendant la formation, ton formateur lancera ici des quiz en direct. Garde cette page ouverte : la partie apparaîtra toute seule." />
      )}

      {played.length > 0 && (
        <section className="space-y-3">
          <KitHeading>Mes parties</KitHeading>
          <ItemList>
            {played.map((s, i) => {
              const r = results.get(s.id)!;
              return (
                <ItemCard key={s.id} index={i} Icon={Trophy} title={s.title}
                  subtitle={new Date(s.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                  pills={<>
                    {r.rank > 0 && <Pill tone={r.rank <= 3 ? "done" : "hue"}>{ordinal(r.rank)} sur {r.total}</Pill>}
                    <Pill tone="muted">{formatPoints(r.score)} pts</Pill>
                  </>} />
              );
            })}
          </ItemList>
        </section>
      )}
      {!played.length && !live.length && (
        <p className="text-sm text-center" style={{ color: th.fg3 }}>Tes résultats aux quiz live s'afficheront ici.</p>
      )}
    </div>
  );
}
