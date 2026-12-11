import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ClipboardList, Award, Trophy, SearchX } from "lucide-react";
import { useAuth } from "@/app/state/auth-context";
import { isStaff } from "@/app/lib/permissions";
import { HueProvider, PageHero, ChoiceButton, LetterBadge, CompletionPanel, HueButton, EmptyState, Loading, type Hue } from "@/app/components/entreprise/EntrepriseKit";
import { QuestionStepper } from "@/app/components/entreprise/QuestionStepper";
import {
  getPositioningTestForTaking, submitPositioningAttempt, positioningResult, buildPositioningAnswer, isScoredQuestion, formatPoints, QUIZ_KIND_LABEL,
  type PositioningResult,
  type PositioningQuestionForStudent, type CompanyQuizKind,
} from "@/app/lib/entreprise/companyPositioning";

export function CompanyPositioningTestPage() {
  const navigate = useNavigate();
  const { user, companyId, role } = useAuth();
  // Un membre du staff n'a pas de companyId sur son propre profil : s'il
  // atteint cette page (aperçu depuis CompanyPreviewPage), on calcule le
  // score localement sans écrire en base — la RLS (same_company()) refuserait
  // de toute façon l'insert pour un compte staff.
  const isPreview = isStaff(role) && !companyId;
  const { testId } = useParams<{ testId: string }>();

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<CompanyQuizKind>("positioning");
  const [questions, setQuestions] = useState<PositioningQuestionForStudent[]>([]);
  // Réponses cochées par question (une seule en choix unique).
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  // Résultat (points, maximum, %) une fois le quiz envoyé.
  const [result, setResult] = useState<PositioningResult | null>(null);
  const finished = result !== null;
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!testId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await getPositioningTestForTaking(testId);
        if (cancelled) return;
        setTitle(result.title);
        setKind(result.kind);
        setQuestions(result.questions);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [testId]);

  const select = (q: PositioningQuestionForStudent, optionId: string) => setAnswers((prev) => {
    const current = prev[q.id] ?? [];
    if (q.type === "single") return { ...prev, [q.id]: [optionId] };
    return { ...prev, [q.id]: current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId] };
  });

  const handleSubmit = async () => {
    if (!user || !testId || submitting) return;
    setSubmitting(true);
    try {
      const payload = questions.map((q) => buildPositioningAnswer(q, answers[q.id] ?? []));
      if (isPreview) {
        setResult(positioningResult(payload));
        return;
      }
      if (!companyId) return;
      setResult(await submitPositioningAttempt(testId, companyId, user.id, payload));
    } finally {
      setSubmitting(false);
    }
  };

  const answeredQ = (q: PositioningQuestionForStudent) => (answers[q.id]?.length ?? 0) > 0;
  const allAnswered = questions.length > 0 && questions.every(answeredQ);

  const style: { hue: Hue; Icon: typeof Award } = kind === "validation" ? { hue: "amber", Icon: Award } : { hue: "blue", Icon: ClipboardList };
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/"));
  const question = questions[current];
  // Section en cours : la dernière ouverte au plus tard à cette question.
  const sectionStarts = questions.map((q, i) => (q.section ? i : -1)).filter((i) => i >= 0);
  const sectionIndex = sectionStarts.filter((i) => i <= current).length - 1;
  const currentSection = sectionIndex >= 0 ? questions[sectionStarts[sectionIndex]].section : null;

  return (
    <HueProvider hue={style.hue}>
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
        <PageHero back={{ label: "Retour", onClick: goBack }} eyebrow={QUIZ_KIND_LABEL[kind].singular} title={title || QUIZ_KIND_LABEL[kind].singular}
          desc={!finished && questions.length ? `${questions.length} question${questions.length > 1 ? "s" : ""} · une seule tentative` : undefined} Icon={style.Icon} />

        {loading && <Loading />}

        {!loading && finished && (
          <CompletionPanel Icon={Trophy} title="Quiz terminé" big={result.maxPoints > 0 ? formatPoints(result.points) : undefined}
            message={`${result.maxPoints > 0 ? `Sur ${formatPoints(result.maxPoints)} possibles (${result.score} %). ` : ""}${isPreview ? "Aperçu — réponses non enregistrées." : "Tes réponses sont enregistrées. Merci !"}`}>
            <HueButton onClick={goBack}>Revenir à mon espace</HueButton>
          </CompletionPanel>
        )}

        {!loading && !finished && !questions.length && <EmptyState Icon={SearchX} title="Ce quiz ne contient pas encore de question" />}

        {!loading && !finished && question && (
          <QuestionStepper index={current} total={questions.length} answered={questions.map(answeredQ)} onJump={setCurrent}
            question={question.question}
            hint={[
              question.type === "multiple" ? "Plusieurs réponses possibles." : "Une seule réponse possible.",
              isScoredQuestion(question) ? "" : "Pas de bonne ou de mauvaise réponse : choisis ce qui te correspond.",
            ].filter(Boolean).join(" ")}
            section={currentSection ? { label: `Section ${sectionIndex + 1} sur ${sectionStarts.length}`, ...currentSection } : null}
            canNext={current === questions.length - 1 ? allAnswered : answeredQ(question)}
            submitting={submitting} submitLabel="Valider mes réponses" onSubmit={() => void handleSubmit()}>
            <div className="grid sm:grid-cols-2 gap-3">
              {question.options.map((o, i) => {
                const active = (answers[question.id] ?? []).includes(o.id);
                return (
                  <ChoiceButton key={o.id} big active={active} onClick={() => select(question, o.id)}
                    indicator={<LetterBadge letter={String.fromCharCode(65 + i)} active={active} />}>
                    {o.label}
                  </ChoiceButton>
                );
              })}
            </div>
          </QuestionStepper>
        )}
      </div>
    </HueProvider>
  );
}
