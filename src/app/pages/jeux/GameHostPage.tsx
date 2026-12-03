// Pupitre du formateur pendant une partie de jeu en direct : il lance les
// questions (et diapositives), corrige, affiche le classement, et adapte le jeu en direct
// (ajouter, modifier, réordonner ou sauter une question à venir, donner du
// temps, retirer un participant). L'écran projeté (GameScreenPage) s'ouvre
// dans un nouvel onglet et suit la partie tout seul.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import {
  MonitorUp, Play, SkipForward, Trophy, Flag, Plus, Pencil, Trash2, ArrowUp, ArrowDown, Check, Clock, Users, UserMinus, Zap,
  RotateCcw, CircleAlert, Radio, Eye,
} from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { useAuth } from "@/app/state/auth-context";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import {
  BackButton, HueButton, GhostButton, IconAction, Pill, Panel, KitHeading, Loading, EmptyState, DialogHero, HueCheckbox, ErrorText, StatTile,
} from "@/app/components/entreprise/EntrepriseKit";
import { StagePanel, CountdownRing, PlayerCloud, Leaderboard, Podium, PlayerCount, formatPoints } from "@/app/components/games/GameKit";
import { GameQuestionFields } from "@/app/components/games/GameQuestionFields";
import { GameTypePicker, typeIcon } from "@/app/components/games/GameTypePicker";
import { QuestionBody, questionHeadline } from "@/app/components/games/GameQuestionStage";
import { useGameLive, useCountdown } from "@/app/components/games/useGameLive";
import {
  getCompanyGame, updateCompanyGame, startGameQuestion, revealGameQuestion, extendGameQuestion, setGameSessionStatus, launchGameSession,
  removeGamePlayer, rankPlayers, newGameQuestion, questionProblem, cleanQuestion, typeLabel, isScored, gameErrorMessage,
  type CompanyGame, type GameQuestion, type CompanyGameStatus, type GameTypeEntry,
} from "@/app/lib/entreprise/companyGames";

const STATUS_LABEL: Record<CompanyGameStatus, string> = {
  lobby: "Salle d'attente", question: "Question en cours", reveal: "Correction", leaderboard: "Classement", ended: "Partie terminée",
};

export const gameScreenPath = (sessionId: string) => `/jeux/ecran/${sessionId}`;

