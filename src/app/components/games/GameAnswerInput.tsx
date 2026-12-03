// Saisie de la réponse sur l'appareil du collaborateur, selon le type de la
// question. Les choix simples (tuile, cran d'échelle) partent au toucher ;
// les saisies plus longues (texte, curseur, épingle, ordre) se valident.
import { useEffect, useState, type ReactNode } from "react";
import { Reorder, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, Send } from "lucide-react";
import { OptionTile, OptionGrid, optionGradient } from "@/app/components/games/GameKit";
import { PinImage } from "@/app/components/games/GameVisuals";
import { HUES } from "@/app/components/entreprise/EntrepriseKit";
import { cx } from "@/app/lib/cx";
import {
  TYPE_ANSWER_MAX, WORD_CLOUD_MAX, OPEN_ENDED_MAX, IDEA_MAX, MAX_IDEAS, formatNumber,
  type PublicQuestion, type AnswerValue,
} from "@/app/lib/entreprise/companyGames";

const FIELD = "w-full rounded-[6px] border border-white/25 bg-white/[0.08] px-4 py-3 text-lg text-white placeholder:text-white/40 outline-none focus:border-white";

function SubmitButton({ onClick, disabled, children = "Valider" }: { onClick: () => void; disabled?: boolean; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="sweep w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-[2px] bg-white text-black text-base font-semibold disabled:opacity-40 disabled:pointer-events-none">
      <Send className="w-4 h-4" />{children}
    </button>
  );
}

function TextAnswer({ max, placeholder, multiline, onSubmit, disabled }: {
  max: number; placeholder: string; multiline?: boolean; onSubmit: (text: string) => void; disabled: boolean;
}) {
  const [text, setText] = useState("");
  const ok = text.trim().length > 0;
  const send = () => { if (ok && !disabled) onSubmit(text.trim()); };
  return (
    <div className="space-y-3">
      {multiline
        ? <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={max} rows={4} autoFocus placeholder={placeholder} className={cx(FIELD, "resize-none")} />
        : <input value={text} onChange={(e) => setText(e.target.value)} maxLength={max} autoFocus placeholder={placeholder} className={FIELD}
            enterKeyHint="send" onKeyDown={(e) => { if (e.key === "Enter") send(); }} />}
      <div className="flex justify-end text-xs text-white/45 tabular-nums">{text.length} / {max}</div>
      <SubmitButton onClick={send} disabled={!ok || disabled} />
    </div>
  );
}

function IdeasAnswer({ onSubmit, disabled }: { onSubmit: (ideas: string[]) => void; disabled: boolean }) {
  const [ideas, setIdeas] = useState<string[]>(Array.from({ length: MAX_IDEAS }, () => ""));
  const filled = ideas.map((i) => i.trim()).filter(Boolean);
  return (
    <div className="space-y-3">
      {ideas.map((idea, i) => (
        <input key={i} value={idea} maxLength={IDEA_MAX} autoFocus={i === 0} placeholder={`Idée ${i + 1}${i ? " (facultative)" : ""}`} className={FIELD}
          onChange={(e) => setIdeas((list) => list.map((x, j) => (j === i ? e.target.value : x)))} />
      ))}
      <SubmitButton onClick={() => filled.length && onSubmit(filled)} disabled={!filled.length || disabled}>
        Envoyer {filled.length > 1 ? `mes ${filled.length} idées` : "mon idée"}
      </SubmitButton>
    </div>
  );
}

function SliderAnswer({ q, onSubmit, disabled }: { q: PublicQuestion; onSubmit: (v: number) => void; disabled: boolean }) {
  const { min, max, step, unit } = q.slider ?? { min: 0, max: 100, step: 1, unit: "" };
  const mid = min + Math.round((max - min) / 2 / step) * step;
  const [value, setValue] = useState(mid);
  const decimals = (String(step).split(".")[1] ?? "").length;
  return (
    <div className="space-y-6">
      <p className="text-center text-5xl font-black tabular-nums">{formatNumber(value, decimals)}<span className="text-2xl text-white/60">{unit ? ` ${unit}` : ""}</span></p>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => setValue(Number(e.target.value))}
        className="w-full h-3 cursor-pointer" style={{ accentColor: HUES.violet[0] }} aria-label="Valeur" />
      <div className="flex justify-between text-sm font-bold text-white/60 tabular-nums">
        <span>{formatNumber(min)}{unit && ` ${unit}`}</span><span>{formatNumber(max)}{unit && ` ${unit}`}</span>
      </div>
      <SubmitButton onClick={() => onSubmit(Number(value.toFixed(Math.min(decimals, 6))))} disabled={disabled} />
    </div>
  );
}

function PinAnswer({ src, onSubmit, disabled }: { src: string; onSubmit: (p: { x: number; y: number }) => void; disabled: boolean }) {
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  return (
    <div className="space-y-4">
      <PinImage src={src} pins={pin ? [{ ...pin, tone: "me" }] : []} onPick={disabled ? undefined : setPin} maxHeight="52vh" />
      <p className="text-center text-sm text-white/60">{pin ? "Touche ailleurs pour déplacer ton épingle." : "Touche l'image pour poser ton épingle."}</p>
      <SubmitButton onClick={() => pin && onSubmit(pin)} disabled={!pin || disabled} />
    </div>
  );
}

