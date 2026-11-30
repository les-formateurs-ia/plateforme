// État en direct d'une partie : la partie, ses participants et (staff) ses
// réponses, tenus à jour par le temps réel de Supabase. Partagé par le pupitre
// du formateur, l'écran de projection et l'écran de l'élève.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getGameSession, listGamePlayers, listGameAnswers, measureServerOffset, subscribeGameSession,
  type GameSession, type GamePlayer, type GameAnswer,
} from "@/app/lib/entreprise/companyGames";

const upsert = <T extends { id: string }>(list: T[], item: T) => {
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) return [...list, item];
  const next = [...list];
  next[i] = item;
  return next;
};

export function useGameLive(sessionId: string | undefined, { withAnswers = false }: { withAnswers?: boolean } = {}) {
  const [session, setSession] = useState<GameSession | null>(null);
  const [players, setPlayers] = useState<GamePlayer[]>([]);
  const [answers, setAnswers] = useState<GameAnswer[]>([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (!sessionId) return;
    try {
      const [s, ps, as] = await Promise.all([
        getGameSession(sessionId),
        listGamePlayers(sessionId),
        withAnswers ? listGameAnswers(sessionId) : Promise.resolve(null),
      ]);
      if (!alive.current) return;
      setSession(s);
      setMissing(!s);
      setPlayers(ps);
      if (as) setAnswers(as);
    } catch (err) {
      console.error(err);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [sessionId, withAnswers]);

  const refreshPlayers = useCallback(async () => {
    if (!sessionId) return;
    try {
      const ps = await listGamePlayers(sessionId);
      if (alive.current) setPlayers(ps);
    } catch (err) { console.error(err); }
  }, [sessionId]);

  useEffect(() => {
    alive.current = true;
    if (!sessionId) return;
    setLoading(true);
    void refresh();
    void measureServerOffset().then((o) => { if (alive.current) setOffset(o); });
    const unsubscribe = subscribeGameSession(sessionId, {
      onSession: (s) => setSession(s),
      onSessionDeleted: () => { setSession(null); setMissing(true); },
      onPlayer: (p) => setPlayers((list) => upsert(list, p)),
      onPlayersChanged: () => void refreshPlayers(),
      onAnswer: withAnswers ? (a) => setAnswers((list) => upsert(list, a)) : undefined,
      onReconnect: () => void refresh(),
    });
    // Onglet revenu au premier plan (téléphone mis en veille…) : relire l'état.
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive.current = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sessionId, withAnswers, refresh, refreshPlayers]);

  return { session, setSession, players, answers, offset, loading, missing, refresh };
}

// Millisecondes restantes avant la fin de la question, à l'heure du serveur.
export function useCountdown(endsAt: string | null, offset: number, running: boolean): number {
  const compute = () => (endsAt ? Math.max(0, new Date(endsAt).getTime() - (Date.now() + offset)) : 0);
  const [left, setLeft] = useState(compute);
  useEffect(() => {
    setLeft(compute());
    if (!running || !endsAt) return;
    const id = window.setInterval(() => setLeft(compute()), 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, offset, running]);
  return left;
}
