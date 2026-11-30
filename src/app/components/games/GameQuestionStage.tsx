// Contenu d'une question en cours sur le pupitre du formateur et l'écran
// projeté, selon son type : tuiles de réponse, image à épingles, nuage de
// mots, répartition… Les résultats sont calculés à partir de toutes les
// réponses (lisibles par le staff seulement) ; la correction (bonne réponse)
// vient de la partie, publiée par la base.
import { OptionTile, OptionGrid } from "@/app/components/games/GameKit";
import {
  PinImage, QuestionImage, SlideView, WordCloud, TextWall, IdeaWall, TextBars, OrderList, ScaleBars, SliderTrack, EmptyResults, type Pin,
} from "@/app/components/games/GameVisuals";
import { HUES } from "@/app/components/entreprise/EntrepriseKit";
import {
  choiceCounts, groupTexts, normalizeAnswer, average, npsScore, formatNumber, isScored, isPin,
  type PublicQuestion, type GameReveal, type GameAnswer,
} from "@/app/lib/entreprise/companyGames";

const NPS_COLORS = Array.from({ length: 11 }, (_, i) =>
  i <= 6 ? `linear-gradient(180deg,${HUES.peach[1]},${HUES.peach[0]})`
  : i <= 8 ? `linear-gradient(180deg,${HUES.amber[1]},${HUES.amber[0]})`
  : `linear-gradient(180deg,${HUES.teal[0]},${HUES.teal[1]})`);

const texts = (answers: GameAnswer[]) => answers.map((a) => a.value?.text ?? "").filter(Boolean);
const numbers = (answers: GameAnswer[]) => answers.map((a) => a.value?.value).filter((v): v is number => typeof v === "number");

// Chiffre clé affiché à côté de la question une fois corrigée (ou en direct
// pour les questions d'avis).
export function questionHeadline(q: PublicQuestion, answers: GameAnswer[]): { value: string; label: string } {
  if (isScored(q.type)) {
    const share = answers.length ? Math.round((answers.filter((a) => a.isCorrect).length / answers.length) * 100) : 0;
    return { value: `${share}%`, label: "de bonnes réponses" };
  }
  if (q.type === "scale") {
    const avg = average(numbers(answers));
    return { value: avg === null ? "—" : formatNumber(avg), label: `moyenne sur ${q.scale?.steps ?? 5}` };
  }
  if (q.type === "nps") {
    const { score } = npsScore(numbers(answers));
    return { value: score === null ? "—" : `${score > 0 ? "+" : ""}${score}`, label: "score NPS" };
  }
  return { value: String(answers.length), label: `réponse${answers.length > 1 ? "s" : ""}` };
}

// live : montrer les réponses avant la correction (pupitre, et écran projeté
// pour les questions d'avis). reveal : la correction de cette question.
export function QuestionBody({ q, reveal, answers, live, big, withImage = true }: {
  q: PublicQuestion; reveal: GameReveal | null; answers: GameAnswer[]; live: boolean; big?: boolean;
  withImage?: boolean; // false : l'écran affiche lui-même l'image, sous l'intitulé
}) {
  const show = live || !!reveal;
  const image = withImage && q.image && !isPin(q.type) && q.type !== "slide" ? <QuestionImage src={q.image} big={big} /> : null;
  const body = (() => {
    switch (q.type) {
      case "slide":
        return <SlideView q={q} big={big} />;

      case "quiz": case "true_false": case "poll": {
        const counts = choiceCounts(q.options.length, answers);
        const scored = q.type !== "poll";
        return (
          <OptionGrid count={q.options.length} big={big}>
            {q.options.map((label, i) => (
              <OptionTile key={i} index={i} label={label} size={big ? "lg" : "md"}
                state={reveal && scored ? (reveal.correct.includes(i) ? "correct" : "dim") : "idle"}
                count={show ? counts[i] : undefined} total={show ? answers.length : undefined} />
            ))}
          </OptionGrid>
        );
      }

      case "type_answer": {
        const accepted = new Set((reveal?.accepted ?? []).map(normalizeAnswer));
        return (
          <div className="space-y-4">
            {reveal && (
              <p className={big ? "text-3xl font-extrabold" : "text-lg font-extrabold"}>
                <span className="text-white/55 font-bold">{reveal.accepted.length > 1 ? "Réponses acceptées : " : "Réponse attendue : "}</span>
                {reveal.accepted.join(" · ")}
              </p>
            )}
            {show
              ? <TextBars big={big} rows={groupTexts(texts(answers)).map((g) => ({ ...g, good: reveal ? accepted.has(normalizeAnswer(g.text)) : undefined }))} />
              : <EmptyResults big={big}>Les participants tapent leur réponse sur leur appareil.</EmptyResults>}
          </div>
        );
      }

      case "slider":
        return q.slider && (
          <SliderTrack big={big} min={q.slider.min} max={q.slider.max} unit={q.slider.unit}
            values={show ? numbers(answers) : []} correct={reveal?.value ?? null} tolerance={reveal?.tolerance ?? 0} />
        );

      case "pin_answer": case "drop_pin": {
        if (!q.image) return null;
        const pins: Pin[] = show ? answers.flatMap((a) => (a.value?.x !== undefined && a.value?.y !== undefined
          ? [{ x: a.value.x, y: a.value.y, tone: reveal && q.type === "pin_answer" ? (a.isCorrect ? "good" : "bad") : "neutral" } as Pin]
          : [])) : [];
        return <PinImage src={q.image} pins={pins} zone={reveal?.zone} maxHeight={big ? "62vh" : "46vh"} />;
      }

      case "puzzle": {
        if (reveal) {
          const good = answers.filter((a) => a.isCorrect).length;
          return (
            <div className="space-y-4">
              <OrderList items={reveal.order} big={big} good />
              <p className={big ? "text-center text-2xl text-white/75" : "text-center text-sm text-white/70"}>
                {good} sur {answers.length} ont trouvé le bon ordre
              </p>
            </div>
          );
        }
        return <OrderList items={q.items} numbered={false} big={big} />;
      }

      case "scale": {
        const steps = q.scale?.steps ?? 5;
        const values = numbers(answers);
        const counts = Array.from({ length: steps }, (_, i) => values.filter((v) => v === i + 1).length);
        return <ScaleBars big={big} labels={counts.map((_, i) => String(i + 1))} counts={show ? counts : counts.map(() => 0)}
          minLabel={q.scale?.minLabel} maxLabel={q.scale?.maxLabel} />;
      }

      case "nps": {
        const values = numbers(answers);
        const counts = Array.from({ length: 11 }, (_, i) => values.filter((v) => v === i).length);
        return <ScaleBars big={big} labels={counts.map((_, i) => String(i))} counts={show ? counts : counts.map(() => 0)} colors={NPS_COLORS}
          minLabel={q.scale?.minLabel} maxLabel={q.scale?.maxLabel} />;
      }

      case "word_cloud":
        return show ? <WordCloud big={big} words={groupTexts(texts(answers))} /> : <EmptyResults big={big} />;

      case "open_ended":
        return show ? <TextWall big={big} texts={texts(answers)} /> : <EmptyResults big={big} />;

      case "brainstorm":
        return show
          ? <IdeaWall big={big} ideas={groupTexts(answers.flatMap((a) => a.value?.ideas ?? []))} />
          : <EmptyResults big={big} />;
    }
  })();

  return (
    <div className={big ? "space-y-6" : "space-y-4"}>
      {image}
      {body}
    </div>
  );
}
