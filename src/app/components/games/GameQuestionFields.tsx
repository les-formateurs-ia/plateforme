// Édition d'une question de quiz live : intitulé, 2 à 6 réponses (une ou
// plusieurs bonnes), temps de réponse, points doubles, explication montrée à
// la correction. Utilisé par l'éditeur du jeu et par le pupitre en direct.
import { CheckCircle2, Circle, Plus, Trash2, Zap } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { HueSegmented, HueCheckbox, IconAction, SUCCESS } from "@/app/components/entreprise/EntrepriseKit";
import { OPTION_LETTERS, optionGradient } from "@/app/components/games/GameKit";
import { GAME_MAX_OPTIONS, GAME_MIN_OPTIONS, GAME_TIME_LIMITS, type GameQuestion } from "@/app/lib/entreprise/companyGames";

export function GameQuestionFields({ q, onChange, autoFocus }: { q: GameQuestion; onChange: (patch: Partial<GameQuestion>) => void; autoFocus?: boolean }) {
  const th = useTh();
  const setOption = (i: number, patch: Partial<GameQuestion["options"][number]>) =>
    onChange({ options: q.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });

  return (
    <div className="space-y-3">
      <textarea value={q.question} autoFocus={autoFocus} onChange={(e) => onChange({ question: e.target.value })} placeholder="Intitulé de la question"
        rows={2} className="w-full rounded-[4px] px-3.5 py-2.5 text-sm font-semibold g-input resize-none" />

      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2 rounded-[6px] p-1.5 pr-2" style={{ border: `1px solid ${o.correct ? "rgba(63,191,143,0.6)" : th.inputB}` }}>
            <span className="w-8 h-8 shrink-0 rounded-[4px] flex items-center justify-center text-sm font-black text-black" style={{ background: optionGradient(i) }}>{OPTION_LETTERS[i]}</span>
            <input value={o.label} onChange={(e) => setOption(i, { label: e.target.value })} placeholder={`Réponse ${OPTION_LETTERS[i]}`}
              className="flex-1 min-w-0 bg-transparent text-sm outline-none" style={{ color: th.fg }} />
            <button type="button" onClick={() => setOption(i, { correct: !o.correct })} title={o.correct ? "Bonne réponse (cliquer pour retirer)" : "Marquer comme bonne réponse"}
              className="shrink-0 transition-transform hover:scale-110">
              {o.correct ? <CheckCircle2 className="w-5 h-5" style={{ color: SUCCESS }} /> : <Circle className="w-5 h-5" style={{ color: th.fg3 }} />}
            </button>
            <IconAction Icon={Trash2} onClick={() => onChange({ options: q.options.filter((_, j) => j !== i) })}
              disabled={q.options.length <= GAME_MIN_OPTIONS} title="Supprimer la réponse" />
          </div>
        ))}
      </div>
      {q.options.length < GAME_MAX_OPTIONS && (
        <button type="button" onClick={() => onChange({ options: [...q.options, { label: "", correct: false }] })}
          className="inline-flex items-center gap-1 text-sm font-semibold hover:opacity-70" style={{ color: th.fg }}>
          <Plus className="w-3.5 h-3.5" />Ajouter une réponse
        </button>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: th.fg2 }}>
          Temps
          <HueSegmented value={String(q.timeLimit)} onChange={(v) => onChange({ timeLimit: Number(v) })}
            options={GAME_TIME_LIMITS.map((s) => ({ value: String(s), label: `${s} s` }))} />
        </span>
        <HueCheckbox checked={q.doublePoints} onChange={(v) => onChange({ doublePoints: v })}>
          <Zap className="w-3.5 h-3.5" />Points doubles
        </HueCheckbox>
      </div>

      <textarea value={q.explanation} onChange={(e) => onChange({ explanation: e.target.value })} placeholder="Explication affichée à la correction (optionnel)"
        rows={2} className="w-full rounded-[4px] px-3 py-2 text-xs g-input resize-none" />
    </div>
  );
}
