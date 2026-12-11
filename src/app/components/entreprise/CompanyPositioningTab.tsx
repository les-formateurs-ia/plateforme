import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, ClipboardList, Award, HelpCircle, Upload, Download, Heading } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { useAuth } from "@/app/state/auth-context";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import {
  ItemCard, ItemList, Toolbar, Pill, HueButton, IconAction, VisibilityToggle, EmptyState, Loading, ErrorText, DialogHero, SubCard, KitHeading,
  GhostButton, useHue, SUCCESS,
} from "@/app/components/entreprise/EntrepriseKit";
import { useQuestionList, QuestionCardHeader, StickyEditorBar } from "@/app/components/entreprise/QuestionListEditor";
import {
  listPositioningTests, createPositioningTest, togglePositioningTestVisibility, deletePositioningTest, renamePositioningTest,
  getPositioningQuestions, savePositioningQuestions, questionMaxPoints, formatPoints, QUIZ_KIND_LABEL, QUESTION_TYPE_LABEL,
  type PositioningTestRow, type QuizQuestionDraft, type QuizQuestionType, type CompanyQuizKind,
} from "@/app/lib/entreprise/companyPositioning";
import { parseQuizCsv, downloadQuizCsvTemplate } from "@/app/lib/entreprise/quizCsv";

const EMPTY_OPTION = () => ({ label: "", points: 0 });

// L'éditeur aligne sections et questions dans une seule liste ordonnée ; à
// l'enregistrement, une section s'attache à la question qui la suit.
type EditorItem = QuizQuestionDraft & { kind: "question" | "section"; title: string; description: string };
const EMPTY_QUESTION = (): EditorItem => ({ kind: "question", type: "single", question: "", explanation: "", options: [EMPTY_OPTION(), EMPTY_OPTION()], title: "", description: "" });
const EMPTY_SECTION = (): EditorItem => ({ kind: "section", type: "single", question: "", explanation: "", options: [], title: "", description: "" });
const asQuestion = (q: QuizQuestionDraft): EditorItem => ({ ...q, kind: "question", title: "", description: "" });

function toItems(questions: QuizQuestionDraft[]): EditorItem[] {
  return questions.flatMap((q) => [
    ...(q.section ? [{ ...EMPTY_SECTION(), title: q.section.title, description: q.section.description }] : []),
    asQuestion(q),
  ]);
}

function toDrafts(items: EditorItem[]): { drafts: QuizQuestionDraft[]; error: string | null } {
  const drafts: QuizQuestionDraft[] = [];
  let pending: EditorItem | null = null;
  for (const item of items) {
    if (item.kind === "section") {
      if (!item.title.trim()) return { drafts, error: "Une section n'a pas de titre." };
      if (pending) return { drafts, error: `La section « ${pending.title.trim()} » ne contient aucune question.` };
      pending = item;
      continue;
    }
    if (!item.question.trim()) continue;
    drafts.push({
      id: item.id, question: item.question, explanation: item.explanation, type: item.type, options: item.options,
      section: pending ? { title: pending.title.trim(), description: pending.description.trim() } : null,
    });
    pending = null;
  }
  if (pending) return { drafts, error: `La section « ${pending.title.trim()} » ne contient aucune question.` };
  return { drafts, error: null };
}

// Points d'une réponse : saisie libre (« - » en cours de frappe), entier enregistré.
function PointsInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const th = useTh();
  const [text, setText] = useState(String(value));
  useEffect(() => { if (Number(text) !== value) setText(String(value)); }, [value]);
  return (
    <label className="shrink-0 flex items-center gap-1 rounded-[4px] g-input pr-2" title="Points de la réponse (négatif possible)">
      <input value={text} inputMode="numeric" aria-label="Points"
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "").slice(0, 5);
          setText(t);
          const n = Number(t);
          onChange(t && t !== "-" && Number.isFinite(n) ? Math.max(-1000, Math.min(1000, Math.trunc(n))) : 0);
        }}
        className="w-11 bg-transparent px-2 py-2 text-sm text-right tabular-nums font-bold outline-none"
        style={{ color: value > 0 ? SUCCESS : value < 0 ? th.danger : th.fg3 }} />
      <span className="text-xs" style={{ color: th.fg3 }}>pt</span>
    </label>
  );
}

