// Écran de projection d'une partie de jeu en direct : ouvert par le
// formateur dans un nouvel onglet (glissé sur le vidéoprojecteur), il suit la
// partie tout seul — salle d'attente, question et chronomètre, diapositives,
// résultats (en direct pour les questions d'avis), correction, classement,
// podium. Aucune commande ici : tout se pilote depuis le pupitre.
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Maximize2, Minimize2 } from "lucide-react";
import { Stage, CountdownRing, PlayerCloud, PlayerCount, Leaderboard, Podium } from "@/app/components/games/GameKit";
import { SlideView, BigStat, QuestionImage } from "@/app/components/games/GameVisuals";
import { QuestionBody, questionHeadline } from "@/app/components/games/GameQuestionStage";
import { useGameLive, useCountdown } from "@/app/components/games/useGameLive";
import { rankPlayers, typeLabel, isScored, isChoice, isPin } from "@/app/lib/entreprise/companyGames";
import { HUES } from "@/app/components/entreprise/EntrepriseKit";
import { cx } from "@/app/lib/cx";

function useFullscreen() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return { on, toggle };
}

export function GameScreenPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { session, players, answers, offset, loading, missing } = useGameLive(sessionId, { withAnswers: true });
  const fullscreen = useFullscreen();
  const reduce = useReducedMotion();
  const status = session?.status ?? "lobby";
  const msLeft = useCountdown(session?.endsAt ?? null, offset, status === "question");

  useEffect(() => {
    if (session) document.title = `${session.title} · Jeu en direct`;
  }, [session?.title]);

  if (loading) return <Stage><div className="flex-1 flex items-center justify-center text-white/60 text-xl">Chargement…</div></Stage>;
  if (missing || !session) return <Stage><div className="flex-1 flex items-center justify-center text-white/60 text-xl">Cette partie n'existe plus.</div></Stage>;

  const q = session.question;
  const reveal = session.reveal;
  const currentAnswers = answers.filter((a) => a.questionId === session.questionId);
  const ranked = rankPlayers(players);
  const totalMs = session.endsAt && session.startedAt ? new Date(session.endsAt).getTime() - new Date(session.startedAt).getTime() : (q?.timeLimit ?? 20) * 1000;
  const viewKey = `${status}:${status === "question" || status === "reveal" ? session.questionId : ""}`;

  let view;
  if (status === "lobby") {
    view = (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-10 px-8 py-10">
        <div>
          <p className="eyebrow text-white/60 text-base">Jeu en direct</p>
          <h1 className="mt-4 text-5xl xl:text-7xl font-extrabold tracking-[-0.04em] leading-[1.02]">{session.title}</h1>
        </div>
        <ol className="flex flex-wrap justify-center gap-4 text-xl xl:text-2xl text-white/80">
          {["Connectez-vous à votre espace de formation", "Ouvrez la rubrique « Jeux »", "Appuyez sur « Rejoindre »"].map((step, i) => (
            <li key={i} className="flex items-center gap-3 rounded-[10px] border border-white/15 bg-white/[0.05] px-5 py-3">
              <span className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center font-black">{i + 1}</span>{step}
            </li>
          ))}
        </ol>
        <p className="text-white/50 text-lg">{window.location.host}</p>
        <PlayerCount n={players.length} big />
        <div className="max-w-6xl"><PlayerCloud players={players} big /></div>
      </div>
    );
  } else if ((status === "question" || status === "reveal") && q && q.type === "slide") {
    view = <div className="flex-1 flex flex-col justify-center px-8 xl:px-14 py-8"><SlideView q={q} big /></div>;
  } else if ((status === "question" || status === "reveal") && q) {
    const isReveal = status === "reveal" && reveal?.questionId === q.id;
    const headline = questionHeadline(q, currentAnswers);
    // Tuiles (quiz, vrai/faux, sondage) : l'intitulé occupe le centre de
    // l'écran, les tuiles le bas. Autres types : l'intitulé en tête, centré,
    // et les résultats dessous.
    const choice = isChoice(q.type);
    const showImage = !!q.image && !isPin(q.type);
    view = (
      <div className="flex-1 flex flex-col gap-6 px-8 xl:px-14 pt-6 pb-8">
        <div className="flex items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/15 bg-white/[0.07] px-4 py-1.5 text-sm font-bold uppercase tracking-widest text-white/75">
              {typeLabel(q.type)}
            </span>
            <span className="rounded-full border border-white/15 px-4 py-1.5 text-sm font-bold tabular-nums text-white/60">
              {(session.questionIndex ?? 0) + 1} / {session.questionCount}
            </span>
            {q.doublePoints && (
              <span className="rounded-full px-4 py-1.5 text-sm font-black uppercase tracking-widest text-black" style={{ background: `linear-gradient(135deg,${HUES.amber[0]},${HUES.amber[1]})` }}>
                ⚡ Points doubles
              </span>
            )}
          </div>
          <div className="shrink-0 flex items-center gap-5">
            {isReveal
              ? <BigStat big value={headline.value} label={headline.label} />
              : <>
                <span className="text-right leading-tight">
                  <span className="block text-4xl font-black tabular-nums">{currentAnswers.length}<span className="text-white/40"> / {players.length}</span></span>
                  <span className="text-base text-white/60">réponse{currentAnswers.length > 1 ? "s" : ""}</span>
                </span>
                <CountdownRing msLeft={msLeft} totalMs={totalMs} size={110} />
              </>}
          </div>
        </div>

        <div className={cx("flex flex-col items-center text-center gap-6", choice ? "flex-1 justify-center" : "pt-2")}>
          <h1 className={cx("max-w-6xl font-extrabold tracking-[-0.03em] text-balance break-words",
            choice ? "text-5xl xl:text-7xl leading-[1.05]" : "text-4xl xl:text-6xl leading-[1.08]")}>{q.question}</h1>
          {showImage && <QuestionImage src={q.image!} big />}
        </div>

        <div className={choice ? "" : "flex-1 flex flex-col justify-center"}>
          {/* Questions notées : les réponses restent cachées jusqu'à la correction. */}
          <QuestionBody q={q} reveal={isReveal ? reveal : null} answers={currentAnswers} live={!isScored(q.type)} big withImage={false} />
          {isReveal && reveal.explanation && (
            <motion.p initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
              className="mt-6 rounded-[10px] border border-white/20 bg-white/[0.07] px-6 py-4 text-2xl text-white/90">
              💡 {reveal.explanation}
            </motion.p>
          )}
        </div>
      </div>
    );
  } else if (status === "leaderboard") {
    view = (
      <div className="flex-1 flex flex-col items-center gap-10 px-8 py-10">
        <h1 className="text-5xl xl:text-6xl font-extrabold tracking-[-0.04em]">Classement</h1>
        <div className="w-full max-w-4xl"><Leaderboard ranked={ranked} limit={5} big /></div>
      </div>
    );
  } else {
    view = (
      <div className="flex-1 flex flex-col items-center justify-center gap-12 px-8 py-10">
        <div className="text-center">
          <p className="eyebrow text-white/60 text-base">{session.title}</p>
          <h1 className="mt-4 text-5xl xl:text-7xl font-extrabold tracking-[-0.04em]">Podium</h1>
        </div>
        <Podium ranked={ranked} big />
      </div>
    );
  }

  return (
    <Stage active={status === "question"}>
      <header className="flex items-center justify-between gap-4 px-8 xl:px-14 pt-6 text-white/60">
        <span className="font-bold truncate">{session.title}</span>
        <span className="flex items-center gap-5">
          {status !== "lobby" && <PlayerCount n={players.length} />}
          <button type="button" onClick={fullscreen.toggle} className="hover:text-white transition-colors" title={fullscreen.on ? "Quitter le plein écran" : "Plein écran"}>
            {fullscreen.on ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </span>
      </header>
      <AnimatePresence mode="wait">
        <motion.div key={viewKey} className="flex-1 flex flex-col"
          initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -16 }}
          transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
          {view}
        </motion.div>
      </AnimatePresence>
    </Stage>
  );
}
