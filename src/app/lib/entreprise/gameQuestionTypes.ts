// Types de questions des jeux en direct (voir la migration
// 20261130150000_company_game_question_types.sql). Une partie mélange
// librement les types, choisis question par question dans le sélecteur :
// questions notées (connaissances), questions d'avis (sans points) et
// diapositives (rien à répondre). Ce fichier ne dépend pas de React : il
// décrit les types, leurs valeurs par défaut, leurs règles de validité et
// l'agrégation des réponses.

export type GameQuestionType =
  | "quiz" | "true_false" | "type_answer" | "slider" | "pin_answer" | "puzzle"
  | "poll" | "scale" | "nps" | "drop_pin" | "word_cloud" | "open_ended" | "brainstorm"
  | "slide";
export type SlideLayout = "classic" | "title" | "title_text" | "bullets" | "quote" | "image" | "video";
export type GameCategory = "knowledge" | "opinion" | "slide";

const QUESTION_TYPES: GameQuestionType[] = [
  "quiz", "true_false", "type_answer", "slider", "pin_answer", "puzzle",
  "poll", "scale", "nps", "drop_pin", "word_cloud", "open_ended", "brainstorm", "slide",
];
const SLIDE_LAYOUTS: SlideLayout[] = ["classic", "title", "title_text", "bullets", "quote", "image", "video"];

export const asQuestionType = (v: unknown): GameQuestionType =>
  (QUESTION_TYPES as unknown[]).includes(v) ? (v as GameQuestionType) : "quiz";
export const asSlideLayout = (v: unknown): SlideLayout =>
  (SLIDE_LAYOUTS as unknown[]).includes(v) ? (v as SlideLayout) : "classic";

// Questions notées : une bonne réponse, des points, la série.
const SCORED = new Set<GameQuestionType>(["quiz", "true_false", "type_answer", "slider", "pin_answer", "puzzle"]);
export const isScored = (t: GameQuestionType) => SCORED.has(t);
// Réponse par choix dans une liste (tuiles A, B, C…).
export const isChoice = (t: GameQuestionType) => t === "quiz" || t === "true_false" || t === "poll";
export const isSlide = (t: GameQuestionType) => t === "slide";
// Épingle posée sur une image.
export const isPin = (t: GameQuestionType) => t === "pin_answer" || t === "drop_pin";

// Limites de saisie (la base applique les mêmes).
export const GAME_MIN_OPTIONS = 2;
export const GAME_MAX_OPTIONS = 6;
export const GAME_MAX_ACCEPTED = 4;
export const GAME_MIN_ITEMS = 2;
export const GAME_MAX_ITEMS = 6;
export const GAME_MAX_BULLETS = 6;
export const TYPE_ANSWER_MAX = 40;
export const WORD_CLOUD_MAX = 25;
export const OPEN_ENDED_MAX = 250;
export const IDEA_MAX = 80;
export const MAX_IDEAS = 3;
export const SCALE_STEPS = [3, 4, 5, 7, 10] as const;
export const GAME_TIME_LIMITS = [10, 20, 30, 45, 60, 90, 120, 240] as const;
export const GAME_DEFAULT_TIME_LIMIT = 20;

// ── Sélecteur ──────────────────────────────────────────────────────────────

export interface GameTypeEntry {
  key: string;
  type: GameQuestionType;
  layout?: SlideLayout;
  category: GameCategory;
  label: string;
  // Rappel affiché au survol dans le sélecteur.
  description: string;
}

export const GAME_CATEGORIES: { id: GameCategory; label: string; hint: string }[] = [
  { id: "knowledge", label: "Tester les connaissances", hint: "Une bonne réponse, des points pour les plus rapides." },
  { id: "opinion", label: "Recueillir des avis", hint: "Pas de bonne réponse ni de points : la salle s'exprime." },
  { id: "slide", label: "Diapositives", hint: "Du contenu à présenter entre deux questions, sans réponse." },
];

