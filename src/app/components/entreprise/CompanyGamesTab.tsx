// Rubrique "Jeux" de la fiche entreprise (staff) : le formateur prépare ses
// quiz live, lance une partie pendant la session et retrouve les parties
// jouées. Le déroulé d'une partie se pilote depuis GameHostPage.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, Play, Gamepad2, HelpCircle, Timer, Upload, Download, Radio, Trophy, Users, ClipboardList, Copy } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { useAuth } from "@/app/state/auth-context";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import {
  ItemCard, ItemList, Toolbar, Pill, HueButton, GhostButton, IconAction, EmptyState, Loading, ErrorText, DialogHero, SubCard, KitHeading, Panel, IconBadge,
} from "@/app/components/entreprise/EntrepriseKit";
import { useQuestionList, QuestionCardHeader, StickyEditorBar } from "@/app/components/entreprise/QuestionListEditor";
import { GameQuestionFields } from "@/app/components/games/GameQuestionFields";
import {
  listCompanyGames, createCompanyGame, updateCompanyGame, deleteCompanyGame, launchGameSession, listCompanyGameSessions, countPlayersBySession,
  deleteGameSession, isSessionLive, rankPlayers, newGameQuestion, questionProblem, gameErrorMessage, GAME_MAX_OPTIONS, GAME_DEFAULT_TIME_LIMIT,
  type CompanyGame, type GameQuestion, type GameSession, type GamePlayer,
} from "@/app/lib/entreprise/companyGames";
import { listPositioningTests, getPositioningQuestions, QUIZ_KIND_LABEL, type PositioningTestRow, type QuizQuestionDraft } from "@/app/lib/entreprise/companyPositioning";
import { parseQuizCsv, downloadQuizCsvTemplate } from "@/app/lib/entreprise/quizCsv";

// Une question de quiz classique (CSV, positionnement, validation) devient une question de quiz live.
const fromQuizDraft = (q: QuizQuestionDraft): GameQuestion => ({
  ...newGameQuestion(),
  question: q.question,
  options: q.options.filter((o) => o.label.trim()).slice(0, GAME_MAX_OPTIONS).map((o) => ({ label: o.label, correct: o.isCorrect })),
  explanation: q.explanation ?? "",
});

