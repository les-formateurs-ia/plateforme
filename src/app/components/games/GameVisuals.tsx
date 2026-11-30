// Visuels des types de questions, sur le panneau noir des jeux (écran
// projeté, pupitre, téléphone) : image à épingles, diapositive, vidéo, nuage
// de mots, murs de réponses, barres d'échelle, curseur, ordre. Toujours
// texte blanc sur noir ou texte noir sur les teintes pastel de la charte.
import { useRef, type MouseEvent } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Check, MapPin, Quote, X } from "lucide-react";
import { HUES } from "@/app/components/entreprise/EntrepriseKit";
import { OPTION_HUES, optionGradient, OPTION_LETTERS } from "@/app/components/games/GameKit";
import { cx } from "@/app/lib/cx";
import { videoSource, formatNumber, type PinZone, type PublicQuestion } from "@/app/lib/entreprise/companyGames";

const hueAt = (i: number) => HUES[OPTION_HUES[((i % OPTION_HUES.length) + OPTION_HUES.length) % OPTION_HUES.length]];
// Teinte stable pour un texte (un mot garde sa couleur quand le nuage bouge).
const hueOf = (text: string) => {
  let h = 0;
  for (const c of text.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) | 0;
  return hueAt(Math.abs(h));
};

export function EmptyResults({ children = "Les réponses apparaîtront ici.", big }: { children?: string; big?: boolean }) {
  return <p className={cx("text-center text-white/45", big ? "text-2xl py-10" : "text-sm py-6")}>{children}</p>;
}

// ── Image (illustration, épingles) ────────────────────────────────────────

export function QuestionImage({ src, big }: { src: string; big?: boolean }) {
  return (
    <div className="flex justify-center">
      <img src={src} alt="" className={cx("block max-w-full h-auto rounded-[8px] object-contain", big ? "max-h-[34vh]" : "max-h-56")} />
    </div>
  );
}

export interface Pin { x: number; y: number; tone?: "neutral" | "good" | "bad" | "me" }

const PIN_COLOR = { neutral: HUES.violet[0], good: HUES.teal[1], bad: HUES.peach[0], me: "#ffffff" };