export function GameHostPage() {
  const th = useTh();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { companyId, sessionId } = useParams<{ companyId: string; sessionId: string }>();
  const { session, players, answers, offset, loading, missing } = useGameLive(sessionId, { withAnswers: true });

  const [game, setGame] = useState<CompanyGame | null>(null);
  const [busy, setBusy] = useState(false);
  const [autoReveal, setAutoReveal] = useState(true);
  const [editor, setEditor] = useState<{ q: GameQuestion; insertAt: number | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const gameId = session?.gameId ?? null;
  useEffect(() => {
    if (!gameId) return;
    getCompanyGame(gameId).then(setGame).catch((err) => { console.error(err); toast.error("Impossible de charger les questions du jeu."); });
  }, [gameId]);

  const status = session?.status ?? "lobby";
  const msLeft = useCountdown(session?.endsAt ?? null, offset, status === "question");
  const currentAnswers = answers.filter((a) => a.questionId === session?.questionId);
  const everyoneAnswered = players.length > 0 && currentAnswers.length >= players.length;
  const ranked = rankPlayers(players);

  // Correction automatique : quand tout le monde a répondu, ou au gong (après
  // la seconde de grâce que le serveur accorde aux réponses en vol).
  const revealedFor = useRef<string | null>(null);
  const timeUp = status === "question" && msLeft === 0;
  useEffect(() => {
    if (!session || status !== "question" || !autoReveal || !session.questionId || session.question?.type === "slide") return;
    if (revealedFor.current === session.questionId) return;
    if (!everyoneAnswered && !timeUp) return;
    const questionId = session.questionId;
    const t = window.setTimeout(() => {
      revealedFor.current = questionId;
      revealGameQuestion(session.id).catch((err) => toast.error(gameErrorMessage(err)));
    }, everyoneAnswered ? 700 : 1300);
    return () => window.clearTimeout(t);
  }, [session?.id, session?.questionId, status, autoReveal, everyoneAnswered, timeUp]);

  if (loading) return <div className="flex-1 p-8"><Loading /></div>;
  if (missing || !session || !sessionId) {
    return (
      <div className="flex-1 p-8">
        <EmptyState Icon={CircleAlert} title="Partie introuvable" hint="Elle a peut-être été supprimée."
          action={<HueButton onClick={() => navigate(`/clients/entreprises/${companyId}?section=games`)}>Retour aux jeux</HueButton>} />
      </div>
    );
  }

  const questions = game?.questions ?? [];
  const played = new Set(session.playedIds);
  const currentPos = questions.findIndex((q) => q.id === session.questionId);
  const playable = (q: GameQuestion) => !questionProblem(q);
  const nextQuestion = questions.slice(currentPos + 1).find((q) => !played.has(q.id) && playable(q))
    ?? questions.find((q) => !played.has(q.id) && playable(q)) ?? null;
  const remaining = questions.filter((q) => !played.has(q.id) && playable(q)).length;

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (err) { toast.error(gameErrorMessage(err)); } finally { setBusy(false); }
  };
  const start = (q: GameQuestion) => run(() => startGameQuestion(session.id, q.id));
  const openScreen = () => window.open(gameScreenPath(session.id), "_blank", "noopener");
  const endGame = () => {
    if (status !== "ended" && remaining > 0 && !confirm("Terminer la partie maintenant ? Le podium final s'affichera.")) return;
    void run(() => setGameSessionStatus(session.id, "ended"));
  };
  const replay = () => run(async () => {
    if (!game || !user) return;
    const id = await launchGameSession(game, user.id);
    navigate(`/clients/entreprises/${companyId}/jeux/${id}`);
  });

  // ── Édition du jeu en direct ─────────────────────────────────────────────
  const saveQuestions = async (next: GameQuestion[]) => {
    if (!game) return;
    const previous = game;
    setGame({ ...game, questions: next });
    try {
      await updateCompanyGame(game.id, { questions: next });
    } catch (err) {
      setGame(previous);
      toast.error(gameErrorMessage(err, "Impossible d'enregistrer la modification."));
    }
  };
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[index], next[target]] = [next[target], next[index]];
    void saveQuestions(next);
  };
  const removeQuestion = (q: GameQuestion) => {
    if (!confirm("Supprimer cette question du jeu ?")) return;
    void saveQuestions(questions.filter((x) => x.id !== q.id));
  };
  // Nouvelle question : choix du type, puis éditeur. Elle est ajoutée juste
  // après la question en cours : elle devient la suivante.
  const openNew = () => setPicking(true);
  const pickType = (entry: GameTypeEntry) => {
    setPicking(false);
    setEditorError(null);
    setEditor({ q: newGameQuestion(entry.type, entry.layout), insertAt: currentPos >= 0 ? currentPos + 1 : questions.length });
  };
  const saveEditor = async () => {
    if (!editor) return;
    const q = cleanQuestion(editor.q);
    const problem = questionProblem(q);
    if (problem) { setEditorError(`Question incomplète : ${problem}.`); return; }
    const next = editor.insertAt === null
      ? questions.map((x) => (x.id === q.id ? q : x))
      : [...questions.slice(0, editor.insertAt), q, ...questions.slice(editor.insertAt)];
    setEditor(null);
    await saveQuestions(next);
  };

  const kickPlayer = (playerId: string, name: string) => {
    if (!confirm(`Retirer ${name} de la partie ? Son score sera effacé.`)) return;
    removeGamePlayer(playerId).catch((err) => toast.error(gameErrorMessage(err)));
  };

  // ── Panneau central ──────────────────────────────────────────────────────
  const q = session.question;
  const reveal = session.reveal;
  const avgMs = currentAnswers.length ? currentAnswers.reduce((s, a) => s + a.responseMs, 0) / currentAnswers.length : 0;
  const nextOrEnd = nextQuestion
    ? <HueButton Icon={SkipForward} onClick={() => void start(nextQuestion)} disabled={busy}>{nextQuestion.type === "slide" ? "Diapositive suivante" : "Question suivante"}</HueButton>
    : <HueButton Icon={Flag} onClick={endGame} disabled={busy}>Podium final</HueButton>;

  let stage: ReactNode;
  let actions: ReactNode;
  if (status === "lobby") {
    stage = (
      <div className="p-6 sm:p-10 text-center space-y-6">
        <p className="eyebrow text-white/60">Salle d'attente</p>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">{session.title}</h2>
        <p className="text-white/65 max-w-xl mx-auto">Les collaborateurs rejoignent la partie depuis leur espace, rubrique <b className="text-white">Jeux</b>. Leur prénom apparaît ici dès qu'ils sont prêts.</p>
        <PlayerCount n={players.length} />
        {players.length ? <PlayerCloud players={players} /> : <p className="text-white/45 text-sm">En attente des premiers participants…</p>}
      </div>
    );
    actions = nextQuestion
      ? <HueButton Icon={Play} onClick={() => void start(nextQuestion)} disabled={busy}>Commencer la partie</HueButton>
      : <p className="text-sm" style={{ color: th.fg3 }}>Ajoutez une question ou une diapositive complète pour commencer.</p>;
  } else if ((status === "question" || status === "reveal") && q) {
    const isReveal = status === "reveal" && reveal?.questionId === q.id;
    const slide = q.type === "slide";
    const scored = isScored(q.type);
    const headline = questionHeadline(q, currentAnswers);
    stage = (
      <div className="p-5 sm:p-8 space-y-6">
        <div className="flex items-start gap-5">
          <div className="flex-1 min-w-0">
            <p className="eyebrow text-white/60">
              {typeLabel(q.type, q.slide?.layout)} · {(session.questionIndex ?? 0) + 1} / {questions.length || session.questionCount}{q.doublePoints && " · points doubles"}
            </p>
            {!slide && <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold leading-tight tracking-[-0.02em]">{q.question}</h2>}
          </div>
          {!slide && (isReveal
            ? <span className="shrink-0 text-right"><span className="block text-4xl font-black tabular-nums">{headline.value}</span><span className="text-xs text-white/60">{headline.label}</span></span>
            : <CountdownRing msLeft={msLeft} totalMs={(session.endsAt && session.startedAt) ? new Date(session.endsAt).getTime() - new Date(session.startedAt).getTime() : q.timeLimit * 1000} />)}
        </div>
        <QuestionBody q={q} reveal={isReveal ? reveal : null} answers={currentAnswers} live />
        {!slide && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/70">
            <span className="font-bold text-white tabular-nums">{currentAnswers.length} / {players.length} réponse{currentAnswers.length > 1 ? "s" : ""}</span>
            {scored && avgMs > 0 && <span>Temps moyen : {(avgMs / 1000).toFixed(1)} s</span>}
            {isReveal && reveal.explanation && <span className="basis-full text-white/80">💡 {reveal.explanation}</span>}
          </div>
        )}
      </div>
    );
    actions = slide ? nextOrEnd : isReveal ? <>
      {scored && <GhostButton Icon={Trophy} onClick={() => void run(() => setGameSessionStatus(session.id, "leaderboard"))} disabled={busy}>Afficher le classement</GhostButton>}
      {nextOrEnd}
    </> : <>
      <HueCheckbox checked={autoReveal} onChange={setAutoReveal}>{scored ? "Corriger automatiquement" : "Clore automatiquement"}</HueCheckbox>
      <GhostButton Icon={Clock} onClick={() => void run(() => extendGameQuestion(session.id, 10))} disabled={busy}>+10 s</GhostButton>
      <HueButton Icon={Eye} onClick={() => void run(() => revealGameQuestion(session.id))} disabled={busy}>{scored ? "Corriger maintenant" : "Clore les réponses"}</HueButton>
    </>;
  } else if (status === "leaderboard") {
    stage = (
      <div className="p-5 sm:p-8 space-y-6">
        <p className="eyebrow text-white/60">Classement · après {played.size} question{played.size > 1 ? "s" : ""}</p>
        <Leaderboard ranked={ranked} limit={8} />
      </div>
    );
    actions = nextOrEnd;
  } else {
    stage = (
      <div className="p-5 sm:p-10 space-y-10">
        <div className="text-center">
          <p className="eyebrow text-white/60">Partie terminée</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em]">{session.title}</h2>
        </div>
        <Podium ranked={ranked} />
        {ranked.length > 3 && <Leaderboard ranked={ranked.slice(3)} limit={50} />}
      </div>
    );
    actions = <>
      <GhostButton onClick={() => navigate(`/clients/entreprises/${companyId}?section=games`)}>Retour aux jeux</GhostButton>
      {game && <HueButton Icon={RotateCcw} onClick={() => void replay()} disabled={busy}>Rejouer ce jeu</HueButton>}
    </>;
  }

  const live = status !== "ended";
  // Les questions d'avis n'ont pas de bonne réponse : hors du taux de réussite.
  const scoredAnswers = answers.filter((a) => a.isCorrect !== null);

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton label="Jeux de l'entreprise" onClick={() => navigate(`/clients/entreprises/${companyId}?section=games`)} />
        <div className="flex flex-wrap items-center gap-2">
          {live && <Pill tone="done" Icon={Radio}>{STATUS_LABEL[status]}</Pill>}
          <GhostButton sm Icon={MonitorUp} onClick={openScreen}>Écran de projection</GhostButton>
          {live && <GhostButton sm Icon={Flag} onClick={endGame} disabled={busy}>Terminer la partie</GhostButton>}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4 min-w-0">
          <StagePanel>{stage}</StagePanel>
          <div className="flex flex-wrap items-center justify-end gap-3">{actions}</div>
          {status === "lobby" && (
            <p className="text-sm" style={{ color: th.fg3 }}>
              Astuce : ouvrez l'<button type="button" className="underline font-semibold" style={{ color: th.fg }} onClick={openScreen}>écran de projection</button> et glissez l'onglet sur le vidéoprojecteur. Il suit la partie tout seul ; ce pupitre reste sur votre écran.
            </p>
          )}
          {status === "ended" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile label="Participants" value={players.length} />
              <StatTile label="Questions jouées" value={played.size} />
              <StatTile label="Bonnes réponses" value={scoredAnswers.length ? `${Math.round((scoredAnswers.filter((a) => a.isCorrect).length / scoredAnswers.length) * 100)} %` : "—"} />
            </div>
          )}
        </div>

        <div className="space-y-5 min-w-0">
          <Panel>
            <div className="p-4 sm:p-5">
              <KitHeading right={<span className="text-xs font-semibold" style={{ color: th.fg3 }}>{played.size}/{questions.length} jouées</span>}>Questions</KitHeading>
              <ol className="mt-3 space-y-2">
                {questions.map((question, i) => {
                  const isCurrent = question.id === session.questionId && (status === "question" || status === "reveal");
                  const done = played.has(question.id) && !isCurrent;
                  const isNext = nextQuestion?.id === question.id && live;
                  const problem = questionProblem(question);
                  const locked = done || isCurrent;
                  const TypeIcon = typeIcon(question.type, question.slide.layout);
                  return (
                    <li key={question.id} className="rounded-[6px] p-2.5 flex items-start gap-2.5"
                      style={{ border: `1px solid ${isCurrent || isNext ? th.ink : th.sep}`, opacity: done ? 0.55 : 1 }}>
                      <span className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-black"
                        style={done ? { background: th.success, color: "#fff" } : { background: th.navA, color: th.fg }}>
                        {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold leading-snug line-clamp-2" style={{ color: th.fg }}>{question.question || question.slide.body || <i style={{ color: th.fg3 }}>Sans intitulé</i>}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {isCurrent && <Pill tone="solid">En cours</Pill>}
                          {isNext && !isCurrent && <Pill>Suivante</Pill>}
                          {problem && <Pill tone="warn">{problem}</Pill>}
                          <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: th.fg3 }}>
                            <TypeIcon className="w-3 h-3" />{typeLabel(question.type, question.slide.layout)}
                            {question.type !== "slide" && ` · ${question.timeLimit} s`}
                          </span>
                          {question.doublePoints && isScored(question.type) && <span className="inline-flex items-center text-[11px]" style={{ color: th.fg3 }}><Zap className="w-3 h-3" />×2</span>}
                        </div>
                      </div>
                      {live && !locked && game && (
                        <div className="flex flex-col gap-1 shrink-0">
                          <div className="flex gap-1">
                            {!problem && (status !== "question" || session.question?.type === "slide") && (
                              <IconAction Icon={Play} onClick={() => void start(question)} title="Jouer cette question maintenant" disabled={busy} />
                            )}
                            <IconAction Icon={Pencil} onClick={() => { setEditorError(null); setEditor({ q: question, insertAt: null }); }} title="Modifier" />
                          </div>
                          <div className="flex gap-1">
                            <IconAction Icon={ArrowUp} onClick={() => move(i, -1)} disabled={i === 0} title="Monter" />
                            <IconAction Icon={ArrowDown} onClick={() => move(i, 1)} disabled={i === questions.length - 1} title="Descendre" />
                          </div>
                          <IconAction Icon={Trash2} tone="danger" onClick={() => removeQuestion(question)} title="Supprimer" />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
              {live && game && (
                <div className="mt-3">
                  <GhostButton sm full Icon={Plus} onClick={openNew}>Ajouter une question{currentPos >= 0 ? " (jouée ensuite)" : ""}</GhostButton>
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <div className="p-4 sm:p-5">
              <KitHeading right={<span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: th.fg3 }}><Users className="w-3.5 h-3.5" />{players.length}</span>}>Participants</KitHeading>
              {!players.length && <p className="mt-3 text-sm" style={{ color: th.fg3 }}>Personne n'a encore rejoint la partie.</p>}
              <ol className="mt-3 space-y-1.5">
                {ranked.map((p) => {
                  const answered = status === "question" && currentAnswers.some((a) => a.playerId === p.id);
                  return (
                    <li key={p.id} className="flex items-center gap-2.5 text-sm">
                      <span className="w-6 text-right font-black tabular-nums" style={{ color: th.fg3 }}>{p.rank}</span>
                      <span className="flex-1 min-w-0 truncate font-semibold" style={{ color: th.fg }}>{p.displayName}</span>
                      {answered && <Check className="w-4 h-4" style={{ color: th.success }} aria-label="A répondu" />}
                      <span className="font-bold tabular-nums" style={{ color: th.fg }}>{formatPoints(p.score)}</span>
                      {live && <IconAction Icon={UserMinus} onClick={() => kickPlayer(p.id, p.displayName)} title={`Retirer ${p.displayName}`} />}
                    </li>
                  );
                })}
              </ol>
            </div>
          </Panel>
        </div>
      </div>

      <Dialog open={!!editor} onOpenChange={(v) => { if (!v) setEditor(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHero Icon={editor ? typeIcon(editor.q.type, editor.q.slide.layout) : Plus}
            title={`${editor?.insertAt === null ? "Modifier" : "Nouvelle question"} · ${editor ? typeLabel(editor.q.type, editor.q.slide.layout) : ""}`}
            desc={editor?.insertAt === null ? "La modification est enregistrée dans le jeu." : "Elle est ajoutée au jeu et sera proposée comme prochaine question."} />
          {editor && companyId && <GameQuestionFields q={editor.q} companyId={companyId} autoFocus onChange={(patch) => setEditor((e) => (e ? { ...e, q: { ...e.q, ...patch } } : e))} />}
          {editorError && <ErrorText>{editorError}</ErrorText>}
          <div className="flex justify-end gap-2 pt-2">
            <GhostButton onClick={() => setEditor(null)}>Annuler</GhostButton>
            <HueButton onClick={() => void saveEditor()}>Enregistrer</HueButton>
          </div>
        </DialogContent>
      </Dialog>

      <GameTypePicker open={picking} onOpenChange={setPicking} onPick={pickType}
        desc="Elle sera proposée juste après la question en cours. Survolez une tuile pour revoir à quoi sert chaque type." />
    </div>
  );
}
