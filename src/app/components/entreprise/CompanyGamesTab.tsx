// Rubrique "Jeux" de la fiche entreprise (staff) : le formateur prépare ses
// jeux en direct (quiz, sondages, nuages de mots, diapositives… : le type se
// choisit question par question dans GameTypePicker), lance une partie
// pendant la session et retrouve les parties jouées. Le déroulé d'une partie
// se pilote depuis GameHostPage.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, Play, Gamepad2, HelpCircle, Timer, Upload, Download, Radio, Trophy, Users, ClipboardList, Copy, X, type LucideIcon } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { useAuth } from "@/app/state/auth-context";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import {
  ItemCard, ItemList, Toolbar, Pill, HueButton, GhostButton, IconAction, EmptyState, Loading, ErrorText, DialogHero, SubCard, KitHeading, Panel, IconBadge, useHue,
  type Hue,
} from "@/app/components/entreprise/EntrepriseKit";
import { useQuestionList, QuestionCardHeader, StickyEditorBar } from "@/app/components/entreprise/QuestionListEditor";
import { GameQuestionFields } from "@/app/components/games/GameQuestionFields";
import { GameTypePicker, typeIcon, typeHue } from "@/app/components/games/GameTypePicker";
import { CopyGameDialog } from "@/app/components/games/CopyGameDialog";
import {
  listCompanyGames, createCompanyGame, updateCompanyGame, deleteCompanyGame, launchGameSession, listCompanyGameSessions, countPlayersBySession,
  deleteGameSession, isSessionLive, rankPlayers, newGameQuestion, questionProblem, isBlankQuestion, typeLabel, gameErrorMessage, gameTypes, mainGameType,
  GAME_MAX_OPTIONS, GAME_DEFAULT_TIME_LIMIT, GAME_TYPE_ENTRIES,
  type CompanyGame, type GameQuestion, type GameSession, type GamePlayer, type GameTypeEntry, type GameQuestionType,
} from "@/app/lib/entreprise/companyGames";
import { listPositioningTests, getPositioningQuestions, QUIZ_KIND_LABEL, type PositioningTestRow, type QuizQuestionDraft } from "@/app/lib/entreprise/companyPositioning";
import { parseQuizCsv, downloadQuizCsvTemplate } from "@/app/lib/entreprise/quizCsv";

// Une question de quiz classique (CSV, positionnement, validation) devient une question de quiz live.
const fromQuizDraft = (q: QuizQuestionDraft): GameQuestion => ({
  ...newGameQuestion(),
  question: q.question,
  options: q.options.filter((o) => o.label.trim()).slice(0, GAME_MAX_OPTIONS).map((o) => ({ label: o.label, correct: o.points > 0 })),
  explanation: q.explanation ?? "",
});

// Durée estimée : temps de réponse + correction ; une diapositive ≈ 20 s.
const totalSeconds = (g: CompanyGame) => g.questions.reduce((s, q) => s + (q.type === "slide" ? 20 : (q.timeLimit || GAME_DEFAULT_TIME_LIMIT) + 15), 0);
// Libellé d'un type sur la carte d'un jeu et dans le filtre (toutes les diapos ensemble).
const typeName = (t: GameQuestionType) => (t === "slide" ? "Diapositives" : typeLabel(t));
// Ordre du sélecteur de types, chaque type une seule fois.
const TYPE_ORDER: GameQuestionType[] = [...new Set(GAME_TYPE_ENTRIES.map((e) => e.type))];
const MAX_TYPE_PILLS = 4;