// Image sur laquelle on pose (onPick) ou affiche des épingles, en % de
// l'image. zone : la zone correcte, mise en valeur (le reste est assombri).
export function PinImage({ src, pins = [], zone, onPick, maxHeight = "55vh" }: {
  src: string; pins?: Pin[]; zone?: PinZone | null; onPick?: (p: { x: number; y: number }) => void; maxHeight?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const pick = (e: MouseEvent) => {
    if (!onPick || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)) * 100) / 100;
    onPick({ x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) });
  };
  return (
    <div className="flex justify-center">
      <div ref={ref} onClick={onPick ? pick : undefined}
        className={cx("relative inline-block select-none overflow-hidden rounded-[8px]", onPick && "cursor-crosshair")}>
        <img src={src} alt="" draggable={false} className="block max-w-full h-auto" style={{ maxHeight }} />
        {zone && (
          <div className="absolute rounded-[4px] border-[3px] border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
            style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%`, background: "rgba(106,222,177,0.25)" }} />
        )}
        {pins.map((p, i) => p.tone === "me" ? (
          <MapPin key={i} aria-hidden className="absolute w-9 h-9 -translate-x-1/2 -translate-y-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]"
            style={{ left: `${p.x}%`, top: `${p.y}%`, color: "#fff", fill: HUES.violet[0] }} strokeWidth={2.2} />
        ) : (
          <motion.span key={i} aria-hidden initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }}
            className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white/90 shadow-[0_1px_4px_rgba(0,0,0,0.6)]"
            style={{ left: `${p.x}%`, top: `${p.y}%`, background: PIN_COLOR[p.tone ?? "neutral"], opacity: 0.9 }} />
        ))}
      </div>
    </div>
  );
}

// ── Diapositive et vidéo ──────────────────────────────────────────────────

export function VideoEmbed({ url, big }: { url: string; big?: boolean }) {
  const source = videoSource(url);
  if (!source) return <EmptyResults big={big}>Lien vidéo invalide.</EmptyResults>;
  return (
    <div className={cx("mx-auto w-full overflow-hidden rounded-[10px] bg-black aspect-video", big ? "max-w-[min(100%,calc(62vh*16/9))]" : "max-w-3xl")}>
      {source.kind === "embed"
        ? <iframe src={source.src} title="Vidéo" className="w-full h-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        : <video src={source.src} controls playsInline className="w-full h-full" />}
    </div>
  );
}

export function SlideView({ q, big }: { q: PublicQuestion; big?: boolean }) {
  const s = q.slide;
  if (!s) return null;
  const title = q.question;
  const h1 = big ? "text-5xl xl:text-7xl" : "text-3xl sm:text-4xl";
  const h2 = big ? "text-4xl xl:text-5xl" : "text-2xl sm:text-3xl";
  const text = big ? "text-2xl xl:text-3xl leading-relaxed" : "text-base sm:text-lg leading-relaxed";
  const heading = (cls: string) => title && <h1 className={cx("font-extrabold tracking-[-0.03em] leading-[1.05]", cls)}>{title}</h1>;

  switch (s.layout) {
    case "title":
      return (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          {heading(big ? "text-6xl xl:text-8xl" : "text-4xl sm:text-5xl")}
          {s.body && <p className={cx("text-white/70 max-w-4xl", big ? "text-3xl" : "text-lg")}>{s.body}</p>}
        </div>
      );
    case "title_text":
      return (
        <div className="space-y-6 max-w-5xl">
          {heading(h2)}
          {s.body && <p className={cx("text-white/85 whitespace-pre-line", text)}>{s.body}</p>}
        </div>
      );
    case "bullets":
      return (
        <div className="space-y-6 max-w-5xl">
          {heading(h2)}
          <ul className={cx("space-y-3", big && "space-y-5")}>
            {s.bullets.map((b, i) => (
              <li key={i} className={cx("flex items-start gap-4 text-white/90", text)}>
                <span className={cx("shrink-0 rounded-full", big ? "mt-4 w-4 h-4" : "mt-2.5 w-2.5 h-2.5")} style={{ background: optionGradient(i) }} />{b}
              </li>
            ))}
          </ul>
        </div>
      );
    case "quote":
      return (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 py-6 max-w-5xl mx-auto">
          <Quote className={big ? "w-16 h-16" : "w-10 h-10"} style={{ color: HUES.violet[0] }} />
          <blockquote className={cx("font-extrabold italic tracking-[-0.02em] leading-tight", big ? "text-5xl xl:text-6xl" : "text-2xl sm:text-3xl")}>
            {s.body || title}
          </blockquote>
          {s.author && <p className={cx("font-bold text-white/65", big ? "text-2xl" : "text-base")}>— {s.author}</p>}
          {s.body && title && <p className={cx("text-white/45", big ? "text-xl" : "text-sm")}>{title}</p>}
        </div>
      );
    case "image":
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          {q.image && <img src={q.image} alt="" className={cx("block max-w-full h-auto rounded-[10px] object-contain", big ? "max-h-[72vh]" : "max-h-[50vh]")} />}
          {title && <p className={cx("font-bold text-white/80 text-center", big ? "text-3xl" : "text-lg")}>{title}</p>}
        </div>
      );
    case "video":
      return (
        <div className="space-y-5">
          {title && <h1 className={cx("font-extrabold tracking-[-0.02em]", big ? "text-4xl" : "text-2xl")}>{title}</h1>}
          <VideoEmbed url={s.video} big={big} />
        </div>
      );
    default:
      return (
        <div className={cx("grid gap-8 items-center", q.image && "lg:grid-cols-2")}>
          <div className="space-y-5">
            {heading(h1)}
            {s.body && <p className={cx("text-white/85 whitespace-pre-line", text)}>{s.body}</p>}
          </div>
          {q.image && <img src={q.image} alt="" className={cx("block w-full h-auto rounded-[10px] object-contain", big ? "max-h-[62vh]" : "max-h-80")} />}
        </div>
      );
  }
}

// ── Textes ────────────────────────────────────────────────────────────────

// Nuage de mots : taille selon le nombre de citations, le plus cité au centre.
export function WordCloud({ words, big }: { words: { text: string; count: number }[]; big?: boolean }) {
  const reduce = useReducedMotion();
  if (!words.length) return <EmptyResults big={big} />;
  const top = words.slice(0, big ? 60 : 40);
  const max = Math.max(...top.map((w) => w.count));
  const [minPx, maxPx] = big ? [24, 104] : [14, 46];
  const arranged: typeof top = [];
  top.forEach((w, i) => (i % 2 ? arranged.push(w) : arranged.unshift(w)));
  return (
    <div className={cx("flex flex-wrap items-center justify-center", big ? "gap-x-8 gap-y-4 py-6" : "gap-x-4 gap-y-2 py-3")}>
      <AnimatePresence>
        {arranged.map((w) => {
          const ratio = max > 1 ? (w.count - 1) / (max - 1) : 0.3;
          return (
            <motion.span key={w.text.toLowerCase()} layout={!reduce}
              initial={reduce ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="font-extrabold leading-none tracking-[-0.02em] break-words max-w-full"
              style={{ fontSize: Math.round(minPx + (maxPx - minPx) * ratio), color: hueOf(w.text)[0] }}
              title={`${w.count} fois`}>
              {w.text}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

// Réponses rédigées, sans nom (question ouverte) : les plus récentes en premier.
export function TextWall({ texts, big }: { texts: string[]; big?: boolean }) {
  const reduce = useReducedMotion();
  if (!texts.length) return <EmptyResults big={big} />;
  const shown = [...texts].reverse().slice(0, big ? 30 : 60);
  return (
    <div className={cx("columns-1 sm:columns-2", big ? "xl:columns-3 gap-5" : "gap-3")}>
      {shown.map((t, i) => (
        <motion.p key={`${texts.length - i}`} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className={cx("break-inside-avoid rounded-[10px] border border-white/15 bg-white/[0.07] text-white/90 whitespace-pre-line",
            big ? "mb-5 px-6 py-4 text-2xl" : "mb-3 px-4 py-3 text-sm")}
          style={{ borderLeft: `4px solid ${hueOf(t)[0]}` }}>
          {t}
        </motion.p>
      ))}
    </div>
  );
}

// Idées du brainstorming, en post-it ; les idées identiques sont regroupées.
export function IdeaWall({ ideas, big }: { ideas: { text: string; count: number }[]; big?: boolean }) {
  const reduce = useReducedMotion();
  if (!ideas.length) return <EmptyResults big={big}>Les idées apparaîtront ici.</EmptyResults>;
  return (
    <div className={cx("grid", big ? "grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" : "grid-cols-2 sm:grid-cols-3 gap-3")}>
      <AnimatePresence>
        {ideas.slice(0, big ? 24 : 48).map((idea, i) => {
          const [c1, c2] = hueOf(idea.text);
          return (
            <motion.div key={idea.text.toLowerCase()} layout={!reduce}
              initial={reduce ? false : { opacity: 0, scale: 0.7, rotate: i % 2 ? 4 : -4 }} animate={{ opacity: 1, scale: 1, rotate: i % 2 ? 1 : -1 }}
              className={cx("relative rounded-[6px] text-black font-bold leading-snug shadow-[0_6px_20px_rgba(0,0,0,0.35)] break-words",
                big ? "min-h-[130px] p-5 text-2xl" : "min-h-[84px] p-3 text-sm")}
              style={{ background: `linear-gradient(135deg,${c1},${c2})` }}>
              {idea.text}
              {idea.count > 1 && (
                <span className={cx("absolute bottom-2 right-2 rounded-full bg-black text-white font-black tabular-nums", big ? "px-3 py-1 text-lg" : "px-2 py-0.5 text-xs")}>×{idea.count}</span>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

// Réponses tapées regroupées, en barres (réponse libre) ; good : acceptée ou non.
export function TextBars({ rows, big }: { rows: { text: string; count: number; good?: boolean }[]; big?: boolean }) {
  if (!rows.length) return <EmptyResults big={big} />;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ul className={cx("space-y-2", big && "space-y-3")}>
      {rows.slice(0, big ? 8 : 12).map((r) => (
        <li key={r.text} className={cx("relative overflow-hidden rounded-[8px] border flex items-center gap-3",
          r.good === false ? "border-white/10 text-white/55" : "border-white/20", big ? "px-5 py-3.5 text-2xl" : "px-3.5 py-2.5 text-sm")}>
          <span aria-hidden className="absolute inset-y-0 left-0 transition-[width] duration-700"
            style={{ width: `${(r.count / max) * 100}%`, background: r.good ? "rgba(106,222,177,0.28)" : "rgba(255,255,255,0.08)" }} />
          {r.good === true && <Check className={cx("relative shrink-0", big ? "w-7 h-7" : "w-4 h-4")} style={{ color: HUES.teal[1] }} strokeWidth={3} />}
          {r.good === false && <X className={cx("relative shrink-0", big ? "w-6 h-6" : "w-4 h-4")} strokeWidth={3} />}
          <span className="relative flex-1 min-w-0 truncate font-bold">{r.text}</span>
          <span className="relative font-black tabular-nums">{r.count}</span>
        </li>
      ))}
    </ul>
  );
}

// Éléments numérotés (remettre dans l'ordre).
export function OrderList({ items, numbered = true, good, big }: { items: string[]; numbered?: boolean; good?: boolean; big?: boolean }) {
  return (
    <ol className={cx("space-y-2 max-w-3xl mx-auto w-full", big && "space-y-3")}>
      {items.map((item, i) => (
        <li key={item} className={cx("flex items-center gap-3 rounded-[8px] text-black font-extrabold", big ? "px-5 py-4 text-2xl" : "px-3.5 py-2.5 text-base")}
          style={{ background: optionGradient(i), outline: good ? "3px solid #fff" : undefined }}>
          <span className={cx("shrink-0 flex items-center justify-center rounded-[4px] bg-black text-white font-black", big ? "w-11 h-11 text-xl" : "w-8 h-8 text-sm")}>
            {numbered ? i + 1 : OPTION_LETTERS[i]}
          </span>
          <span className="flex-1 min-w-0 break-words">{item}</span>
        </li>
      ))}
    </ol>
  );
}

// ── Nombres ───────────────────────────────────────────────────────────────

// Répartition en colonnes (échelle, NPS).
export function ScaleBars({ labels, counts, colors, minLabel, maxLabel, big }: {
  labels: string[]; counts: number[]; colors?: string[]; minLabel?: string; maxLabel?: string; big?: boolean;
}) {
  const max = Math.max(1, ...counts);
  const height = big ? 240 : 130;
  return (
    <div className="w-full">
      <div className={cx("flex items-end", big ? "gap-3" : "gap-1.5")} style={{ height: height + (big ? 44 : 28) }}>
        {labels.map((label, i) => (
          <div key={label} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full">
            <span className={cx("font-black tabular-nums mb-1", big ? "text-2xl" : "text-sm", !counts[i] && "text-white/35")}>{counts[i] ?? 0}</span>
            <div className="w-full rounded-t-[6px] transition-[height] duration-700 ease-out"
              style={{ height: Math.max(4, ((counts[i] ?? 0) / max) * height), background: colors?.[i] ?? optionGradient(i) }} />
          </div>
        ))}
      </div>
      <div className={cx("flex mt-2", big ? "gap-3" : "gap-1.5")}>
        {labels.map((label) => <span key={label} className={cx("flex-1 text-center font-black", big ? "text-2xl" : "text-sm")}>{label}</span>)}
      </div>
      {(minLabel || maxLabel) && (
        <div className={cx("mt-2 flex justify-between gap-4 text-white/60 font-semibold", big ? "text-xl" : "text-xs")}>
          <span>{minLabel}</span><span className="text-right">{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

// Curseur : les valeurs données, la bonne valeur et sa marge (à la correction).
export function SliderTrack({ min, max, unit, values = [], correct, tolerance = 0, big }: {
  min: number; max: number; unit?: string; values?: number[]; correct?: number | null; tolerance?: number; big?: boolean;
}) {
  const span = max - min || 1;
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / span) * 100))}%`;
  const fmt = (v: number) => `${formatNumber(v)}${unit ? ` ${unit}` : ""}`;
  // Valeurs identiques empilées.
  const stacks = new Map<number, number>();
  const dots = values.map((v) => {
    const level = stacks.get(v) ?? 0;
    stacks.set(v, level + 1);
    return { v, level };
  });
  const dot = big ? 18 : 12;
  const avg = values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
  return (
    <div className={cx("w-full", big ? "px-4 pt-6" : "px-2 pt-4")}>
      <div className="relative" style={{ height: big ? 150 : 90 }}>
        {correct !== null && correct !== undefined && (
          <>
            <div className="absolute bottom-0 top-0 rounded-[4px]" style={{
              left: pos(correct - tolerance), width: `calc(${pos(correct + tolerance)} - ${pos(correct - tolerance)})`,
              minWidth: 4, background: "rgba(106,222,177,0.3)",
            }} />
            <div className="absolute bottom-0 top-0 w-[3px] -ml-[1.5px] bg-white" style={{ left: pos(correct) }} />
            <span className={cx("absolute -top-1 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[4px] bg-white text-black font-black", big ? "px-3 py-1 text-2xl" : "px-2 py-0.5 text-sm")}
              style={{ left: pos(correct) }}>{fmt(correct)}</span>
          </>
        )}
        {dots.map(({ v, level }, i) => (
          <span key={i} className="absolute rounded-full border-2 border-black/40" style={{
            left: pos(v), bottom: 8 + level * (dot - 4), width: dot, height: dot, marginLeft: -dot / 2,
            background: correct !== null && correct !== undefined && Math.abs(v - correct) <= tolerance ? HUES.teal[1] : HUES.violet[0],
          }} />
        ))}
        <div className="absolute left-0 right-0 bottom-0 h-1.5 rounded-full bg-white/25" />
      </div>
      <div className={cx("mt-2 flex justify-between font-bold text-white/70 tabular-nums", big ? "text-xl" : "text-xs")}>
        <span>{fmt(min)}</span>
        {avg !== null && <span className="text-white">Moyenne : {fmt(avg)}</span>}
        <span>{fmt(max)}</span>
      </div>
    </div>
  );
}

// Grand chiffre de synthèse (moyenne, score NPS…).
export function BigStat({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return (
    <span className="text-center">
      <span className={cx("block font-black tabular-nums leading-none", big ? "text-6xl" : "text-4xl")}>{value}</span>
      <span className={cx("text-white/60", big ? "text-lg" : "text-xs")}>{label}</span>
    </span>
  );
}
