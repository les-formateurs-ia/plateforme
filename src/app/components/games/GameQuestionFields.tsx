// Édition d'une question de jeu en direct, selon son type : intitulé, champs
// propres au type (réponses, curseur, zone sur l'image, ordre, échelle,
// diapositive…), image facultative, temps de réponse, points doubles et
// explication montrée à la correction. Utilisé par l'éditeur du jeu et par
// le pupitre en direct.
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Circle, ImagePlus, Loader2, Plus, RefreshCw, Trash2, Zap } from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { HueSegmented, HueCheckbox, IconAction, SUCCESS } from "@/app/components/entreprise/EntrepriseKit";
import { OPTION_LETTERS, optionGradient } from "@/app/components/games/GameKit";
import { cx } from "@/app/lib/cx";
import {
  GAME_MAX_OPTIONS, GAME_MIN_OPTIONS, GAME_TIME_LIMITS, GAME_MAX_ACCEPTED, GAME_MIN_ITEMS, GAME_MAX_ITEMS, GAME_MAX_BULLETS,
  SCALE_STEPS, GAME_TYPE_ENTRIES, isScored, isPin, videoSource, uploadGameImage, gameErrorMessage,
  type GameQuestion, type PinZone, type SlideLayout,
} from "@/app/lib/entreprise/companyGames";

type Patch = (patch: Partial<GameQuestion>) => void;
const INPUT = "w-full rounded-[4px] px-3 py-2 text-sm g-input";
const round2 = (n: number) => Math.round(n * 100) / 100;
const clampPct = (n: number) => Math.max(0, Math.min(100, n));

function Hint({ children }: { children: ReactNode }) {
  const th = useTh();
  return <p className="text-xs leading-relaxed" style={{ color: th.fg3 }}>{children}</p>;
}

function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  const th = useTh();
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: th.fg2 }}>{label}</span>
      {children}
    </label>
  );
}

// Liste de lignes de texte (réponses acceptées, éléments, puces), avec un minimum de lignes affichées.
function TextList({ items, onChange, min, max, placeholder, addLabel, ordered, badge }: {
  items: string[]; onChange: (items: string[]) => void; min: number; max: number; placeholder: (i: number) => string;
  addLabel: string; ordered?: boolean; badge?: (i: number) => ReactNode;
}) {
  const th = useTh();
  const rows = items.length >= min ? items : [...items, ...Array.from({ length: min - items.length }, () => "")];
  const set = (i: number, v: string) => onChange(rows.map((x, j) => (j === i ? v : x)));
  const move = (i: number, delta: -1 | 1) => {
    const j = i + delta;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {rows.map((item, i) => (
        <div key={i} className="flex items-center gap-2 rounded-[6px] p-1.5 pr-2" style={{ border: `1px solid ${th.inputB}` }}>
          {badge?.(i)}
          <input value={item} onChange={(e) => set(i, e.target.value)} placeholder={placeholder(i)}
            className="flex-1 min-w-0 bg-transparent text-sm outline-none px-1.5" style={{ color: th.fg }} />
          {ordered && <>
            <IconAction Icon={ArrowUp} onClick={() => move(i, -1)} disabled={i === 0} title="Monter" />
            <IconAction Icon={ArrowDown} onClick={() => move(i, 1)} disabled={i === rows.length - 1} title="Descendre" />
          </>}
          <IconAction Icon={Trash2} onClick={() => onChange(rows.filter((_, j) => j !== i))} disabled={rows.length <= Math.max(1, min)} title="Supprimer" />
        </div>
      ))}
      {rows.length < max && (
        <button type="button" onClick={() => onChange([...rows, ""])}
          className="inline-flex items-center gap-1 text-sm font-semibold hover:opacity-70" style={{ color: th.fg }}>
          <Plus className="w-3.5 h-3.5" />{addLabel}
        </button>
      )}
    </div>
  );
}

// ── Image ─────────────────────────────────────────────────────────────────

function useImageUpload(companyId: string, onUrl: (url: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      onUrl(await uploadGameImage(companyId, file));
    } catch (err) {
      setError(gameErrorMessage(err, "Impossible d'envoyer l'image."));
    } finally {
      setBusy(false);
    }
  };
  const field = (
    <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
      onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} />
  );
  return { open: () => input.current?.click(), busy, error, field };
}