// Pastille de filtre aux couleurs du type.
function TypeChip({ Icon, hue, label, count, active, onClick }: {
  Icon?: LucideIcon; hue?: Hue; label: string; count?: number; active: boolean; onClick: () => void;
}) {
  const th = useTh();
  const h = useHue(hue);
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors"
      style={active
        ? { background: hue ? h.gradient : th.ink, color: hue ? "#000" : th.onInk, border: "1px solid transparent" }
        : { background: hue ? h.alpha(th.isDark ? 0.12 : 0.1) : "transparent", color: th.fg2, border: `1px solid ${th.sep}` }}>
      {Icon && <Icon className="w-3.5 h-3.5" />}{label}
      {count !== undefined && <span className="tabular-nums opacity-60">{count}</span>}
    </button>
  );
}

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
  // Sélecteur de type : pour la première question d'un nouveau jeu, ou pour en ajouter une.
  const [picker, setPicker] = useState<"create" | "add" | null>(null);
  const [copying, setCopying] = useState<CompanyGame | null>(null);
  // Filtre de la liste : jeux contenant au moins un des types cochés (vide = tous).
  const [typeFilter, setTypeFilter] = useState<Set<GameQuestionType>>(new Set());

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

  const openEditor = (game: CompanyGame | null, first?: GameQuestion) => {
    setEditing(game);
    setTitle(game?.title ?? "");
    questions.reset(game?.questions.length ? game.questions : [first ?? newGameQuestion()]);
    setError(null);
    setDialogOpen(true);
    if (!quizzes) listPositioningTests(companyId).then(setQuizzes).catch(() => setQuizzes([]));
  };

  const handlePick = (entry: GameTypeEntry) => {
    const q = newGameQuestion(entry.type, entry.layout);
    if (picker === "create") openEditor(null, q);
    else questions.add(q);
    setPicker(null);
  };

  // Les questions importées remplacent l'éditeur s'il ne contient que des questions vides.
  const appendImported = (imported: GameQuestion[], fallbackTitle: string) => {
    const kept = questions.items.filter((q) => !isBlankQuestion(q));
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
    const kept = questions.items.filter((q) => !isBlankQuestion(q)).map(({ _key, ...q }) => q);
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
    if (!playable.length) { toast.error("Ajoutez au moins une question ou diapositive complète avant de lancer la partie."); return; }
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

  // Types présents dans les jeux de l'entreprise, avec le nombre de jeux qui les contiennent.
  const typeCounts = useMemo(() => {
    const counts = new Map<GameQuestionType, number>();
    for (const g of games) for (const t of gameTypes(g)) counts.set(t, (counts.get(t) ?? 0) + 1);
    return TYPE_ORDER.filter((t) => counts.has(t)).map((t) => ({ type: t, count: counts.get(t)! }));
  }, [games]);
  // Un type filtré qui n'existe plus (jeu supprimé) ne doit pas tout masquer.
  const activeFilter = [...typeFilter].filter((t) => typeCounts.some((c) => c.type === t));
  const shownGames = activeFilter.length ? games.filter((g) => g.questions.some((q) => activeFilter.includes(q.type))) : games;
  const toggleType = (t: GameQuestionType) => setTypeFilter((cur) => {
    const next = new Set(cur);
    if (next.has(t)) next.delete(t); else next.add(t);
    return next;
  });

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
        <Toolbar summary={activeFilter.length ? `${shownGames.length} jeu${shownGames.length > 1 ? "x" : ""} sur ${games.length}` : `${games.length} jeu${games.length > 1 ? "x" : ""}`}>
          <HueButton Icon={Plus} onClick={() => setPicker("create")}>Créer un jeu</HueButton>
        </Toolbar>

        {loading && <Loading />}
        {!loading && !games.length && (
          <EmptyState Icon={Gamepad2} title="Aucun jeu pour l'instant"
            hint="Préparez un jeu en direct (quiz, vrai ou faux, sondage, nuage de mots, diapositives…) : vous le lancez pendant la session, les collaborateurs répondent depuis leur téléphone ou leur ordinateur, et les résultats s'affichent sur l'écran projeté."
            action={<HueButton Icon={Plus} onClick={() => setPicker("create")}>Créer un jeu</HueButton>} />
        )}

        {!loading && games.length > 1 && typeCounts.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeChip label="Tous les types" active={!activeFilter.length} onClick={() => setTypeFilter(new Set())} />
            {typeCounts.map(({ type, count }) => (
              <TypeChip key={type} Icon={typeIcon(type)} hue={typeHue(type)} label={typeName(type)} count={count}
                active={activeFilter.includes(type)} onClick={() => toggleType(type)} />
            ))}
          </div>
        )}
        {!loading && games.length > 0 && !shownGames.length && (
          <p className="text-sm flex items-center gap-2" style={{ color: th.fg3 }}>
            Aucun jeu ne contient ce type.
            <button type="button" onClick={() => setTypeFilter(new Set())} className="inline-flex items-center gap-1 font-semibold hover:opacity-70" style={{ color: th.fg }}>
              <X className="w-3.5 h-3.5" />Retirer le filtre
            </button>
          </p>
        )}

        <ItemList>
          {shownGames.map((g, i) => {
            const main = mainGameType(g);
            const types = gameTypes(g);
            return (
            <ItemCard key={g.id} index={i} Icon={g.questions.length ? typeIcon(main) : Gamepad2} hue={typeHue(main)} title={g.title} onClick={() => openEditor(g)}
              pills={<>
                {types.slice(0, MAX_TYPE_PILLS).map((t) => <Pill key={t} hue={typeHue(t)} Icon={typeIcon(t)}>{typeName(t)}</Pill>)}
                {types.length > MAX_TYPE_PILLS && <Pill tone="muted">+{types.length - MAX_TYPE_PILLS}</Pill>}
                <Pill Icon={HelpCircle} tone="muted">{g.questions.length} question{g.questions.length > 1 ? "s" : ""}</Pill>
                <Pill Icon={Timer} tone="muted">≈ {Math.max(1, Math.round(totalSeconds(g) / 60))} min</Pill>
              </>}
              actions={<>
                <HueButton sm Icon={Play} onClick={() => void handleLaunch(g)} disabled={launching === g.id}>{launching === g.id ? "Lancement…" : "Lancer une partie"}</HueButton>
                <IconAction Icon={Pencil} onClick={() => openEditor(g)} title="Modifier" />
                <IconAction Icon={Copy} onClick={() => setCopying(g)} title="Dupliquer ou copier dans d'autres entreprises" />
                <IconAction Icon={Trash2} tone="danger" onClick={() => void handleDelete(g)} title="Supprimer" />
              </>} />
            );
          })}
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
          <DialogHero Icon={Gamepad2} title={editing ? "Modifier le jeu" : "Nouveau jeu en direct"}
            desc="Mélangez librement les types : questions notées (les plus rapides marquent jusqu'à 1 000 points), questions d'avis sans points et diapositives à présenter." />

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
                  title="Format : section;description_section;question;type;reponse_1;points_1;…;reponse_6;points_6;explication">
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
                  <QuestionCardHeader index={qIndex} count={questions.items.length} label={typeLabel(q.type, q.slide.layout)}
                    onMove={(delta) => questions.move(qIndex, delta)} onRemove={() => questions.remove(qIndex)} />
                  <GameQuestionFields q={q} companyId={companyId} onChange={(patch) => questions.update(qIndex, patch)} />
                </SubCard>
              </div>
            ))}
            {!questions.items.length && <p className="text-sm" style={{ color: th.fg3 }}>Aucune question pour l'instant.</p>}
          </div>

          {error && <ErrorText><span className="whitespace-pre-line">{error}</span></ErrorText>}
          <StickyEditorBar onAdd={() => setPicker("add")}>
            <HueButton onClick={handleSave} disabled={!title.trim() || saving}>{saving ? "Enregistrement..." : "Enregistrer"}</HueButton>
          </StickyEditorBar>
        </DialogContent>
      </Dialog>

      <CopyGameDialog game={copying} onClose={() => setCopying(null)}
        onCopied={(ids) => { if (ids.includes(companyId)) void load(); }} />

      <GameTypePicker open={picker !== null} onOpenChange={(v) => { if (!v) setPicker(null); }} onPick={handlePick}
        title={picker === "create" ? "Par quoi commence votre jeu ?" : "Ajouter une question"}
        desc={picker === "create" ? "Choisissez le type de la première question : vous pourrez ensuite en ajouter de tous les types. Survolez une tuile pour revoir à quoi elle sert." : undefined} />
    </div>
  );
}
