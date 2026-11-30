// Briques visuelles des jeux en direct, dans la direction artistique de
// l'espace Entreprise : grand panneau noir au réseau de la marque (comme
// l'accueil élève), typographie très grasse, teintes pastel de la charte
// pour distinguer les réponses (une teinte et une lettre par réponse, pour
// qu'on s'y retrouve aussi sans percevoir les couleurs).
import { useEffect, useRef, type ReactNode } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Check, X, Crown, Users } from "lucide-react";
import { HUES, type Hue } from "@/app/components/entreprise/EntrepriseKit";
import { NeuralField } from "@/app/components/particles/NeuralField";
import { burst } from "@/app/lib/particles/burst";
import { cx } from "@/app/lib/cx";
import type { GamePlayer } from "@/app/lib/entreprise/companyGames";

export const OPTION_HUES: Hue[] = ["violet", "teal", "peach", "blue", "pink", "amber"];
export const OPTION_LETTERS = "ABCDEF";
export const optionGradient = (i: number) => {
  const [c1, c2] = HUES[OPTION_HUES[i % OPTION_HUES.length]];
  return `linear-gradient(135deg,${c1},${c2})`;
};

export const formatPoints = (n: number) => n.toLocaleString("fr-FR");
export const ordinal = (n: number) => (n === 1 ? "1er" : `${n}e`);

// ── Scène ──────────────────────────────────────────────────────────────────

// Fond noir plein écran au réseau de la marque (projection, téléphone élève).
export function Stage({ children, className, active }: { children: ReactNode; className?: string; active?: boolean }) {
  return (
    <div className={cx("relative min-h-dvh w-full overflow-hidden bg-black text-white", className)}>
      <NeuralField dark density={3.2} band={0.9} active={active} />
      <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 50% 0%,rgba(0,0,0,0.35) 0%,rgba(0,0,0,0.85) 70%)" }} />
      <div className="relative z-10 min-h-dvh flex flex-col">{children}</div>
    </div>
  );
}

// Le même panneau noir, en bloc dans une page (pupitre du formateur).
export function StagePanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx("relative overflow-hidden rounded-[10px] bg-black text-white", className)}>
      <NeuralField dark density={3.6} band={0.9} />
      <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(90deg,rgba(0,0,0,0.92) 0%,rgba(0,0,0,0.7) 50%,rgba(0,0,0,0.35) 100%)" }} />
      <div className="relative">{children}</div>
    </section>
  );
}

// Pastille noire à lettre blanche (A, B, C…).
function Letter({ index, big }: { index: number; big?: boolean }) {
  return (
    <span className={cx("shrink-0 flex items-center justify-center rounded-[4px] bg-black text-white font-black",
      big ? "w-14 h-14 text-3xl" : "w-10 h-10 text-lg")}>
      {OPTION_LETTERS[index]}
    </span>
  );
}

export type OptionState = "idle" | "selected" | "correct" | "wrong" | "dim";

// Une réponse : grande tuile pastel à texte noir. Avec count/total, une barre
// montre la part des participants qui l'ont choisie (correction).
export function OptionTile({ index, label, state = "idle", count, total, onClick, disabled, size = "md" }: {
  index: number; label: string; state?: OptionState; count?: number; total?: number;
  onClick?: () => void; disabled?: boolean; size?: "md" | "lg";
}) {
  const big = size === "lg";
  const faded = state === "dim" || state === "wrong";
  const share = total ? Math.round(((count ?? 0) / total) * 100) : 0;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} disabled={onClick ? disabled : undefined}
      className={cx(
        "relative w-full overflow-hidden rounded-[10px] text-left text-black transition-[opacity,transform,box-shadow] duration-300",
        big ? "min-h-[clamp(170px,25vh,300px)] px-7 py-6 gap-5" : "min-h-[clamp(112px,17vh,190px)] p-4 sm:p-5 gap-3",
        "flex items-center",
        onClick && !disabled && "active:scale-[0.98] hover-fine:scale-[1.01] cursor-pointer",
        faded && "opacity-30",
        state === "selected" && "ring-4 ring-white",
        state === "correct" && "ring-4 ring-white shadow-[0_0_40px_rgba(255,255,255,0.35)]",
      )}
      style={{ background: optionGradient(index) }}>
      <Letter index={index} big={big} />
      <span className={cx("flex-1 font-extrabold leading-tight tracking-[-0.01em] break-words", big ? "text-3xl xl:text-4xl" : "text-base sm:text-xl")}>{label}</span>
      {state === "correct" && <Check className={cx("shrink-0", big ? "w-10 h-10" : "w-7 h-7")} strokeWidth={3} />}
      {state === "wrong" && <X className={cx("shrink-0", big ? "w-9 h-9" : "w-6 h-6")} strokeWidth={3} />}
      {count !== undefined && (
        <span className={cx("shrink-0 font-black tabular-nums", big ? "text-3xl" : "text-xl")}>{count}</span>
      )}
      {count !== undefined && (
        <span aria-hidden className="absolute left-0 bottom-0 h-1.5 bg-black/70 transition-[width] duration-700 ease-out" style={{ width: `${share}%` }} />
      )}
    </Tag>
  );
}

export function OptionGrid({ count, children, big }: { count: number; children: ReactNode; big?: boolean }) {
  return (
    <div className={cx("grid grid-cols-2", big ? "gap-5" : "gap-3", count > 4 && big && "xl:grid-cols-3")}>
      {children}
    </div>
  );
}

// ── Chronomètre ────────────────────────────────────────────────────────────