function ImageField({ companyId, url, onChange, label = "Ajouter une image (facultatif)", hint }: {
  companyId: string; url: string; onChange: (url: string) => void; label?: string; hint?: string;
}) {
  const th = useTh();
  const up = useImageUpload(companyId, onChange);
  return (
    <div className="space-y-1.5">
      {url ? (
        <div className="flex items-center gap-3 rounded-[6px] p-2" style={{ border: `1px solid ${th.inputB}` }}>
          <img src={url} alt="" className="h-16 w-24 object-cover rounded-[4px]" />
          <span className="flex-1 text-xs" style={{ color: th.fg3 }}>Image affichée avec la question</span>
          <IconAction Icon={RefreshCw} onClick={up.open} disabled={up.busy} title="Remplacer l'image" />
          <IconAction Icon={Trash2} onClick={() => onChange("")} title="Retirer l'image" />
        </div>
      ) : (
        <button type="button" onClick={up.open} disabled={up.busy}
          className="w-full flex items-center justify-center gap-2 rounded-[6px] py-3 text-sm font-semibold transition-opacity hover:opacity-75 disabled:opacity-50"
          style={{ border: `1px dashed ${th.inputB}`, color: th.fg2 }}>
          {up.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}{up.busy ? "Envoi…" : label}
        </button>
      )}
      {hint && !url && <Hint>{hint}</Hint>}
      {up.error && <p className="text-xs" style={{ color: "#b4442b" }}>{up.error}</p>}
      {up.field}
    </div>
  );
}

// Zone correcte d'une question "Pointer sur l'image" : on la trace à la
// souris (ou au doigt) ; un simple clic pose une zone de 20 % autour du point.
function ZoneEditor({ src, zone, onChange, onReplace, busy }: {
  src: string; zone: PinZone | null; onChange: (z: PinZone) => void; onReplace: () => void; busy: boolean;
}) {
  const th = useTh();
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<PinZone | null>(null);
  const toPct = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: clampPct(((e.clientX - r.left) / r.width) * 100), y: clampPct(((e.clientY - r.top) / r.height) * 100) };
  };
  const shown = draft ?? zone;
  return (
    <div className="space-y-2">
      <div className="flex justify-center rounded-[6px] p-2" style={{ background: th.navA }}>
        <div ref={ref} className="relative inline-block select-none touch-none cursor-crosshair overflow-hidden rounded-[4px]"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = toPct(e);
            start.current = p;
            setDraft({ ...p, w: 0, h: 0 });
          }}
          onPointerMove={(e) => {
            const s = start.current;
            if (!s) return;
            const p = toPct(e);
            setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
          }}
          onPointerUp={(e) => {
            const s = start.current;
            if (!s) return;
            start.current = null;
            const p = toPct(e);
            const d = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
            const z = d.w < 2 || d.h < 2
              ? { x: Math.min(80, Math.max(0, p.x - 10)), y: Math.min(80, Math.max(0, p.y - 10)), w: 20, h: 20 }
              : d;
            setDraft(null);
            onChange({ x: round2(z.x), y: round2(z.y), w: round2(z.w), h: round2(z.h) });
          }}>
          <img src={src} alt="" draggable={false} className="block max-w-full max-h-[340px] h-auto" />
          {shown && shown.w > 0 && (
            <div className="absolute rounded-[3px] border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.4)] pointer-events-none"
              style={{ left: `${shown.x}%`, top: `${shown.y}%`, width: `${shown.w}%`, height: `${shown.h}%`, background: "rgba(106,222,177,0.3)" }} />
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Hint>{zone ? "Zone correcte enregistrée. Tracez-en une autre pour la remplacer." : "Tracez la zone correcte sur l'image (cliquer-glisser). Un simple clic pose une zone autour du point."}</Hint>
        <button type="button" onClick={onReplace} disabled={busy} className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-70 disabled:opacity-40" style={{ color: th.fg2 }}>
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}Changer d'image
        </button>
      </div>
    </div>
  );
}

function PinImageFields({ q, onChange, companyId }: { q: GameQuestion; onChange: Patch; companyId: string }) {
  const th = useTh();
  const up = useImageUpload(companyId, (url) => onChange({ image: url, zone: null }));
  if (!q.image) {
    return (
      <ImageField companyId={companyId} url="" onChange={(url) => onChange({ image: url, zone: null })} label="Choisir l'image (obligatoire)"
        hint={q.type === "pin_answer" ? "Une capture d'écran, un schéma, une carte… Vous y tracerez ensuite la zone correcte." : "Une carte, une matrice, un schéma… Chacun y posera son épingle."} />
    );
  }
  return (
    <>
      {q.type === "pin_answer"
        ? <ZoneEditor src={q.image} zone={q.zone} onChange={(zone) => onChange({ zone })} onReplace={up.open} busy={up.busy} />
        : (
          <div className="space-y-2">
            <div className="flex justify-center rounded-[6px] p-2" style={{ background: th.navA }}>
              <img src={q.image} alt="" className="block max-w-full max-h-[300px] h-auto rounded-[4px]" />
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={up.open} disabled={up.busy} className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-70" style={{ color: th.fg2 }}>
                <RefreshCw className="w-3.5 h-3.5" />Changer d'image
              </button>
            </div>
          </div>
        )}
      {up.error && <p className="text-xs" style={{ color: "#b4442b" }}>{up.error}</p>}
      {up.field}
    </>
  );
}

