// Sélecteur du type de question (à la création d'un jeu et à chaque ajout de
// question) : trois familles — connaissances, avis, diapositives — en
// tuiles ; le survol (ou le focus clavier) d'une tuile rappelle à quoi sert
// le type, pour le formateur qui l'aurait oublié.
import type { CSSProperties } from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import {
  LayoutGrid, ToggleLeft, Type, SlidersHorizontal, Crosshair, Puzzle, ChartColumn, Ruler, Gauge, MapPin, Cloud, MessageSquareText,
  Lightbulb, Presentation, Heading1, AlignLeft, List, Quote, Image, Video, Shapes, type LucideIcon,
} from "lucide-react";
import { useTh } from "@/app/theme/theme";
import { Dialog, DialogContent } from "@/app/components/ui/dialog";
import { DialogHero, IconBadge, KitHeading, type Hue } from "@/app/components/entreprise/EntrepriseKit";
import {
  GAME_CATEGORIES, GAME_TYPE_ENTRIES, entryKey, typeEntry,
  type GameCategory, type GameQuestionType, type GameTypeEntry, type SlideLayout,
} from "@/app/lib/entreprise/companyGames";

const ICONS: Record<string, LucideIcon> = {
  quiz: LayoutGrid, true_false: ToggleLeft, type_answer: Type, slider: SlidersHorizontal, pin_answer: Crosshair, puzzle: Puzzle,
  poll: ChartColumn, scale: Ruler, nps: Gauge, drop_pin: MapPin, word_cloud: Cloud, open_ended: MessageSquareText, brainstorm: Lightbulb,
  "slide:classic": Presentation, "slide:title": Heading1, "slide:title_text": AlignLeft, "slide:bullets": List,
  "slide:quote": Quote, "slide:image": Image, "slide:video": Video,
};

export const CATEGORY_HUE: Record<GameCategory, Hue> = { knowledge: "violet", opinion: "teal", slide: "peach" };
const CATEGORY_TAG: Record<GameCategory, string> = {
  knowledge: "Noté · plus de points pour les plus rapides",
  opinion: "Sans bonne réponse ni points",
  slide: "Diapositive · rien à répondre",
};

export const typeIcon = (type: GameQuestionType, layout?: SlideLayout): LucideIcon => ICONS[entryKey(type, layout)] ?? LayoutGrid;
export const typeHue = (type: GameQuestionType, layout?: SlideLayout): Hue => CATEGORY_HUE[typeEntry(type, layout).category];

function TypeTile({ entry, onPick }: { entry: GameTypeEntry; onPick: (e: GameTypeEntry) => void }) {
  const th = useTh();
  const Icon = ICONS[entry.key] ?? LayoutGrid;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        <button type="button" onClick={() => onPick(entry)}
          className="flex flex-col items-center justify-center gap-2.5 rounded-[8px] border px-3 py-4 min-h-[108px] text-center transition-colors duration-200 [border-color:var(--b0)] hover-fine:[border-color:var(--b1)] hover-fine:[background:var(--bg1)] focus-visible:[border-color:var(--b1)] outline-none"
          style={{ "--b0": th.sep, "--b1": th.ink, "--bg1": th.navA, background: th.card } as CSSProperties}>
          <IconBadge Icon={Icon} hue={CATEGORY_HUE[entry.category]} />
          <span className="text-sm font-bold leading-tight" style={{ color: th.fg }}>{entry.label}</span>
        </button>
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side="bottom" sideOffset={8} collisionPadding={12}
          className="z-[60] max-w-[290px] rounded-[6px] px-3.5 py-3 text-left text-[13px] leading-snug shadow-lg animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
          style={{ background: th.ink, color: th.onInk }}>
          <span className="block text-sm font-bold">{entry.label}</span>
          <span className="block mt-0.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-65">{CATEGORY_TAG[entry.category]}</span>
          {entry.description}
          <TooltipPrimitive.Arrow width={12} height={6} style={{ fill: th.ink }} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function GameTypePicker({ open, onOpenChange, onPick, title = "Ajouter une question", desc }: {
  open: boolean; onOpenChange: (open: boolean) => void; onPick: (entry: GameTypeEntry) => void; title?: string; desc?: string;
}) {
  const th = useTh();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Le focus initial va sur la fenêtre elle-même, pas sur la première
          tuile : sinon sa bulle d'aide s'ouvrirait sans survol. */}
      <DialogContent className="sm:max-w-4xl max-h-[88vh] overflow-y-auto outline-none"
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }}>
        <DialogHero Icon={Shapes} title={title} desc={desc ?? "Choisissez un type. Survolez une tuile pour revoir à quoi il sert."} />
        <TooltipPrimitive.Provider delayDuration={150} skipDelayDuration={100}>
          <div className="space-y-6">
            {GAME_CATEGORIES.map((cat) => (
              <section key={cat.id}>
                <KitHeading hue={CATEGORY_HUE[cat.id]} right={<span className="hidden sm:block text-xs" style={{ color: th.fg3 }}>{cat.hint}</span>}>
                  {cat.label}
                </KitHeading>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GAME_TYPE_ENTRIES.filter((e) => e.category === cat.id).map((e) => <TypeTile key={e.key} entry={e} onPick={onPick} />)}
                </div>
              </section>
            ))}
          </div>
        </TooltipPrimitive.Provider>
      </DialogContent>
    </Dialog>
  );
}