const isBlank = (q: GameQuestion) => !q.question.trim() && q.options.every((o) => !o.label.trim());
const totalSeconds = (g: CompanyGame) => g.questions.reduce((s, q) => s + (q.timeLimit || GAME_DEFAULT_TIME_LIMIT) + 15, 0);
const formatDate = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function CompanyGamesTab({ companyId }: { companyId: string }) {
  const th = useTh();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [games, setGames] = useState<CompanyGame[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [playersBySession, setPlayersBySession] = useState<Map<string, GamePlayer[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyGame | null>(null);
  const [title, setTitle] = useState("");
  const questions = useQuestionList<GameQuestion>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizzes, setQuizzes] = useState<PositioningTestRow[] | null>(null);
  const csvInput = useRef<HTMLInputElement>(null);

  const hostPath = (sessionId: string) => `/clients/entreprises/${companyId}/jeux/${sessionId}`;

  const load = async () => {
    setLoading(true);
    try {
      const [gs, ss] = await Promise.all([listCompanyGames(companyId), listCompanyGameSessions(companyId)]);
      setGames(gs);
      setSessions(ss);
      setPlayersBySession(await countPlayersBySession(ss.map((s) => s.id)));
    } catch (err) {
      console.error(err);
      toast.error("Impossible de charger les jeux.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [companyId]);

  const openEditor = (game: CompanyGame | null) => {
    setEditing(game);
    setTitle(game?.title ?? "");
    questions.reset(game?.questions.length ? game.questions : [newGameQuestion()]);
    setError(null);
    setDialogOpen(true);
    if (!quizzes) listPositioningTests(companyId).then(setQuizzes).catch(() => setQuizzes([]));
  };

  // Les questions importées remplacent l'éditeur s'il ne contient que des questions vides.
  const appendImported = (imported: GameQuestion[], fallbackTitle: string) => {
    const kept = questions.items.filter((q) => !isBlank(q));
    questions.reset([...kept, ...imported]);
    if (!title.trim()) setTitle(fallbackTitle);
    toast.success(`${imported.length} question${imported.length > 1 ? "s" : ""} importée${imported.length > 1 ? "s" : ""}. Vérifiez puis enregistrez.`);
  };

  const handleCsvImport = async (file: File) => {
    try {
      const { questions: imported, errors } = await parseQuizCsv(file);
      if (!imported.length) {
        setError(errors.length ? `Aucune question importée.\n${errors.slice(0, 5).join("\n")}` : "Le fichier ne contient aucune question.");
        return;
      }
      appendImported(imported.map(fromQuizDraft), file.name.replace(/\.[^.]+$/, ""));
      setError(errors.length ? `${errors.length} ligne${errors.length > 1 ? "s" : ""} ignorée${errors.length > 1 ? "s" : ""} :\n${errors.slice(0, 5).join("\n")}` : null);
    } catch (err) {
      console.error(err);
      setError("Impossible de lire ce fichier CSV.");
    }
  };

  const handleQuizImport = async (testId: string) => {
    const test = quizzes?.find((t) => t.id === testId);
    if (!test) return;
    try {
      const imported = (await getPositioningQuestions(testId)).map(fromQuizDraft);
      if (!imported.length) { toast.error("Ce quiz ne contient aucune question."); return; }
      appendImported(imported, test.title);
    } catch (err) {
      console.error(err);
      toast.error("Impossible d'importer ce quiz.");
    }
  };

  const handleSave = async () => {
    if (!user || !title.trim() || saving) return;
    const kept = questions.items.filter((q) => !isBlank(q)).map(({ _key, ...q }) => q);
    for (const [i, q] of kept.entries()) {
      const problem = questionProblem(q);
      if (problem) { setError(`Question ${i + 1} : ${problem}.`); return; }
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) await updateCompanyGame(editing.id, { title, questions: kept });
      else await createCompanyGame(companyId, title, kept, user.id);
      setDialogOpen(false);
      await load();
      toast.success("Jeu enregistré.");
    } catch (err) {
      setError(gameErrorMessage(err, "Impossible d'enregistrer le jeu."));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (game: CompanyGame) => {
    if (!user) return;
    try {
      await createCompanyGame(companyId, `${game.title} (copie)`, game.questions.map((q) => ({ ...q, id: crypto.randomUUID() })), user.id);
      await load();
    } catch (err) {
      console.error(err);
      toast.error("Impossible de dupliquer ce jeu.");
    }
  };

  const handleDelete = async (game: CompanyGame) => {
    if (!confirm(`Supprimer "${game.title}" ? Les parties déjà jouées restent dans l'historique.`)) return;
    try {
      await deleteCompanyGame(game.id);
      setGames((rows) => rows.filter((r) => r.id !== game.id));
    } catch (err) {
      console.error(err);
      toast.error("Impossible de supprimer ce jeu.");
    }
  };

  const handleLaunch = async (game: CompanyGame) => {
    if (!user || launching) return;
    const playable = game.questions.filter((q) => !questionProblem(q));
    if (!playable.length) { toast.error("Ajoutez au moins une question complète avant de lancer la partie."); return; }
    setLaunching(game.id);
    try {
      const sessionId = await launchGameSession(game, user.id);
      navigate(hostPath(sessionId));
    } catch (err) {
      toast.error(gameErrorMessage(err, "Impossible de lancer la partie."));
      setLaunching(null);
    }
  };

  const handleDeleteSession = async (s: GameSession) => {
    if (!confirm(`Supprimer la partie "${s.title}" du ${formatDate(s.createdAt)} et ses résultats ?`)) return;
    try {
      await deleteGameSession(s.id);
      setSessions((rows) => rows.filter((r) => r.id !== s.id));
    } catch (err) {
      console.error(err);
      toast.error("Impossible de supprimer cette partie.");
    }
  };

  const live = sessions.filter(isSessionLive);
  const past = sessions.filter((s) => !isSessionLive(s));

  return (
    <div className="space-y-8 pt-2">
      {live.map((s) => (
        <Panel key={s.id} onClick={() => navigate(hostPath(s.id))} className="fade-up">
          <div className="p-4 sm:p-5 flex flex-wrap items-center gap-4">
            <IconBadge Icon={Radio} />
            <div className="flex-1 min-w-[180px]">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest" style={{ color: th.success }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: th.success }} />Partie en cours
              </div>
              <div className="text-base font-bold mt-0.5" style={{ color: th.fg }}>{s.title}</div>
              <div className="text-sm" style={{ color: th.fg3 }}>{(playersBySession.get(s.id) ?? []).length} participant(s) · lancée le {formatDate(s.createdAt)}</div>
            </div>
            <HueButton Icon={Play} onClick={() => navigate(hostPath(s.id))}>Reprendre le pupitre</HueButton>
          </div>
        </Panel>
      ))}

      <section className="space-y-4">
        <Toolbar summary={`${games.length} jeu${games.length > 1 ? "x" : ""}`}>
          <HueButton Icon={Plus} onClick={() => openEditor(null)}>Créer un quiz live</HueButton>
        </Toolbar>

        {loading && <Loading />}
        {!loading && !games.length && (
          <EmptyState Icon={Gamepad2} title="Aucun jeu pour l'instant"
            hint="Préparez un quiz live : vous le lancez pendant la session, les collaborateurs répondent en direct depuis leur téléphone ou leur ordinateur, et le classement s'affiche sur l'écran projeté."
            action={<HueButton Icon={Plus} onClick={() => openEditor(null)}>Créer un quiz live</HueButton>} />
        )}

        <ItemList>
          {games.map((g, i) => (
            <ItemCard key={g.id} index={i} Icon={Gamepad2} title={g.title} onClick={() => openEditor(g)}
              pills={<>
                <Pill>Quiz live</Pill>
                <Pill Icon={HelpCircle} tone="muted">{g.questions.length} question{g.questions.length > 1 ? "s" : ""}</Pill>
                <Pill Icon={Timer} tone="muted">≈ {Math.max(1, Math.round(totalSeconds(g) / 60))} min</Pill>
              </>}
              actions={<>
                <HueButton sm Icon={Play} onClick={() => void handleLaunch(g)} disabled={launching === g.id}>{launching === g.id ? "Lancement…" : "Lancer une partie"}</HueButton>
                <IconAction Icon={Pencil} onClick={() => openEditor(g)} title="Modifier" />
                <IconAction Icon={Copy} onClick={() => void handleDuplicate(g)} title="Dupliquer" />
                <IconAction Icon={Trash2} tone="danger" onClick={() => void handleDelete(g)} title="Supprimer" />
              </>} />
          ))}
        </ItemList>
      </section>

      {!loading && past.length > 0 && (
        <section className="space-y-3">
          <KitHeading>Parties jouées ({past.length})</KitHeading>
          <ItemList>
            {past.map((s, i) => {
              const ranked = rankPlayers(playersBySession.get(s.id) ?? []);
              return (
                <ItemCard key={s.id} index={i} Icon={Trophy} title={s.title} subtitle={formatDate(s.createdAt)} onClick={() => navigate(hostPath(s.id))}
                  pills={<>
                    <Pill Icon={Users} tone="muted">{ranked.length} participant{ranked.length > 1 ? "s" : ""}</Pill>
                    {ranked[0] && <Pill tone="done">Gagnant : {ranked[0].displayName}</Pill>}
                    {s.status !== "ended" && <Pill tone="warn">Non terminée</Pill>}
                  </>}
                  actions={<IconAction Icon={Trash2} tone="danger" onClick={() => void handleDeleteSession(s)} title="Supprimer la partie" />} />
              );
            })}
          </ItemList>
        </section>
      )}

      <Dialog open={dialogOpen} onOpenChange={(v) => !saving && setDialogOpen(v)}>
        <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
          <DialogHero Icon={Gamepad2} title={editing ? "Modifier le quiz live" : "Nouveau quiz live"}
            desc="Chaque question se joue en direct : les collaborateurs répondent sur leur appareil, les plus rapides marquent le plus de points (jusqu'à 1 000 par question)." />

          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du jeu (ex. : Les bases de l'IA générative)" className="w-full rounded-[4px] px-4 py-3 text-base font-semibold g-input" />

          <div className="mt-2">
            <KitHeading right={
              <div className="flex items-center gap-2 flex-wrap">
                {!!quizzes?.length && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: th.fg2 }}>
                    <ClipboardList className="w-3.5 h-3.5" />
                    <select value="" onChange={(e) => { if (e.target.value) void handleQuizImport(e.target.value); }}
                      className="rounded-[4px] px-2 py-1.5 text-xs g-input max-w-[220px]">
                      <option value="">Reprendre un quiz…</option>
                      {quizzes.map((t) => <option key={t.id} value={t.id}>{QUIZ_KIND_LABEL[t.kind].singular} · {t.title}</option>)}
                    </select>
                  </label>
                )}
                <button type="button" onClick={downloadQuizCsvTemplate} className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-70" style={{ color: th.fg3 }}
                  title="Format : question;reponse_1;…;reponse_5;bonne_reponse;explication">
                  <Download className="w-3.5 h-3.5" />Modèle CSV
                </button>
                <GhostButton sm Icon={Upload} onClick={() => csvInput.current?.click()}>Importer un CSV</GhostButton>
                <input ref={csvInput} type="file" accept=".csv,text/csv" className="hidden"
                  onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void handleCsvImport(file); }} />
              </div>
            }>Questions ({questions.items.length})</KitHeading>
          </div>

          <div className="space-y-4">
            {questions.items.map((q, qIndex) => (
              <div key={q._key} ref={questions.registerNode(q._key)}>
                <SubCard>
                  <QuestionCardHeader index={qIndex} count={questions.items.length}
                    onMove={(delta) => questions.move(qIndex, delta)} onRemove={() => questions.remove(qIndex)} />
                  <GameQuestionFields q={q} onChange={(patch) => questions.update(qIndex, patch)} />
                </SubCard>
              </div>
            ))}
            {!questions.items.length && <p className="text-sm" style={{ color: th.fg3 }}>Aucune question pour l'instant.</p>}
          </div>

          {error && <ErrorText><span className="whitespace-pre-line">{error}</span></ErrorText>}
          <StickyEditorBar onAdd={() => questions.add(newGameQuestion())}>
            <HueButton onClick={handleSave} disabled={!title.trim() || saving}>{saving ? "Enregistrement..." : "Enregistrer"}</HueButton>
          </StickyEditorBar>
        </DialogContent>
      </Dialog>
    </div>
  );
}