// ── Champs par type ───────────────────────────────────────────────────────

function ChoiceFields({ q, onChange, withCorrect }: { q: GameQuestion; onChange: Patch; withCorrect: boolean }) {
  const th = useTh();
  const setOption = (i: number, patch: Partial<GameQuestion["options"][number]>) =>
    onChange({ options: q.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2 rounded-[6px] p-1.5 pr-2"
            style={{ border: `1px solid ${withCorrect && o.correct ? "rgba(63,191,143,0.6)" : th.inputB}` }}>
            <span className="w-8 h-8 shrink-0 rounded-[4px] flex items-center justify-center text-sm font-black text-black" style={{ background: optionGradient(i) }}>{OPTION_LETTERS[i]}</span>
            <input value={o.label} onChange={(e) => setOption(i, { label: e.target.value })} placeholder={`Réponse ${OPTION_LETTERS[i]}`}
              className="flex-1 min-w-0 bg-transparent text-sm outline-none" style={{ color: th.fg }} />
            {withCorrect && (
              <button type="button" onClick={() => setOption(i, { correct: !o.correct })} title={o.correct ? "Bonne réponse (cliquer pour retirer)" : "Marquer comme bonne réponse"}
                className="shrink-0 transition-transform hover:scale-110">
                {o.correct ? <CheckCircle2 className="w-5 h-5" style={{ color: SUCCESS }} /> : <Circle className="w-5 h-5" style={{ color: th.fg3 }} />}
              </button>
            )}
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
      {!withCorrect && <Hint>Sondage : pas de bonne réponse, la répartition des votes s'affiche.</Hint>}
    </>
  );
}

function TrueFalseFields({ q, onChange }: { q: GameQuestion; onChange: Patch }) {
  const th = useTh();
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {q.options.map((o, i) => (
          <button key={i} type="button" onClick={() => onChange({ options: q.options.map((x, j) => ({ ...x, correct: j === i })) })}
            className="flex items-center gap-2.5 rounded-[6px] p-2 pr-3 text-left transition-colors"
            style={{ border: `1px solid ${o.correct ? "rgba(63,191,143,0.8)" : th.inputB}`, background: o.correct ? "rgba(63,191,143,0.08)" : "transparent" }}>
            <span className="w-9 h-9 shrink-0 rounded-[4px] flex items-center justify-center text-sm font-black text-black" style={{ background: optionGradient(i) }}>{OPTION_LETTERS[i]}</span>
            <span className="flex-1 text-base font-bold" style={{ color: th.fg }}>{o.label}</span>
            {o.correct ? <CheckCircle2 className="w-5 h-5" style={{ color: SUCCESS }} /> : <Circle className="w-5 h-5" style={{ color: th.fg3 }} />}
          </button>
        ))}
      </div>
      <Hint>Cliquez sur la bonne réponse.</Hint>
    </>
  );
}

function NumberField({ label, value, onChange, step }: { label: string; value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <FieldLabel label={label}>
      <input type="number" step={step ?? "any"} value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))} className={INPUT} />
    </FieldLabel>
  );
}

function SliderFields({ q, onChange }: { q: GameQuestion; onChange: Patch }) {
  const s = q.slider;
  const set = (patch: Partial<GameQuestion["slider"]>) => onChange({ slider: { ...s, ...patch } });
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <NumberField label="Minimum" value={s.min} onChange={(min) => set({ min })} />
        <NumberField label="Maximum" value={s.max} onChange={(max) => set({ max })} />
        <NumberField label="Pas" value={s.step} onChange={(step) => set({ step })} />
        <NumberField label="Bonne valeur" value={s.correct} onChange={(correct) => set({ correct })} />
        <NumberField label="Marge acceptée (±)" value={s.tolerance} onChange={(tolerance) => set({ tolerance: Number.isFinite(tolerance) ? Math.max(0, tolerance) : tolerance })} />
        <FieldLabel label="Unité (facultative)">
          <input value={s.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="%, €, ans…" maxLength={12} className={INPUT} />
        </FieldLabel>
      </div>
      <Hint>
        Les participants marquent les points s'ils répondent entre {Number.isFinite(s.correct - s.tolerance) ? s.correct - s.tolerance : "…"} et {Number.isFinite(s.correct + s.tolerance) ? s.correct + s.tolerance : "…"}{s.unit ? ` ${s.unit}` : ""}.
        {" "}Avec une marge de 0, seule la valeur exacte compte.
      </Hint>
    </>
  );
}