export const GAME_TYPE_ENTRIES: GameTypeEntry[] = [
  { key: "quiz", type: "quiz", category: "knowledge", label: "Quiz",
    description: "Une question et 2 à 6 réponses, dont une ou plusieurs bonnes. Les participants touchent la bonne tuile : plus ils sont rapides, plus ils marquent de points." },
  { key: "true_false", type: "true_false", category: "knowledge", label: "Vrai ou faux",
    description: "Une affirmation, deux boutons : Vrai ou Faux. Idéal pour casser une idée reçue en quelques secondes." },
  { key: "type_answer", type: "type_answer", category: "knowledge", label: "Réponse libre",
    description: "Les participants tapent leur réponse (un mot, un nom, un nombre). Vous indiquez jusqu'à 4 réponses acceptées ; majuscules, accents et ponctuation sont ignorés." },
  { key: "slider", type: "slider", category: "knowledge", label: "Curseur",
    description: "Les participants placent un curseur sur une échelle de nombres (une date, un pourcentage, un prix…). Ils marquent les points s'ils tombent dans la marge fixée autour de la bonne valeur." },
  { key: "pin_answer", type: "pin_answer", category: "knowledge", label: "Pointer sur l'image",
    description: "Sur une image (capture d'écran, schéma, carte…), les participants posent une épingle à l'endroit de la bonne réponse. Vous tracez la zone correcte sur l'image." },
  { key: "puzzle", type: "puzzle", category: "knowledge", label: "Remettre dans l'ordre",
    description: "2 à 6 éléments à remettre dans le bon ordre (étapes d'une méthode, dates, classement). Ils sont mélangés sur l'appareil ; les points ne comptent que si l'ordre est entièrement juste." },
  { key: "poll", type: "poll", category: "opinion", label: "Sondage",
    description: "Un vote sans bonne réponse : chacun choisit une option et la répartition s'affiche en direct. Aucun point." },
  { key: "scale", type: "scale", category: "opinion", label: "Échelle",
    description: "Chacun se positionne de 1 à 5 (ou 3 à 10 crans) entre deux libellés, par exemple « Pas du tout d'accord » → « Tout à fait d'accord ». La répartition et la moyenne s'affichent." },
  { key: "nps", type: "nps", category: "opinion", label: "Échelle NPS",
    description: "« Recommanderiez-vous… ? », noté de 0 à 10. Affiche le score NPS : la part de promoteurs (9-10) moins celle des détracteurs (0-6)." },
  { key: "drop_pin", type: "drop_pin", category: "opinion", label: "Épingles sur l'image",
    description: "Chacun pose une épingle sur une image (carte, matrice, schéma) ; toutes les épingles s'affichent ensemble, sans bonne réponse. Parfait pour une matrice « effort / impact »." },
  { key: "word_cloud", type: "word_cloud", category: "opinion", label: "Nuage de mots",
    description: "Chacun répond en un ou deux mots ; les mots les plus cités s'affichent en plus gros. Parfait pour ouvrir ou conclure une session." },
  { key: "open_ended", type: "open_ended", category: "opinion", label: "Question ouverte",
    description: "Une réponse rédigée (jusqu'à 250 caractères), affichée sans nom sur l'écran. Pour recueillir des retours, des questions ou des exemples concrets." },
  { key: "brainstorm", type: "brainstorm", category: "opinion", label: "Brainstorming",
    description: "Chacun propose jusqu'à 3 idées, qui s'affichent en post-it sur l'écran ; les idées identiques sont regroupées et comptées." },
  { key: "slide:classic", type: "slide", layout: "classic", category: "slide", label: "Classique",
    description: "Un titre, un texte et une image : pour introduire une notion entre deux questions." },
  { key: "slide:title", type: "slide", layout: "title", category: "slide", label: "Grand titre",
    description: "Un titre en très grand et un sous-titre : pour ouvrir une partie ou annoncer une pause." },
  { key: "slide:title_text", type: "slide", layout: "title_text", category: "slide", label: "Titre et texte",
    description: "Un titre et un paragraphe : pour expliquer la réponse précédente ou poser le contexte de la suivante." },
  { key: "slide:bullets", type: "slide", layout: "bullets", category: "slide", label: "Liste à puces",
    description: "Un titre et jusqu'à 6 points clés : pour récapituler l'essentiel." },
  { key: "slide:quote", type: "slide", layout: "quote", category: "slide", label: "Citation",
    description: "Une citation mise en valeur, avec son auteur : pour lancer une discussion." },
  { key: "slide:image", type: "slide", layout: "image", category: "slide", label: "Grande image",
    description: "Une image en plein écran, avec une légende facultative : un exemple, un schéma, un résultat généré par l'IA." },
  { key: "slide:video", type: "slide", layout: "video", category: "slide", label: "Vidéo",
    description: "Une vidéo YouTube ou Vimeo (ou un lien direct vers un fichier vidéo), lue sur l'écran projeté." },
];