const KIND_DESCRIPTION: Record<CompanyQuizKind, string> = {
  positioning: "QCM à répondre par les collaborateurs avant la formation.",
  validation: "QCM de fin de formation, pour valider les acquis des collaborateurs.",
};

// Gère les quiz d'une entreprise d'un type donné : test de positionnement
// (onglet "Positionnement") ou quiz de validation (onglet "Quiz de validation").
export function CompanyPositioningTab({ companyId, kind }: { companyId: string; kind: CompanyQuizKind }) {
  const th = useTh();
  const { user } = useAuth();
  const h = useHue();
  const { singular, plural } = QUIZ_KIND_LABEL[kind];
  const KindIcon = kind === "validation" ? Award : ClipboardList;

  const [tests, setTests] = useState<PositioningTestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const questions = useQuestionList<EditorItem>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const csvInput = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      setTests(await listPositioningTests(companyId, kind));
    } catch (err) {
      console.error(err);
      toast.error(`Impossible de charger les ${plural.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [companyId, kind]);

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    questions.reset([EMPTY_QUESTION()]);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = async (test: PositioningTestRow) => {
    setEditingId(test.id);
    setTitle(test.title);
    setError(null);
    questions.reset([]);
    setDialogOpen(true);
    try {
      questions.reset(toItems(await getPositioningQuestions(test.id)));
    } catch (err) {
      console.error(err);
      setError("Impossible de charger les questions.");
    }
  };

  const updateOptions = (qIndex: number, map: (options: QuizQuestionDraft["options"]) => QuizQuestionDraft["options"]) =>
    questions.update(qIndex, (q) => ({ options: map(q.options) }));

  // Les questions importées remplacent l'éditeur s'il ne contient que des
  // questions vides (nouveau quiz), sinon elles s'ajoutent à la suite.
  const handleCsvImport = async (file: File) => {
    try {
      const { questions: imported, errors } = await parseQuizCsv(file);
      if (!imported.length) {
        setError(errors.length ? `Aucune question importée.\n${errors.slice(0, 5).join("\n")}` : "Le fichier ne contient aucune question.");
        return;
      }
      const kept = questions.items.filter((q) => q.kind === "section" || q.question.trim() || q.options.some((o) => o.label.trim()));
      questions.reset([...kept, ...toItems(imported)]);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
      setError(errors.length ? `${errors.length} ligne${errors.length > 1 ? "s" : ""} ignorée${errors.length > 1 ? "s" : ""} :\n${errors.slice(0, 5).join("\n")}${errors.length > 5 ? "\n…" : ""}` : null);
      toast.success(`${imported.length} question${imported.length > 1 ? "s" : ""} importée${imported.length > 1 ? "s" : ""}. Vérifiez puis enregistrez.`);
    } catch (err) {
      console.error(err);
      setError("Impossible de lire ce fichier CSV.");
    }
  };

  const handleSave = async () => {
    if (!user || !title.trim() || saving) return;
    const { drafts, error: structureError } = toDrafts(questions.items);
    if (structureError) { setError(structureError); return; }
    for (const [i, q] of drafts.entries()) {
      if (q.options.filter((o) => o.label.trim()).length < 2) {
        setError(`La question ${i + 1} doit avoir au moins deux réponses.`);
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const testId = editingId ?? await createPositioningTest(companyId, title.trim(), user.id, kind);
      if (editingId) await renamePositioningTest(testId, title.trim());
      await savePositioningQuestions(testId, drafts);
      setDialogOpen(false);
      await load();
      toast.success(`${singular} enregistré.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (test: PositioningTestRow) => {
    if (!confirm(`Supprimer "${test.title}" ? Les résultats des collaborateurs seront aussi supprimés.`)) return;
    try {
      await deletePositioningTest(test.id);
      setTests((rows) => rows.filter((r) => r.id !== test.id));
    } catch (err) {
      console.error(err);
      toast.error("Impossible de supprimer ce quiz.");
    }
  };

  const handleToggle = async (test: PositioningTestRow, visible: boolean) => {
    setTests((rows) => rows.map((r) => (r.id === test.id ? { ...r, isVisible: visible } : r)));
    try {
      await togglePositioningTestVisibility(test.id, visible);
    } catch (err) {
      console.error(err);
      toast.error("Impossible de mettre à jour la visibilité.");
      setTests((rows) => rows.map((r) => (r.id === test.id ? { ...r, isVisible: !visible } : r)));
    }
  };

  return (
    <div className="space-y-5 pt-2">
      <Toolbar summary={`${tests.length} ${tests.length > 1 ? plural.toLowerCase() : singular.toLowerCase()}`}>
        <HueButton Icon={Plus} onClick={openCreate}>Créer un quiz</HueButton>
      </Toolbar>

      {loading && <Loading />}
      {!loading && !tests.length && (
        <EmptyState Icon={KindIcon} title="Aucun quiz pour l'instant" hint={KIND_DESCRIPTION[kind]}
          action={<HueButton Icon={Plus} onClick={openCreate}>Créer un quiz</HueButton>} />
      )}

      <ItemList>
        {tests.map((t, i) => (
          <ItemCard key={t.id} index={i} Icon={KindIcon} title={t.title} onClick={() => void openEdit(t)}
            pills={<Pill Icon={HelpCircle}>{t.questionCount} question{t.questionCount > 1 ? "s" : ""}</Pill>}
            actions={<>
              <VisibilityToggle checked={t.isVisible} onChange={(v) => void handleToggle(t, v)} />
              <IconAction Icon={Pencil} onClick={() => void openEdit(t)} title="Modifier" />
              <IconAction Icon={Trash2} tone="danger" onClick={() => void handleDelete(t)} title="Supprimer" />
            </>} />
        ))}
      </ItemList>

      <Dialog open={dialogOpen} onOpenChange={(v) => !saving && setDialogOpen(v)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHero Icon={KindIcon} title={editingId ? "Modifier le quiz" : `Nouveau ${singular.toLowerCase()}`}
            desc={`${KIND_DESCRIPTION[kind]} Choisissez le type de chaque question (choix unique ou multiple) et donnez des points à chaque réponse : le total classe les apprenants. Sans aucun point, la question n'est pas notée. Les sections regroupent les questions qui les suivent.`} />

          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du quiz" className="w-full rounded-[4px] px-4 py-3 text-base font-semibold g-input" />

          <div className="mt-2">
            <KitHeading right={
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={downloadQuizCsvTemplate} className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-70" style={{ color: th.fg3 }}
                  title="Format : section;description_section;question;type;reponse_1;points_1;…;reponse_6;points_6;explication">
                  <Download className="w-3.5 h-3.5" />Modèle CSV
                </button>
                <GhostButton sm Icon={Upload} onClick={() => csvInput.current?.click()}>Importer un CSV</GhostButton>
                <input ref={csvInput} type="file" accept=".csv,text/csv" className="hidden"
                  onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void handleCsvImport(file); }} />
              </div>
            }>Questions ({questions.items.filter((q) => q.kind === "question").length}) · {formatPoints(questions.items.filter((q) => q.kind === "question").reduce((t, q) => t + questionMaxPoints(q), 0))} au total</KitHeading>
          </div>

          <div className="space-y-4">
            {questions.items.map((q, qIndex) => {
              const before = questions.items.slice(0, qIndex + 1);
              const n = before.filter((x) => x.kind === q.kind).length;
              if (q.kind === "section") return (
                <div key={q._key} ref={questions.registerNode(q._key)} className={qIndex ? "pt-4" : ""}>
                  <div className="rounded-[8px] p-4" style={{ background: h.alpha(0.12), border: `1px solid ${h.alpha(0.35)}` }}>
                    <QuestionCardHeader index={qIndex} count={questions.items.length} n={n} noun="la section"
                      label={<span className="inline-flex items-center gap-1.5"><Heading className="w-3.5 h-3.5" />Section</span>}
                      onMove={(delta) => questions.move(qIndex, delta)} onRemove={() => questions.remove(qIndex)} />
                    <input value={q.title} onChange={(e) => questions.update(qIndex, { title: e.target.value })} placeholder="Titre de la section"
                      className="w-full rounded-[4px] px-3.5 py-2.5 text-base font-black g-input mb-2" />
                    <input value={q.description} onChange={(e) => questions.update(qIndex, { description: e.target.value })} placeholder="Une phrase pour présenter la section (optionnel)"
                      className="w-full rounded-[4px] px-3.5 py-2 text-sm g-input" />
                  </div>
                </div>
              );
              const max = questionMaxPoints(q);
              return (
              <div key={q._key} ref={questions.registerNode(q._key)}>
                <SubCard>
                  <QuestionCardHeader index={qIndex} count={questions.items.length} n={n}
                    label={<span className="inline-flex items-center gap-2">Question<Pill>{max ? `${formatPoints(max)} max` : "Non notée"}</Pill></span>}
                    onMove={(delta) => questions.move(qIndex, delta)} onRemove={() => questions.remove(qIndex)} />
                  <input value={q.question} onChange={(e) => questions.update(qIndex, { question: e.target.value })} placeholder="Intitulé de la question"
                    className="w-full rounded-[4px] px-3.5 py-2.5 text-sm font-semibold g-input mb-3" />
                  <div className="flex items-center gap-1 mb-3" role="radiogroup" aria-label="Type de question">
                    {(["single", "multiple"] as QuizQuestionType[]).map((t) => (
                      <button key={t} type="button" role="radio" aria-checked={q.type === t} onClick={() => questions.update(qIndex, { type: t })}
                        className="text-xs font-bold px-3 py-1.5 rounded-[4px] transition-colors"
                        style={q.type === t ? { background: h.gradient, color: "#000" } : { color: th.fg2, border: `1px solid ${th.sep}` }}>
                        {QUESTION_TYPE_LABEL[t]}
                      </button>
                    ))}
                    <span className="text-[11px] ml-2" style={{ color: th.fg3 }}>{q.type === "multiple" ? "Les points des réponses cochées s'additionnent." : "Une seule réponse possible."}</span>
                  </div>
                  <div className="space-y-2 mb-3">
                    {q.options.map((o, oIndex) => (
                      <div key={oIndex} className="flex items-center gap-2">
                        <input value={o.label} onChange={(e) => updateOptions(qIndex, (opts) => opts.map((x, j) => (j === oIndex ? { ...x, label: e.target.value } : x)))}
                          placeholder={`Réponse ${oIndex + 1}`} className="flex-1 rounded-[4px] px-3 py-2 text-sm g-input"
                          style={o.points > 0 ? { borderColor: "rgba(106,222,177,0.55)" } : undefined} />
                        <PointsInput value={o.points} onChange={(points) => updateOptions(qIndex, (opts) => opts.map((x, j) => (j === oIndex ? { ...x, points } : x)))} />
                        <IconAction Icon={Trash2} onClick={() => updateOptions(qIndex, (opts) => opts.filter((_, j) => j !== oIndex))} title="Supprimer la réponse" />
                      </div>
                    ))}
                    <button type="button" onClick={() => updateOptions(qIndex, (opts) => [...opts, EMPTY_OPTION()])}
                      className="inline-flex items-center gap-1 text-sm font-semibold hover:opacity-70" style={{ color: h.text }}><Plus className="w-3.5 h-3.5" />Ajouter une réponse</button>
                  </div>
                  <textarea value={q.explanation} onChange={(e) => questions.update(qIndex, { explanation: e.target.value })} placeholder="Explication affichée après réponse (optionnel)"
                    rows={2} className="w-full rounded-[4px] px-3 py-2 text-xs g-input resize-none" />
                  {!max && <p className="text-[11px] mt-2" style={{ color: th.fg3 }}>Aucune réponse ne rapporte de point : question d'auto-évaluation, hors score.</p>}
                </SubCard>
              </div>
              );
            })}
            {!questions.items.length && <p className="text-sm" style={{ color: th.fg3 }}>Aucune question pour l'instant.</p>}
          </div>

          {error && <ErrorText><span className="whitespace-pre-line">{error}</span></ErrorText>}
          <StickyEditorBar onAdd={() => questions.add(EMPTY_QUESTION())}
            extra={<GhostButton Icon={Heading} onClick={() => questions.add(EMPTY_SECTION())}>Ajouter une section</GhostButton>}>
            <HueButton onClick={handleSave} disabled={!title.trim() || saving}>{saving ? "Enregistrement..." : "Enregistrer"}</HueButton>
          </StickyEditorBar>
        </DialogContent>
      </Dialog>
    </div>
  );
}
