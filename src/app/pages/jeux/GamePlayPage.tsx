// Écran du collaborateur pendant une partie de jeu en direct (téléphone ou
// ordinateur) : il rejoint la partie à l'ouverture, répond aux questions en
// direct (tuile, texte, curseur, épingle, ordre… selon le type), suit les
// diapositives et découvre son résultat et sa place à chaque correction.
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { X, Check, Clock, Hourglass, Flame, Heart } from "lucide-react";
import { useAuth } from "@/app/state/auth-context";
import { Stage, OptionTile, CountdownRing, PlayerCount, Leaderboard, Podium, formatPoints, ordinal, OPTION_LETTERS } from "@/app/components/games/GameKit";
import { SlideView, PinImage, OrderList, QuestionImage } from "@/app/components/games/GameVisuals";
import { AnswerInput } from "@/app/components/games/GameAnswerInput";
import { useGameLive, useCountdown } from "@/app/components/games/useGameLive";
import { HUES } from "@/app/components/entreprise/EntrepriseKit";
import { burst } from "@/app/lib/particles/burst";
import {
  joinGameSession, submitGameAnswer, listGameAnswers, rankPlayers, gameErrorMessage, describeAnswer, typeLabel, isScored, isChoice, isPin, formatNumber,
  type GameAnswer, type AnswerValue, type PublicQuestion, type GameReveal,
} from "@/app/lib/entreprise/companyGames";

// La bonne réponse, montrée à qui s'est trompé (ou n'a pas répondu).
function CorrectAnswer({ q, reveal, mine }: { q: PublicQuestion | null; reveal: GameReveal; mine: AnswerValue | null }) {
  const label = (text: string) => <p className="text-sm text-white/50">{text}</p>;
  const yours = q && mine && <p className="mt-2 text-sm text-white/55">Ta réponse : {describeAnswer(q, mine)}</p>;
  switch (reveal.type) {
    case "type_answer":
      return <div className="text-white/80">{label(reveal.accepted.length > 1 ? "Réponses acceptées :" : "La bonne réponse :")}<p className="font-bold text-lg">{reveal.accepted.join(" · ")}</p>{yours}</div>;
    case "slider":
      return (
        <div className="text-white/80">
          {label("La bonne réponse :")}
          <p className="font-bold text-lg">
            {reveal.value === null ? "—" : formatNumber(reveal.value)}{q?.slider?.unit ? ` ${q.slider.unit}` : ""}
            {reveal.tolerance > 0 && <span className="text-white/55 font-semibold"> (± {formatNumber(reveal.tolerance)})</span>}
          </p>
          {yours}
        </div>
      );
    case "pin_answer":
      return q?.image ? (
        <div className="w-full max-w-md space-y-2">
          {label("La bonne zone :")}
          <PinImage src={q.image} zone={reveal.zone} pins={mine?.x !== undefined && mine?.y !== undefined ? [{ x: mine.x, y: mine.y, tone: "me" }] : []} maxHeight="34vh" />
        </div>
      ) : null;
    case "puzzle":
      return <div className="w-full max-w-md space-y-2">{label("Le bon ordre :")}<OrderList items={reveal.order} /></div>;
    default: {
      const lines = reveal.correct.map((i) => `${OPTION_LETTERS[i]} · ${q?.options[i] ?? ""}`);
      return <div className="text-white/75">{label(lines.length > 1 ? "Les bonnes réponses :" : "La bonne réponse :")}{lines.map((l) => <p key={l} className="font-bold text-lg">{l}</p>)}</div>;
    }
  }
}