function ScaleFields({ q, onChange, nps }: { q: GameQuestion; onChange: Patch; nps?: boolean }) {
  const s = q.scale;
  const set = (patch: Partial<GameQuestion["scale"]>) => onChange({ scale: { ...s, ...patch } });
  return (
    <>
      {!nps && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold">Nombre de crans</span>
          <HueSegmented value={String(s.steps)} onChange={(v) => set({ steps: Number(v) })}
            options={SCALE_STEPS.map((n) => ({ value: String(n), label: `1 à ${n}` }))} />
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-2.5">
        <FieldLabel label={nps ? "Libellé du 0" : "Libellé du 1"}>
          <input value={s.minLabel} onChange={(e) => set({ minLabel: e.target.value })} maxLength={40} className={INPUT} />
        </FieldLabel>
        <FieldLabel label={nps ? "Libellé du 10" : `Libellé du ${s.steps}`}>
          <input value={s.maxLabel} onChange={(e) => set({ maxLabel: e.target.value })} maxLength={40} className={INPUT} />
        </FieldLabel>
      </div>
      {nps && <Hint>Notes de 0 à 10. Score NPS = % de promoteurs (9-10) − % de détracteurs (0-6), de −100 à +100.</Hint>}
    </>
  );
}

const LAYOUT_OPTIONS = GAME_TYPE_ENTRIES.filter((e) => e.type === "slide").map((e) => ({ value: e.layout as SlideLayout, label: e.label }));

function SlideFields({ q, onChange, companyId }: { q: GameQuestion; onChange: Patch; companyId: string }) {
  const s = q.slide;
  const set = (patch: Partial<GameQuestion["slide"]>) => onChange({ slide: { ...s, ...patch } });
  const video = s.video.trim() ? videoSource(s.video) : null;
  switch (s.layout) {
    case "bullets":
      return (
        <TextList items={s.bullets} onChange={(bullets) => set({ bullets })} min={1} max={GAME_MAX_BULLETS}
          placeholder={(i) => `Point clé ${i + 1}`} addLabel="Ajouter un point" />
      );
    case "quote":
      return (
        <>
          <textarea value={s.body} onChange={(e) => set({ body: e.target.value })} placeholder="La citation" rows={3} className="w-full rounded-[4px] px-3.5 py-2.5 text-sm g-input resize-none" />
          <input value={s.author} onChange={(e) => set({ author: e.target.value })} placeholder="Auteur (facultatif)" className={INPUT} />
        </>
      );
    case "image":
      return <ImageField companyId={companyId} url={q.image} onChange={(image) => onChange({ image })} label="Choisir l'image (obligatoire)" />;
    case "video":
      return (
        <>
          <input value={s.video} onChange={(e) => set({ video: e.target.value })} placeholder="Lien YouTube, Vimeo ou d'un fichier vidéo (https://…)" className={INPUT} />
          <Hint>{!s.video.trim() ? "La vidéo se lit sur l'écran projeté ; les participants la voient aussi sur leur appareil."
            : video ? (video.kind === "embed" ? "Lien reconnu : la vidéo s'affichera dans un lecteur." : "Lien direct : il doit pointer vers un fichier vidéo (.mp4, .webm…).")
            : "Ce lien n'est pas valide."}</Hint>
        </>
      );
    default:
      return (
        <>
          <textarea value={s.body} onChange={(e) => set({ body: e.target.value })} rows={s.layout === "title" ? 2 : 4}
            placeholder={s.layout === "title" ? "Sous-titre (facultatif)" : "Texte"} className="w-full rounded-[4px] px-3.5 py-2.5 text-sm g-input resize-none" />
          {s.layout === "classic" && <ImageField companyId={companyId} url={q.image} onChange={(image) => onChange({ image })} />}
        </>
      );
  }
}

const TITLE_PLACEHOLDER: Partial<Record<SlideLayout, string>> = {
  classic: "Titre", title: "Grand titre", title_text: "Titre", bullets: "Titre", quote: "Contexte (facultatif)", image: "Légende (facultative)", video: "Titre (facultatif)",
};

export function GameQuestionFields({ q, onChange, autoFocus, companyId }: {
  q: GameQuestion; onChange: Patch; autoFocus?: boolean; companyId: string;
}) {
  const th = useTh();
  const slide = q.type === "slide";
  const scored = isScored(q.type);
  const placeholder = slide ? TITLE_PLACEHOLDER[q.slide.layout] ?? "Titre"
    : q.type === "true_false" ? "L'affirmation à juger (ex. : « Une IA générative cite toujours ses sources »)"
    : "Intitulé de la question";

  return (
    <div className="space-y-3">
      {slide && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold" style={{ color: th.fg2 }}>Mise en page</span>
          <HueSegmented value={q.slide.layout} onChange={(layout) => onChange({ slide: { ...q.slide, layout } })} options={LAYOUT_OPTIONS} />
        </div>
      )}

      <textarea value={q.question} autoFocus={autoFocus} onChange={(e) => onChange({ question: e.target.value })} placeholder={placeholder}
        rows={slide && q.slide.layout !== "title" ? 1 : 2} className={cx("w-full rounded-[4px] px-3.5 py-2.5 text-sm font-semibold g-input resize-none")} />

      {(q.type === "quiz" || q.type === "poll") && <ChoiceFields q={q} onChange={onChange} withCorrect={q.type === "quiz"} />}
      {q.type === "true_false" && <TrueFalseFields q={q} onChange={onChange} />}
      {q.type === "type_answer" && <>
        <TextList items={q.accepted} onChange={(accepted) => onChange({ accepted })} min={1} max={GAME_MAX_ACCEPTED}
          placeholder={(i) => (i ? "Autre réponse acceptée (variante, synonyme…)" : "Réponse attendue")} addLabel="Ajouter une variante acceptée"
          badge={() => <CheckCircle2 className="w-4 h-4 ml-1.5 shrink-0" style={{ color: SUCCESS }} />} />
        <Hint>Majuscules, accents et ponctuation sont ignorés : « IA générative » accepte aussi « ia generative ».</Hint>
      </>}
      {q.type === "slider" && <SliderFields q={q} onChange={onChange} />}
      {isPin(q.type) && <PinImageFields q={q} onChange={onChange} companyId={companyId} />}
      {q.type === "puzzle" && <>
        <TextList items={q.items} onChange={(items) => onChange({ items })} min={GAME_MIN_ITEMS} max={GAME_MAX_ITEMS} ordered
          placeholder={(i) => `Élément n° ${i + 1}`} addLabel="Ajouter un élément"
          badge={(i) => <span className="w-7 h-7 shrink-0 rounded-[4px] flex items-center justify-center text-xs font-black text-black" style={{ background: optionGradient(i) }}>{i + 1}</span>} />
        <Hint>Saisissez les éléments dans le bon ordre : ils seront mélangés sur les appareils des participants.</Hint>
      </>}
      {q.type === "scale" && <ScaleFields q={q} onChange={onChange} />}
      {q.type === "nps" && <ScaleFields q={q} onChange={onChange} nps />}
      {q.type === "word_cloud" && <Hint>Chacun répond en 25 caractères au plus. Les réponses identiques (à la casse et aux accents près) sont regroupées et grossissent dans le nuage.</Hint>}
      {q.type === "open_ended" && <Hint>Réponses de 250 caractères au plus, affichées sans nom sur l'écran projeté.</Hint>}
      {q.type === "brainstorm" && <Hint>Chacun peut proposer jusqu'à 3 idées ; elles s'affichent en post-it et les idées identiques sont regroupées.</Hint>}
      {slide && <SlideFields q={q} onChange={onChange} companyId={companyId} />}

      {!slide && !isPin(q.type) && <ImageField companyId={companyId} url={q.image} onChange={(image) => onChange({ image })} />}

      {!slide && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: th.fg2 }}>
            Temps
            <HueSegmented value={String(q.timeLimit)} onChange={(v) => onChange({ timeLimit: Number(v) })}
              options={GAME_TIME_LIMITS.map((s) => ({ value: String(s), label: s >= 120 ? `${s / 60} min` : `${s} s` }))} />
          </span>
          {scored && (
            <HueCheckbox checked={q.doublePoints} onChange={(v) => onChange({ doublePoints: v })}>
              <Zap className="w-3.5 h-3.5" />Points doubles
            </HueCheckbox>
          )}
        </div>
      )}

      {!slide && (
        <textarea value={q.explanation} onChange={(e) => onChange({ explanation: e.target.value })}
          placeholder={scored ? "Explication affichée à la correction (optionnel)" : "Message affiché après les réponses (optionnel)"}
          rows={2} className="w-full rounded-[4px] px-3 py-2 text-xs g-input resize-none" />
      )}
    </div>
  );
}