const ENTRY_BY_KEY = new Map(GAME_TYPE_ENTRIES.map((e) => [e.key, e]));
export const entryKey = (type: GameQuestionType, layout?: SlideLayout) => (type === "slide" ? `slide:${layout ?? "classic"}` : type);
export const typeEntry = (type: GameQuestionType, layout?: SlideLayout): GameTypeEntry =>
  ENTRY_BY_KEY.get(entryKey(type, layout)) ?? GAME_TYPE_ENTRIES[0];
// Libellé court d'une question ("Quiz", "Nuage de mots", "Diapo · Citation").
export const typeLabel = (type: GameQuestionType, layout?: SlideLayout) =>
  type === "slide" ? `Diapo · ${typeEntry(type, layout).label}` : typeEntry(type).label;

// ── Réponses ───────────────────────────────────────────────────────────────

// Ce que le participant envoie, selon le type.
export interface AnswerValue {
  option?: number;   // quiz, vrai/faux, sondage
  text?: string;     // réponse libre, nuage de mots, question ouverte
  value?: number;    // curseur, échelle, NPS
  x?: number;        // épingles, en % de la largeur de l'image
  y?: number;        // … et de sa hauteur
  order?: string[];  // remettre dans l'ordre
  ideas?: string[];  // brainstorming
}

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export function answerFromJson(raw: unknown): AnswerValue | null {
  if (!raw || typeof raw !== "object") return null;
  const o = asObj(raw);
  return {
    option: num(o.option),
    text: typeof o.text === "string" ? o.text : undefined,
    value: num(o.value) ?? (typeof o.value === "string" && o.value.trim() !== "" && Number.isFinite(Number(o.value)) ? Number(o.value) : undefined),
    x: num(o.x),
    y: num(o.y),
    order: Array.isArray(o.order) ? o.order.map(String) : undefined,
    ideas: Array.isArray(o.ideas) ? o.ideas.map(String) : undefined,
  };
}

// Même normalisation que company_game_norm() en base : casse, accents,
// espaces et ponctuation en bordure ignorés.
export function normalizeAnswer(t: string): string {
  return t
    .replace(/œ/gi, "oe").replace(/æ/gi, "ae")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "");
}

// Regroupe des textes identiques (à la casse et aux accents près), du plus
// cité au moins cité ; garde la première orthographe rencontrée.
export function groupTexts(texts: string[]): { text: string; count: number }[] {
  const groups = new Map<string, { text: string; count: number; first: number }>();
  texts.forEach((raw, i) => {
    const text = raw.trim();
    const key = normalizeAnswer(text);
    if (!key) return;
    const g = groups.get(key);
    if (g) g.count += 1;
    else groups.set(key, { text, count: 1, first: i });
  });
  return [...groups.values()].sort((a, b) => b.count - a.count || a.first - b.first).map(({ text, count }) => ({ text, count }));
}

export const average = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);

// Score NPS : % de promoteurs (9-10) − % de détracteurs (0-6).
export function npsScore(values: number[]) {
  const n = values.length;
  const promoters = values.filter((v) => v >= 9).length;
  const detractors = values.filter((v) => v <= 6).length;
  return {
    n, promoters, detractors, passives: n - promoters - detractors,
    score: n ? Math.round(((promoters - detractors) / n) * 100) : null,
  };
}

export const formatNumber = (n: number, digits = 1) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: digits });