export function CountdownRing({ msLeft, totalMs, size = 96 }: { msLeft: number; totalMs: number; size?: number }) {
  const stroke = Math.max(4, size / 14);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = totalMs ? Math.max(0, Math.min(1, msLeft / totalMs)) : 0;
  const secs = Math.ceil(msLeft / 1000);
  const urgent = msLeft > 0 && msLeft <= 5000;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={`${secs} secondes restantes`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={urgent ? HUES.peach[0] : "#fff"} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 0.1s linear, stroke 0.3s" }} />
      </svg>
      <span className={cx("absolute inset-0 flex items-center justify-center font-black tabular-nums", urgent && "animate-pulse")}
        style={{ fontSize: size * 0.36, color: urgent ? HUES.peach[0] : "#fff" }}>{secs}</span>
    </div>
  );
}

// ── Participants ───────────────────────────────────────────────────────────

// Les prénoms des participants qui arrivent, en pastilles (salle d'attente).
export function PlayerCloud({ players, big }: { players: GamePlayer[]; big?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-wrap justify-center gap-2.5">
      <AnimatePresence>
        {players.map((p, i) => (
          <motion.span key={p.id} layout={!reduce}
            initial={reduce ? false : { opacity: 0, scale: 0.6, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className={cx("rounded-[4px] font-extrabold text-black", big ? "px-5 py-2.5 text-xl" : "px-3.5 py-1.5 text-sm")}
            style={{ background: optionGradient(i) }}>
            {p.displayName}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function PlayerCount({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-bold text-white/80 tabular-nums", big ? "text-2xl" : "text-sm")}>
      <Users className={big ? "w-6 h-6" : "w-4 h-4"} />{n} participant{n > 1 ? "s" : ""}
    </span>
  );
}

// ── Classement ─────────────────────────────────────────────────────────────

type Ranked = GamePlayer & { rank: number };

export function Leaderboard({ ranked, limit = 5, highlightProfileId, big }: { ranked: Ranked[]; limit?: number; highlightProfileId?: string; big?: boolean }) {
  const reduce = useReducedMotion();
  const top = ranked.slice(0, limit);
  const me = highlightProfileId ? ranked.find((p) => p.profileId === highlightProfileId) : undefined;
  const meOutside = me && !top.some((p) => p.id === me.id);
  const row = (p: Ranked, i: number) => {
    const mine = p.profileId === highlightProfileId;
    return (
      <motion.li key={p.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30, delay: reduce ? 0 : i * 0.06 }}
        className={cx("flex items-center gap-4 rounded-[10px] border", big ? "px-6 py-4" : "px-4 py-3",
          mine ? "border-white bg-white text-black" : "border-white/15 bg-white/[0.06]")}>
        <span className={cx("w-10 shrink-0 font-black tabular-nums", big ? "text-3xl" : "text-xl")}>{p.rank}</span>
        <span className={cx("flex-1 min-w-0 truncate font-extrabold", big ? "text-2xl" : "text-base")}>
          {p.displayName}{p.rank === 1 && <Crown className={cx("inline ml-2 -mt-1", big ? "w-6 h-6" : "w-4 h-4")} style={{ color: mine ? "#000" : HUES.amber[0] }} />}
        </span>
        {p.streak >= 3 && <span className={cx("shrink-0 font-bold", big ? "text-lg" : "text-xs", mine ? "text-black/60" : "text-white/60")}>série ×{p.streak}</span>}
        <span className={cx("shrink-0 font-black tabular-nums", big ? "text-3xl" : "text-lg")}>{formatPoints(p.score)}</span>
      </motion.li>
    );
  };
  return (
    <ol className={cx("w-full space-y-2.5", big && "space-y-3")}>
      {top.map(row)}
      {meOutside && me && <>
        <li aria-hidden className="text-center text-white/40 leading-none">⋯</li>
        {row(me, top.length)}
      </>}
    </ol>
  );
}

// Podium final : les trois premiers, le gagnant au centre, gerbe de
// particules à l'apparition.
export function Podium({ ranked, big }: { ranked: Ranked[]; big?: boolean }) {
  const reduce = useReducedMotion();
  const winnerRef = useRef<HTMLDivElement>(null);
  const top3 = ranked.filter((p) => p.rank <= 3).slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean) as Ranked[];
  const winnerId = top3[0]?.id;

  useEffect(() => {
    if (!winnerId) return;
    const t = window.setTimeout(() => { if (winnerRef.current) burst(winnerRef.current); }, reduce ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [winnerId, reduce]);

  if (!top3.length) return <p className="text-center text-white/60">Personne n'a joué cette partie.</p>;
  const heights = big ? { 1: 260, 2: 190, 3: 140 } : { 1: 150, 2: 110, 3: 80 };
  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5">
      {order.map((p) => {
        const place = top3.indexOf(p) + 1 as 1 | 2 | 3;
        const delay = reduce ? 0 : { 3: 0.1, 2: 0.4, 1: 0.8 }[place];
        return (
          <motion.div key={p.id} ref={place === 1 ? winnerRef : undefined} className={cx("flex flex-col items-center", big ? "w-56" : "w-28")}
            initial={reduce ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, type: "spring", stiffness: 200, damping: 22 }}>
            {place === 1 && <Crown className={big ? "w-12 h-12 mb-2" : "w-7 h-7 mb-1"} style={{ color: HUES.amber[0] }} />}
            <span className={cx("text-center font-extrabold leading-tight break-words w-full", big ? "text-3xl" : "text-sm")}>{p.displayName}</span>
            <span className={cx("mt-1 font-bold tabular-nums text-white/70", big ? "text-xl" : "text-xs")}>{formatPoints(p.score)} pts</span>
            <div className="mt-3 w-full rounded-t-[10px] flex items-start justify-center pt-3 text-black font-black"
              style={{ height: heights[place], background: optionGradient(place === 1 ? 5 : place === 2 ? 1 : 2), fontSize: big ? 64 : 32 }}>
              {place}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