export function GamePlayPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { user, companyId } = useAuth();
  const { sessionId } = useParams<{ sessionId: string }>();
  const { session, players, offset, loading, missing } = useGameLive(sessionId);
  // Le staff qui ouvre cette page (aperçu) regarde sans jouer.
  const spectator = !companyId;

  const [joinError, setJoinError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [myAnswers, setMyAnswers] = useState<GameAnswer[]>([]);
  const [picked, setPicked] = useState<{ questionId: string; answer: AnswerValue } | null>(null);
  const [sending, setSending] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const status = session?.status ?? "lobby";
  const msLeft = useCountdown(session?.endsAt ?? null, offset, status === "question");
  const ended = status === "ended";

  // Inscription à l'ouverture (et après une reconnexion si elle avait échoué).
  useEffect(() => {
    if (!session || spectator || joined || ended) return;
    joinGameSession(session.id)
      .then(() => { setJoined(true); setJoinError(null); })
      .catch((err) => setJoinError(gameErrorMessage(err, "Impossible de rejoindre la partie.")));
  }, [session?.id, spectator, joined, ended]);

  // Ses propres réponses (RLS) : relues à chaque correction.
  useEffect(() => {
    if (!sessionId || spectator || status === "question" || status === "lobby") return;
    listGameAnswers(sessionId).then(setMyAnswers).catch((err) => console.error(err));
  }, [sessionId, spectator, status, session?.questionId]);

  const me = user ? players.find((p) => p.profileId === user.id) : undefined;
  // Pendant la question, le score affiché reste celui de la dernière
  // correction : il ne doit pas trahir la réponse avant l'heure.
  const shownScore = useRef(0);
  if (status !== "question" && me) shownScore.current = me.score;
  const ranked = rankPlayers(players);
  const myRank = me ? ranked.find((p) => p.id === me.id)?.rank : undefined;
  const q = session?.question ?? null;
  const reveal = session?.reveal ?? null;
  const answeredNow = picked && picked.questionId === session?.questionId ? picked : null;
  const revealAnswer = reveal ? myAnswers.find((a) => a.questionId === reveal.questionId) : undefined;

  // Bonne réponse : gerbe de particules sur le résultat.
  useEffect(() => {
    if (status === "reveal" && revealAnswer?.isCorrect && resultRef.current) {
      burst(resultRef.current);
      navigator.vibrate?.(60);
    }
  }, [status, revealAnswer?.id]);

  const answer = async (value: AnswerValue) => {
    if (!session || !q || sending || answeredNow || spectator) return;
    setPicked({ questionId: q.id, answer: value });
    setSending(true);
    navigator.vibrate?.(20);
    try {
      await submitGameAnswer(session.id, q.id, value);
    } catch (err) {
      const message = gameErrorMessage(err, "Réponse non enregistrée.");
      if (!/déjà répondu/i.test(message)) setPicked(null);
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  const leave = () => navigate("/dashboard?section=games");

  if (loading) return <Stage><div className="flex-1 flex items-center justify-center text-white/60">Chargement…</div></Stage>;
  if (missing || !session) {
    return (
      <Stage>
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center">
          <p className="text-xl font-bold">Cette partie n'existe plus.</p>
          <button type="button" onClick={leave} className="sweep min-h-11 px-6 rounded-[2px] bg-white text-black font-semibold">Retour à mon espace</button>
        </div>
      </Stage>
    );
  }

  const viewKey = `${status}:${session.questionId ?? ""}:${answeredNow ? "a" : ""}:${status === "question" && msLeft === 0 ? "t" : ""}`;
  let view;

  if (joinError && !joined) {
    view = (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-xl font-bold">{joinError}</p>
        <button type="button" onClick={leave} className="sweep min-h-11 px-6 rounded-[2px] bg-white text-black font-semibold">Retour à mon espace</button>
      </div>
    );
  } else if (status === "lobby") {
    view = (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center">
        <p className="eyebrow text-white/60">{spectator ? "Aperçu" : "Tu es dans la partie !"}</p>
        {me && <span className="rounded-[4px] px-5 py-2.5 text-2xl font-extrabold text-black" style={{ background: `linear-gradient(135deg,${HUES.violet[0]},${HUES.teal[0]})` }}>{me.displayName}</span>}
        <p className="text-white/70 max-w-sm">Regarde l'écran du formateur : la partie va commencer. Aux questions notées, les plus rapides marquent le plus de points.</p>
        <PlayerCount n={players.length} />
      </div>
    );
  } else if (status === "question" && q && q.type === "slide") {
    view = (
      <div className="flex-1 flex flex-col justify-center gap-4 p-4 sm:p-6">
        <SlideView q={q} />
      </div>
    );
  } else if (status === "question" && q) {
    if (answeredNow) {
      const mine = answeredNow.answer;
      view = (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center">
          <Hourglass className="w-12 h-12 text-white/70 animate-pulse" />
          <p className="text-2xl font-extrabold">Réponse envoyée !</p>
          <div className="w-full max-w-sm">
            {isChoice(q.type) && mine.option !== undefined
              ? <OptionTile index={mine.option} label={q.options[mine.option] ?? ""} state="selected" />
              : isPin(q.type) && q.image && mine.x !== undefined && mine.y !== undefined
              ? <PinImage src={q.image} pins={[{ x: mine.x, y: mine.y, tone: "me" }]} maxHeight="34vh" />
              : <p className="rounded-[10px] border border-white/20 bg-white/[0.07] px-5 py-4 text-lg font-bold break-words">{describeAnswer(q, mine)}</p>}
          </div>
          <p className="text-white/60">{isScored(q.type) ? "Résultat à la correction…" : "Regarde l'écran : les réponses de la salle s'y affichent."}</p>
        </div>
      );
    } else if (msLeft === 0) {
      view = (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
          <Clock className="w-12 h-12 text-white/70" />
          <p className="text-2xl font-extrabold">Temps écoulé</p>
          <p className="text-white/60">Prépare-toi pour la suite !</p>
        </div>
      );
    } else {
      view = (
        <div className="flex-1 flex flex-col gap-5 p-4 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex-1 min-w-0">
              <p className="eyebrow text-white/60">{typeLabel(q.type)} · {(session.questionIndex ?? 0) + 1} / {session.questionCount}{q.doublePoints && " · ⚡ ×2"}</p>
              <h1 className="mt-2 text-xl sm:text-2xl font-extrabold leading-snug">{q.question}</h1>
            </div>
            <CountdownRing msLeft={msLeft} totalMs={session.endsAt && session.startedAt ? new Date(session.endsAt).getTime() - new Date(session.startedAt).getTime() : q.timeLimit * 1000} size={64} />
          </div>
          {q.image && !isPin(q.type) && <QuestionImage src={q.image} />}
          <div className="mt-auto pb-2">
            <AnswerInput key={q.id} q={q} onSubmit={(value) => void answer(value)} disabled={sending} spectator={spectator} />
            {spectator && <p className="mt-4 text-center text-sm text-white/50">Aperçu : seuls les collaborateurs peuvent répondre.</p>}
          </div>
        </div>
      );
    }
  } else if (status === "reveal" && reveal && !isScored(reveal.type)) {
    // Question d'avis : pas de bonne réponse, on remercie et on renvoie à l'écran.
    view = (
      <div className="flex-1 flex flex-col items-center justify-center gap-5 p-8 text-center">
        <div className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{ background: revealAnswer ? `linear-gradient(135deg,${HUES.violet[0]},${HUES.teal[0]})` : "rgba(255,255,255,0.12)" }}>
          {revealAnswer ? <Heart className="w-11 h-11 text-black" strokeWidth={2.5} /> : <Clock className="w-10 h-10 text-white/70" />}
        </div>
        <p className="text-3xl font-extrabold">{spectator ? "Réponses closes" : revealAnswer ? "Merci pour ta réponse !" : "Pas de réponse"}</p>
        {revealAnswer && q && <p className="max-w-md text-lg text-white/80 break-words">{describeAnswer(q, revealAnswer.value)}</p>}
        <p className="text-white/55">Regarde l'écran pour découvrir les réponses de la salle.</p>
        {reveal.explanation && <p className="max-w-md rounded-[10px] border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white/85">💡 {reveal.explanation}</p>}
      </div>
    );
  } else if (status === "reveal" && reveal) {
    const good = revealAnswer?.isCorrect;
    view = (
      <div className="flex-1 flex flex-col items-center justify-center gap-5 p-8 text-center">
        <div ref={resultRef} className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{ background: good ? `linear-gradient(135deg,${HUES.teal[0]},${HUES.teal[1]})` : revealAnswer ? `linear-gradient(135deg,${HUES.peach[0]},${HUES.peach[1]})` : "rgba(255,255,255,0.12)" }}>
          {good ? <Check className="w-12 h-12 text-black" strokeWidth={3} /> : revealAnswer ? <X className="w-12 h-12 text-black" strokeWidth={3} /> : <Clock className="w-10 h-10 text-white/70" />}
        </div>
        <p className="text-3xl font-extrabold">{spectator ? "Correction" : good ? "Bonne réponse !" : revealAnswer ? "Raté !" : "Pas de réponse"}</p>
        {good && <p className="text-4xl font-black tabular-nums">+{formatPoints(revealAnswer?.points ?? 0)}</p>}
        {good && me && me.streak >= 2 && <p className="inline-flex items-center gap-1.5 font-bold" style={{ color: HUES.amber[0] }}><Flame className="w-5 h-5" />Série de {me.streak} bonnes réponses</p>}
        {!good && <CorrectAnswer q={q} reveal={reveal} mine={revealAnswer?.value ?? null} />}
        {reveal.explanation && <p className="max-w-md rounded-[10px] border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white/85">💡 {reveal.explanation}</p>}
        {me && myRank && <p className="text-white/60">{formatPoints(me.score)} pts · {ordinal(myRank)} sur {ranked.length}</p>}
      </div>
    );
  } else if (status === "leaderboard" || ended) {
    view = (
      <div className="flex-1 flex flex-col items-center gap-8 p-6 sm:p-8">
        <div className="text-center">
          <p className="eyebrow text-white/60">{ended ? "Partie terminée" : "Classement"}</p>
          {me && myRank ? <>
            <p className="mt-3 text-5xl font-black">{ordinal(myRank)}<span className="text-white/45 text-2xl"> / {ranked.length}</span></p>
            <p className="mt-1 text-xl font-bold tabular-nums text-white/80">{formatPoints(me.score)} pts · {me.correctCount} bonne{me.correctCount > 1 ? "s" : ""} réponse{me.correctCount > 1 ? "s" : ""}</p>
          </> : <p className="mt-3 text-2xl font-extrabold">{session.title}</p>}
        </div>
        {ended ? <Podium ranked={ranked} /> : <div className="w-full max-w-md"><Leaderboard ranked={ranked} limit={3} highlightProfileId={user?.id} /></div>}
        {ended && <button type="button" onClick={leave} className="sweep min-h-11 px-6 rounded-[2px] bg-white text-black font-semibold">Retour à mon espace</button>}
      </div>
    );
  } else {
    view = <div className="flex-1 flex items-center justify-center text-white/60">En attente du formateur…</div>;
  }

  return (
    <Stage active={status === "question" && !answeredNow}>
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-4">
        <button type="button" onClick={leave} className="w-9 h-9 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors" title="Quitter">
          <X className="w-5 h-5" />
        </button>
        <span className="flex-1 min-w-0 truncate text-sm font-bold text-white/60 text-center">{session.title}</span>
        <span className="min-w-9 text-right text-sm font-black tabular-nums">{me ? `${formatPoints(shownScore.current)} pts` : ""}</span>
      </header>
      <AnimatePresence mode="wait">
        <motion.div key={viewKey} className="flex-1 flex flex-col"
          initial={reduce ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={reduce ? undefined : { opacity: 0 }}
          transition={{ duration: 0.25 }}>
          {view}
        </motion.div>
      </AnimatePresence>
    </Stage>
  );
}