function OrderAnswer({ items, onSubmit, disabled }: { items: string[]; onSubmit: (order: string[]) => void; disabled: boolean }) {
  const reduce = useReducedMotion();
  const [order, setOrder] = useState(items);
  useEffect(() => setOrder(items), [items.join("\u0000")]);
  const move = (i: number, delta: -1 | 1) => setOrder((list) => {
    const j = i + delta;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  return (
    <div className="space-y-4">
      <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-2.5">
        {order.map((item, i) => (
          <Reorder.Item key={item} value={item} drag={!reduce && !disabled ? "y" : false}
            className="flex items-center gap-2.5 min-h-[72px] rounded-[10px] p-3 pl-1.5 text-lg text-black font-extrabold touch-none cursor-grab active:cursor-grabbing"
            style={{ background: optionGradient(items.indexOf(item)) }}>
            <GripVertical className="w-5 h-5 shrink-0 text-black/50" />
            <span className="w-9 h-9 shrink-0 rounded-[4px] bg-black text-white text-base font-black flex items-center justify-center">{i + 1}</span>
            <span className="flex-1 min-w-0 break-words">{item}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter"
              className="w-9 h-9 shrink-0 rounded-[4px] bg-black/10 flex items-center justify-center disabled:opacity-25"><ArrowUp className="w-4 h-4" /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label="Descendre"
              className="w-9 h-9 shrink-0 rounded-[4px] bg-black/10 flex items-center justify-center disabled:opacity-25"><ArrowDown className="w-4 h-4" /></button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <p className="text-center text-sm text-white/60">Fais glisser les éléments ou utilise les flèches, du premier au dernier.</p>
      <SubmitButton onClick={() => onSubmit(order)} disabled={disabled} />
    </div>
  );
}

// Crans d'une échelle (1 à N) ou du NPS (0 à 10) : la réponse part au toucher.
function ScaleAnswer({ values, colorAt, minLabel, maxLabel, onSubmit, disabled }: {
  values: number[]; colorAt: (i: number) => string; minLabel?: string; maxLabel?: string; onSubmit: (v: number) => void; disabled: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className={cx("grid gap-2", values.length > 7 && "grid-cols-6 sm:grid-cols-11")}
        style={values.length <= 7 ? { gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` } : undefined}>
        {values.map((v, i) => (
          <button key={v} type="button" onClick={() => onSubmit(v)} disabled={disabled}
            className="aspect-square min-h-12 rounded-[8px] text-black text-2xl font-black active:scale-95 transition-transform disabled:opacity-40"
            style={{ background: colorAt(i) }}>
            {v}
          </button>
        ))}
      </div>
      {(minLabel || maxLabel) && (
        <div className="flex justify-between gap-4 text-sm font-semibold text-white/65">
          <span>{minLabel}</span><span className="text-right">{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

const npsColor = (v: number) => `linear-gradient(135deg,${(v <= 6 ? HUES.peach : v <= 8 ? HUES.amber : HUES.teal).join(",")})`;

export function AnswerInput({ q, onSubmit, disabled, spectator }: {
  q: PublicQuestion; onSubmit: (a: AnswerValue) => void; disabled: boolean; spectator?: boolean;
}) {
  if (spectator) {
    return q.type === "quiz" || q.type === "true_false" || q.type === "poll"
      ? <OptionGrid count={q.options.length}>{q.options.map((label, i) => <OptionTile key={i} index={i} label={label} />)}</OptionGrid>
      : null;
  }
  switch (q.type) {
    case "quiz": case "true_false": case "poll":
      return (
        <OptionGrid count={q.options.length}>
          {q.options.map((label, i) => <OptionTile key={i} index={i} label={label} onClick={() => onSubmit({ option: i })} disabled={disabled} />)}
        </OptionGrid>
      );
    case "type_answer":
      return <TextAnswer max={TYPE_ANSWER_MAX} placeholder="Ta réponse" onSubmit={(text) => onSubmit({ text })} disabled={disabled} />;
    case "word_cloud":
      return <TextAnswer max={WORD_CLOUD_MAX} placeholder="Un ou deux mots" onSubmit={(text) => onSubmit({ text })} disabled={disabled} />;
    case "open_ended":
      return <TextAnswer max={OPEN_ENDED_MAX} placeholder="Ta réponse (elle s'affichera sans ton nom)" multiline onSubmit={(text) => onSubmit({ text })} disabled={disabled} />;
    case "brainstorm":
      return <IdeasAnswer onSubmit={(ideas) => onSubmit({ ideas })} disabled={disabled} />;
    case "slider":
      return <SliderAnswer q={q} onSubmit={(value) => onSubmit({ value })} disabled={disabled} />;
    case "pin_answer": case "drop_pin":
      return q.image ? <PinAnswer src={q.image} onSubmit={(p) => onSubmit(p)} disabled={disabled} /> : null;
    case "puzzle":
      return <OrderAnswer items={q.items} onSubmit={(order) => onSubmit({ order })} disabled={disabled} />;
    case "scale": {
      const steps = q.scale?.steps ?? 5;
      return <ScaleAnswer values={Array.from({ length: steps }, (_, i) => i + 1)} colorAt={(i) => optionGradient(i)}
        minLabel={q.scale?.minLabel} maxLabel={q.scale?.maxLabel} onSubmit={(value) => onSubmit({ value })} disabled={disabled} />;
    }
    case "nps":
      return <ScaleAnswer values={Array.from({ length: 11 }, (_, i) => i)} colorAt={npsColor}
        minLabel={q.scale?.minLabel} maxLabel={q.scale?.maxLabel} onSubmit={(value) => onSubmit({ value })} disabled={disabled} />;
    default:
      return null;
  }
}
