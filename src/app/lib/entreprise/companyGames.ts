// Jeux en direct de l'espace Entreprise (voir les migrations
// 20261130120000_company_games.sql et 20261130150000_company_game_question_types.sql) :
// le formateur lance une partie, les collaborateurs la rejoignent depuis leur
// rubrique "Jeux" et répondent en temps réel, un écran de projection affiche
// le déroulé. Chaque question a son type (quiz, nuage de mots, diapositive…),
// décrit dans gameQuestionTypes.ts.
//
// Le jeu (company_games, bonnes réponses comprises) n'est lisible que par le
// staff ; les élèves ne lisent que la partie (company_game_sessions), qui ne
// porte la bonne réponse qu'une fois la question corrigée. Le score et le
// chronomètre sont calculés par la base.
import { supabase } from "@/app/lib/supabase/client";
import type { CompanyGameKind, CompanyGameStatus, Json } from "@/app/lib/supabase/database.types";
import {
  asQuestionType, asSlideLayout, answerFromJson, isScored, normalizeAnswer,
  GAME_DEFAULT_TIME_LIMIT, GAME_MIN_OPTIONS, GAME_MIN_ITEMS,
  type GameQuestionType, type SlideLayout, type AnswerValue,
} from "@/app/lib/entreprise/gameQuestionTypes";

export * from "@/app/lib/entreprise/gameQuestionTypes";
export type { CompanyGameKind, CompanyGameStatus };

// Une partie oubliée (jamais terminée) n'est plus proposée aux élèves après ce délai.
const LIVE_WINDOW_MS = 12 * 60 * 60 * 1000;
const LETTERS = "ABCDEF";

// ── Types ──────────────────────────────────────────────────────────────────

export interface GameOption { label: string; correct: boolean; }
export interface SliderConfig { min: number; max: number; step: number; correct: number; tolerance: number; unit: string; }
// Zone correcte d'une question "Pointer sur l'image", en % de l'image.
export interface PinZone { x: number; y: number; w: number; h: number; }
export interface ScaleConfig { steps: number; minLabel: string; maxLabel: string; }
export interface SlideConfig { layout: SlideLayout; body: string; bullets: string[]; author: string; video: string; }

// Une question du jeu. Tous les champs existent quel que soit le type (plus
// simple à éditer) ; seuls ceux du type sont enregistrés.
export interface GameQuestion {
  id: string;
  type: GameQuestionType;
  question: string;        // intitulé (titre pour une diapositive)
  image: string;           // URL publique ; requise pour les épingles et la grande image
  timeLimit: number;
  doublePoints: boolean;   // questions notées seulement
  explanation: string;     // affichée à la correction
  options: GameOption[];   // quiz, vrai/faux, sondage
  accepted: string[];      // réponse libre
  slider: SliderConfig;
  zone: PinZone | null;    // pointer sur l'image
  items: string[];         // remettre dans l'ordre, dans le bon ordre
  scale: ScaleConfig;      // échelle (libellés aussi pour le NPS)
  slide: SlideConfig;
}

export interface CompanyGame {
  id: string;
  companyId: string;
  title: string;
  kind: CompanyGameKind;
  questions: GameQuestion[];
  updatedAt: string;
}

// La question telle que les élèves la voient : sans la bonne réponse.
export interface PublicQuestion {
  id: string;
  type: GameQuestionType;
  question: string;
  image: string | null;
  timeLimit: number;
  doublePoints: boolean;
  options: string[];  // types à choix
  items: string[];    // à remettre dans l'ordre (mélangés par la base)
  slider: { min: number; max: number; step: number; unit: string } | null;
  scale: { steps: number; minLabel: string; maxLabel: string } | null; // échelle et NPS
  slide: { layout: SlideLayout; body: string; bullets: string[]; author: string; video: string } | null;
}

// La correction, publiée par la base au moment de corriger.
export interface GameReveal {
  questionId: string;
  type: GameQuestionType;
  correct: number[];    // types à choix notés
  counts: number[];     // types à choix
  explanation: string | null;
  accepted: string[];   // réponse libre
  value: number | null; // curseur
  tolerance: number;
  zone: PinZone | null; // pointer sur l'image
  order: string[];      // remettre dans l'ordre
}

export interface GameSession {
  id: string;
  gameId: string | null;
  companyId: string;
  title: string;
  status: CompanyGameStatus;
  questionId: string | null;
  questionIndex: number | null;
  questionCount: number;
  playedIds: string[];
  question: PublicQuestion | null;
  startedAt: string | null;
  endsAt: string | null;
  reveal: GameReveal | null;
  createdAt: string;
  endedAt: string | null;
}

export interface GamePlayer {
  id: string;
  profileId: string;
  displayName: string;
  score: number;
  streak: number;
  correctCount: number;
  joinedAt: string;
}

export interface GameAnswer {
  id: string;
  playerId: string;
  questionId: string;
  optionIndex: number | null;
  value: AnswerValue | null;
  isCorrect: boolean | null; // null : question sans bonne réponse
  points: number;
  responseMs: number;
}

// ── Conversion base ⇄ app ──────────────────────────────────────────────────

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : v === null || v === undefined ? "" : String(v));
const numOr = (v: unknown, fallback: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const zoneFrom = (v: unknown): PinZone | null => {
  const z = asObj(v);
  const [x, y, w, h] = [z.x, z.y, z.w, z.h].map((n) => numOr(n, NaN));
  return [x, y, w, h].every(Number.isFinite) && w > 0 && h > 0 ? { x, y, w, h } : null;
};

const DEFAULT_TIME: Partial<Record<GameQuestionType, number>> = {
  true_false: 10, puzzle: 30, pin_answer: 30, drop_pin: 30, word_cloud: 30, open_ended: 60, brainstorm: 90,
};
const emptyOptions = (n: number): GameOption[] => Array.from({ length: n }, () => ({ label: "", correct: false }));

export function newGameQuestion(type: GameQuestionType = "quiz", layout: SlideLayout = "classic"): GameQuestion {
  return {
    id: crypto.randomUUID(),
    type,
    question: "",
    image: "",
    timeLimit: DEFAULT_TIME[type] ?? GAME_DEFAULT_TIME_LIMIT,
    doublePoints: false,
    explanation: "",
    options: type === "true_false" ? [{ label: "Vrai", correct: false }, { label: "Faux", correct: false }]
      : type === "quiz" || type === "poll" ? emptyOptions(4) : [],
    accepted: [""],
    slider: { min: 0, max: 100, step: 1, correct: 50, tolerance: 0, unit: "" },
    zone: null,
    items: ["", "", "", ""],
    scale: type === "nps"
      ? { steps: 11, minLabel: "Pas du tout probable", maxLabel: "Très probable" }
      : { steps: 5, minLabel: "Pas du tout d'accord", maxLabel: "Tout à fait d'accord" },
    slide: { layout, body: "", bullets: ["", "", ""], author: "", video: "" },
  };
}

function questionFromJson(raw: unknown): GameQuestion {
  const q = asObj(raw);
  const type = asQuestionType(q.type);
  const base = newGameQuestion(type, asSlideLayout(q.layout));
  const texts = (v: unknown, fallback: string[]) => (Array.isArray(v) && v.length ? v.map(str) : fallback);
  return {
    ...base,
    id: typeof q.id === "string" && q.id ? q.id : base.id,
    question: str(q.question),
    image: str(q.image),
    timeLimit: numOr(q.time_limit, base.timeLimit),
    doublePoints: q.double_points === true,
    explanation: str(q.explanation),
    options: Array.isArray(q.options)
      ? asArr(q.options).map((o) => ({ label: str(asObj(o).label), correct: asObj(o).correct === true }))
      : base.options,
    accepted: texts(q.accepted, base.accepted),
    slider: {
      min: numOr(q.min, base.slider.min), max: numOr(q.max, base.slider.max), step: numOr(q.step, base.slider.step),
      correct: numOr(q.correct, base.slider.correct), tolerance: numOr(q.tolerance, base.slider.tolerance), unit: str(q.unit),
    },
    zone: zoneFrom(q.zone),
    items: texts(q.items, base.items),
    scale: {
      steps: numOr(q.steps, base.scale.steps),
      minLabel: typeof q.min_label === "string" ? q.min_label : base.scale.minLabel,
      maxLabel: typeof q.max_label === "string" ? q.max_label : base.scale.maxLabel,
    },
    slide: { layout: asSlideLayout(q.layout), body: str(q.body), bullets: texts(q.bullets, base.slide.bullets), author: str(q.author), video: str(q.video) },
  };
}

const trimList = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

// La question telle qu'elle sera enregistrée : textes nettoyés, lignes vides retirées.
export function cleanQuestion(q: GameQuestion): GameQuestion {
  return {
    ...q,
    question: q.question.trim(),
    image: q.image.trim(),
    explanation: q.explanation.trim(),
    options: q.type === "true_false"
      ? q.options
      : q.options.filter((o) => o.label.trim()).map((o) => ({ label: o.label.trim(), correct: q.type === "poll" ? false : o.correct })),
    accepted: trimList(q.accepted),
    items: trimList(q.items),
    scale: { ...q.scale, minLabel: q.scale.minLabel.trim(), maxLabel: q.scale.maxLabel.trim() },
    slider: { ...q.slider, unit: q.slider.unit.trim() },
    slide: { ...q.slide, body: q.slide.body.trim(), bullets: trimList(q.slide.bullets), author: q.slide.author.trim(), video: q.slide.video.trim() },
  };
}

const questionToJson = (raw: GameQuestion): Json => {
  const q = cleanQuestion(raw);
  const out: { [key: string]: Json } = { id: q.id, type: q.type, question: q.question, time_limit: q.timeLimit, explanation: q.explanation };
  if (q.image) out.image = q.image;
  if (isScored(q.type)) out.double_points = q.doublePoints;
  switch (q.type) {
    case "quiz": case "true_false": case "poll":
      out.options = q.options.map((o) => ({ label: o.label, correct: o.correct }));
      break;
    case "type_answer":
      out.accepted = q.accepted;
      break;
    case "slider":
      Object.assign(out, { min: q.slider.min, max: q.slider.max, step: q.slider.step, correct: q.slider.correct, tolerance: q.slider.tolerance, unit: q.slider.unit });
      break;
    case "pin_answer":
      if (q.zone) out.zone = { ...q.zone };
      break;
    case "puzzle":
      out.items = q.items;
      break;
    case "scale":
      Object.assign(out, { steps: q.scale.steps, min_label: q.scale.minLabel, max_label: q.scale.maxLabel });
      break;
    case "nps":
      Object.assign(out, { min_label: q.scale.minLabel, max_label: q.scale.maxLabel });
      break;
    case "slide":
      Object.assign(out, { layout: q.slide.layout, body: q.slide.body, bullets: q.slide.bullets, author: q.slide.author, video: q.slide.video });
      break;
  }
  return out;
};

type GameRow = { id: string; company_id: string; title: string; kind: CompanyGameKind; questions: Json; updated_at: string };
const mapGame = (r: GameRow): CompanyGame => ({
  id: r.id, companyId: r.company_id, title: r.title, kind: r.kind, questions: asArr(r.questions).map(questionFromJson), updatedAt: r.updated_at,
});

type SessionRow = {
  id: string; game_id: string | null; company_id: string; title: string; status: CompanyGameStatus;
  question_id: string | null; question_index: number | null; question_count: number; played_ids: Json; question: Json | null;
  question_started_at: string | null; question_ends_at: string | null; reveal: Json | null; created_at: string; ended_at: string | null;
};

function publicQuestionFrom(raw: Json): PublicQuestion {
  const q = asObj(raw);
  const type = asQuestionType(q.type);
  return {
    id: str(q.id), type, question: str(q.question), image: typeof q.image === "string" && q.image ? q.image : null,
    timeLimit: numOr(q.time_limit, GAME_DEFAULT_TIME_LIMIT), doublePoints: q.double_points === true,
    options: asArr(q.options).map(str),
    items: asArr(q.items).map(str),
    slider: type === "slider" ? { min: numOr(q.min, 0), max: numOr(q.max, 100), step: numOr(q.step, 1), unit: str(q.unit) } : null,
    scale: type === "scale" || type === "nps"
      ? { steps: type === "nps" ? 11 : numOr(q.steps, 5), minLabel: str(q.min_label), maxLabel: str(q.max_label) }
      : null,
    slide: type === "slide"
      ? { layout: asSlideLayout(q.layout), body: str(q.body), bullets: asArr(q.bullets).map(str), author: str(q.author), video: str(q.video) }
      : null,
  };
}

function revealFrom(raw: Json, fallbackType: GameQuestionType): GameReveal {
  const rv = asObj(raw);
  return {
    questionId: str(rv.question_id),
    type: rv.type ? asQuestionType(rv.type) : fallbackType,
    correct: asArr(rv.correct).map(Number),
    counts: asArr(rv.counts).map(Number),
    explanation: typeof rv.explanation === "string" ? rv.explanation : null,
    accepted: asArr(rv.accepted).map(str),
    value: rv.value === undefined || rv.value === null ? null : numOr(rv.value, 0),
    tolerance: numOr(rv.tolerance, 0),
    zone: zoneFrom(rv.zone),
    order: asArr(rv.order).map(str),
  };
}

export function mapSession(r: SessionRow): GameSession {
  const question = r.question ? publicQuestionFrom(r.question) : null;
  return {
    id: r.id, gameId: r.game_id, companyId: r.company_id, title: r.title, status: r.status,
    questionId: r.question_id, questionIndex: r.question_index, questionCount: r.question_count, playedIds: asArr(r.played_ids).map(String),
    question,
    startedAt: r.question_started_at, endsAt: r.question_ends_at,
    reveal: r.reveal ? revealFrom(r.reveal, question?.type ?? "quiz") : null,
    createdAt: r.created_at, endedAt: r.ended_at,
  };
}

type PlayerRow = { id: string; profile_id: string; display_name: string; score: number; streak: number; correct_count: number; joined_at: string };
const mapPlayer = (r: PlayerRow): GamePlayer => ({
  id: r.id, profileId: r.profile_id, displayName: r.display_name, score: r.score, streak: r.streak, correctCount: r.correct_count, joinedAt: r.joined_at,
});

type AnswerRow = {
  id: string; player_id: string; question_id: string; option_index: number | null; value: Json | null;
  is_correct: boolean | null; points: number; response_ms: number;
};
const mapAnswer = (r: AnswerRow): GameAnswer => ({
  id: r.id, playerId: r.player_id, questionId: r.question_id, optionIndex: r.option_index,
  value: answerFromJson(r.value) ?? (r.option_index !== null ? { option: r.option_index } : null),
  isCorrect: r.is_correct, points: r.points, responseMs: r.response_ms,
});

// Message d'erreur lisible (les fonctions SQL lèvent des messages en français).
export const gameErrorMessage = (err: unknown, fallback = "Une erreur est survenue.") =>
  (err && typeof err === "object" && "message" in err && typeof err.message === "string" && err.message) || fallback;

// Ce qui empêche de jouer une question (null : jouable). Mêmes règles que
// company_game_question_problem() en base.
export function questionProblem(raw: GameQuestion): string | null {
  const q = cleanQuestion(raw);
  if (q.type === "slide") {
    const s = q.slide;
    if (s.layout === "video" && !s.video) return "aucune vidéo";
    if (s.layout === "video" && !videoSource(s.video)) return "lien vidéo invalide";
    if (s.layout === "image" && !q.image) return "aucune image";
    if (s.layout !== "video" && !q.question && !s.body && !q.image && !s.bullets.length) return "la diapositive est vide";
    return null;
  }
  if (!q.question) return "l'intitulé est vide";
  switch (q.type) {
    case "quiz": case "true_false":
      if (q.options.length < GAME_MIN_OPTIONS) return "il faut au moins deux réponses";
      if (!q.options.some((o) => o.correct)) return "aucune bonne réponse n'est cochée";
      break;
    case "poll":
      if (q.options.length < GAME_MIN_OPTIONS) return "il faut au moins deux réponses";
      break;
    case "type_answer":
      if (!q.accepted.some((a) => normalizeAnswer(a))) return "aucune réponse acceptée";
      break;
    case "slider": {
      const { min, max, step, correct, tolerance } = q.slider;
      if (![min, max, step, correct, tolerance].every(Number.isFinite)) return "le curseur est incomplet";
      if (min >= max) return "le minimum doit être inférieur au maximum";
      if (step <= 0) return "le pas doit être positif";
      if (correct < min || correct > max) return "la bonne valeur sort du curseur";
      break;
    }
    case "pin_answer":
      if (!q.image) return "aucune image";
      if (!q.zone) return "aucune zone correcte";
      break;
    case "drop_pin":
      if (!q.image) return "aucune image";
      break;
    case "puzzle":
      if (q.items.length < GAME_MIN_ITEMS) return "il faut au moins deux éléments";
      if (new Set(q.items.map(normalizeAnswer)).size < q.items.length) return "deux éléments sont identiques";
      break;
  }
  return null;
}

// Question encore vierge (ajoutée puis laissée telle quelle) : ignorée à l'enregistrement.
export function isBlankQuestion(q: GameQuestion): boolean {
  if (q.question.trim() || q.image.trim() || q.explanation.trim()) return false;
  switch (q.type) {
    case "quiz": case "poll": return q.options.every((o) => !o.label.trim());
    case "true_false": return !q.options.some((o) => o.correct);
    case "type_answer": return q.accepted.every((a) => !a.trim());
    case "puzzle": return q.items.every((i) => !i.trim());
    case "slide": return !q.slide.body.trim() && q.slide.bullets.every((b) => !b.trim()) && !q.slide.author.trim() && !q.slide.video.trim();
    default: return true;
  }
}

// ── Lecture des réponses ───────────────────────────────────────────────────

export const answerChoice = (a: GameAnswer) => a.optionIndex ?? a.value?.option ?? null;

export const choiceCounts = (optionCount: number, answers: GameAnswer[]) =>
  Array.from({ length: optionCount }, (_, i) => answers.filter((a) => answerChoice(a) === i).length);

// La réponse d'un participant, en une ligne lisible.
export function describeAnswer(q: PublicQuestion, a: AnswerValue | null): string {
  if (!a) return "";
  switch (q.type) {
    case "quiz": case "true_false": case "poll":
      return a.option !== undefined ? `${LETTERS[a.option] ?? "?"} · ${q.options[a.option] ?? ""}` : "";
    case "slider":
      return a.value !== undefined ? `${a.value.toLocaleString("fr-FR")}${q.slider?.unit ? ` ${q.slider.unit}` : ""}` : "";
    case "scale":
      return a.value !== undefined ? `${a.value} sur ${q.scale?.steps ?? 5}` : "";
    case "nps":
      return a.value !== undefined ? `${a.value} sur 10` : "";
    case "pin_answer": case "drop_pin":
      return "Épingle posée";
    case "puzzle":
      return (a.order ?? []).join(" → ");
    case "brainstorm":
      return (a.ideas ?? []).join(" · ");
    default:
      return a.text ?? "";
  }
}

// ── Vidéo des diapositives ─────────────────────────────────────────────────

// YouTube et Vimeo : lecteur intégré ; autre lien : fichier vidéo lu tel quel.
export function videoSource(url: string): { kind: "embed" | "file"; src: string } | null {
  const raw = url.trim();
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return id ? { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    return id ? { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = u.pathname.match(/(\d{5,})/)?.[1];
    return id ? { kind: "embed", src: `https://player.vimeo.com/video/${id}` } : null;
  }
  return { kind: "file", src: u.toString() };
}

// ── Images des questions ───────────────────────────────────────────────────

const GAME_MEDIA_BUCKET = "company-game-media";
export const GAME_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

export async function uploadGameImage(companyId: string, file: File): Promise<string> {
  const ext = IMAGE_EXT[file.type];
  if (!ext) throw new Error("Format non pris en charge : PNG, JPEG, WEBP ou GIF.");
  if (file.size > GAME_IMAGE_MAX_BYTES) throw new Error("Image trop lourde (10 Mo maximum).");
  const path = `${companyId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(GAME_MEDIA_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from(GAME_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ── Jeux (staff) ───────────────────────────────────────────────────────────

const GAME_COLUMNS = "id, company_id, title, kind, questions, updated_at";

export async function listCompanyGames(companyId: string): Promise<CompanyGame[]> {
  const { data, error } = await supabase.from("company_games").select(GAME_COLUMNS).eq("company_id", companyId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapGame);
}

export async function getCompanyGame(gameId: string): Promise<CompanyGame | null> {
  const { data, error } = await supabase.from("company_games").select(GAME_COLUMNS).eq("id", gameId).maybeSingle();
  if (error) throw error;
  return data ? mapGame(data) : null;
}

export async function createCompanyGame(companyId: string, title: string, questions: GameQuestion[], createdBy: string): Promise<CompanyGame> {
  const { data, error } = await supabase
    .from("company_games")
    .insert({ company_id: companyId, title: title.trim(), questions: questions.map(questionToJson), created_by: createdBy })
    .select(GAME_COLUMNS)
    .single();
  if (error || !data) throw error ?? new Error("Erreur inconnue");
  return mapGame(data);
}

// Copie un jeu dans une ou plusieurs entreprises (la sienne comprise) : chaque
// copie est un jeu indépendant (nouvel identifiant, nouvelles questions),
// sans lien avec l'original ni ses parties. Les images restent partagées
// (même URL publique) : elles ne sont jamais modifiées en place.
export async function copyCompanyGame(game: CompanyGame, companyIds: string[], createdBy: string): Promise<number> {
  if (!companyIds.length) return 0;
  const rows = companyIds.map((companyId) => ({
    company_id: companyId,
    title: companyId === game.companyId ? `${game.title} (copie)` : game.title,
    questions: game.questions.map((q) => questionToJson({ ...q, id: crypto.randomUUID() })),
    created_by: createdBy,
  }));
  const { error } = await supabase.from("company_games").insert(rows);
  if (error) throw error;
  return rows.length;
}

// Types utilisés par un jeu, dans l'ordre d'apparition (toutes les mises en
// page de diapositive comptent pour un seul type "slide").
export function gameTypes(game: CompanyGame): GameQuestionType[] {
  return [...new Set(game.questions.map((q) => q.type))];
}

// Type qui caractérise le jeu : le plus fréquent hors diapositives (à
// égalité, le premier rencontré) ; "slide" si le jeu n'a que des diapos.
export function mainGameType(game: CompanyGame): GameQuestionType {
  const counts = new Map<GameQuestionType, number>();
  for (const q of game.questions) if (q.type !== "slide") counts.set(q.type, (counts.get(q.type) ?? 0) + 1);
  let best: GameQuestionType | null = null;
  for (const [t, n] of counts) if (best === null || n > counts.get(best)!) best = t;
  return best ?? (game.questions.length ? "slide" : "quiz");
}

export async function updateCompanyGame(gameId: string, patch: { title?: string; questions?: GameQuestion[] }): Promise<void> {
  const fields: { title?: string; questions?: Json } = {};
  if (patch.title !== undefined) fields.title = patch.title.trim();
  if (patch.questions !== undefined) fields.questions = patch.questions.map(questionToJson);
  const { error } = await supabase.from("company_games").update(fields).eq("id", gameId);
  if (error) throw error;
}

export async function deleteCompanyGame(gameId: string): Promise<void> {
  const { error } = await supabase.from("company_games").delete().eq("id", gameId);
  if (error) throw error;
}

// ── Parties ────────────────────────────────────────────────────────────────

const SESSION_COLUMNS = "id, game_id, company_id, title, status, question_id, question_index, question_count, played_ids, question, question_started_at, question_ends_at, reveal, created_at, ended_at";

export async function launchGameSession(game: CompanyGame, hostId: string): Promise<string> {
  const { data, error } = await supabase
    .from("company_game_sessions")
    .insert({ game_id: game.id, company_id: game.companyId, title: game.title, question_count: game.questions.length, host_id: hostId })
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("Erreur inconnue");
  return data.id;
}

export async function getGameSession(sessionId: string): Promise<GameSession | null> {
  const { data, error } = await supabase.from("company_game_sessions").select(SESSION_COLUMNS).eq("id", sessionId).maybeSingle();
  if (error) throw error;
  return data ? mapSession(data) : null;
}

export async function listCompanyGameSessions(companyId: string, limit = 30): Promise<GameSession[]> {
  const { data, error } = await supabase
    .from("company_game_sessions").select(SESSION_COLUMNS).eq("company_id", companyId)
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map(mapSession);
}

// En cours = pas terminée et lancée il y a moins de 12 h.
export const isSessionLive = (s: GameSession) => s.status !== "ended" && Date.now() - new Date(s.createdAt).getTime() < LIVE_WINDOW_MS;

export async function setGameSessionStatus(sessionId: string, status: "leaderboard" | "ended"): Promise<void> {
  const { error } = await supabase
    .from("company_game_sessions")
    .update(status === "ended" ? { status, ended_at: new Date().toISOString() } : { status })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function deleteGameSession(sessionId: string): Promise<void> {
  const { error } = await supabase.from("company_game_sessions").delete().eq("id", sessionId);
  if (error) throw error;
}

export async function startGameQuestion(sessionId: string, questionId: string): Promise<void> {
  const { error } = await supabase.rpc("start_company_game_question", { p_session_id: sessionId, p_question_id: questionId });
  if (error) throw error;
}

export async function extendGameQuestion(sessionId: string, seconds: number): Promise<void> {
  const { error } = await supabase.rpc("extend_company_game_question", { p_session_id: sessionId, p_seconds: seconds });
  if (error) throw error;
}

export async function revealGameQuestion(sessionId: string): Promise<void> {
  const { error } = await supabase.rpc("reveal_company_game_question", { p_session_id: sessionId });
  if (error) throw error;
}

// ── Joueurs et réponses ────────────────────────────────────────────────────

export async function joinGameSession(sessionId: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_company_game", { p_session_id: sessionId });
  if (error) throw error;
  return data;
}

export async function submitGameAnswer(sessionId: string, questionId: string, answer: AnswerValue): Promise<void> {
  const payload = JSON.parse(JSON.stringify(answer)) as Json; // sans les champs undefined
  const { error } = await supabase.rpc("submit_company_game_answer", { p_session_id: sessionId, p_question_id: questionId, p_answer: payload });
  if (error) throw error;
}

const PLAYER_COLUMNS = "id, profile_id, display_name, score, streak, correct_count, joined_at";
const ANSWER_COLUMNS = "id, player_id, question_id, option_index, value, is_correct, points, response_ms";

export async function listGamePlayers(sessionId: string): Promise<GamePlayer[]> {
  const { data, error } = await supabase.from("company_game_players").select(PLAYER_COLUMNS).eq("session_id", sessionId).order("joined_at");
  if (error) throw error;
  return (data ?? []).map(mapPlayer);
}

export async function removeGamePlayer(playerId: string): Promise<void> {
  const { error } = await supabase.from("company_game_players").delete().eq("id", playerId);
  if (error) throw error;
}

// Staff : toutes les réponses de la partie. Élève : les siennes (RLS).
export async function listGameAnswers(sessionId: string): Promise<GameAnswer[]> {
  const { data, error } = await supabase.from("company_game_answers").select(ANSWER_COLUMNS).eq("session_id", sessionId);
  if (error) throw error;
  return (data ?? []).map(mapAnswer);
}

// Nombre de participants par partie (historique staff).
export async function countPlayersBySession(sessionIds: string[]): Promise<Map<string, GamePlayer[]>> {
  const out = new Map<string, GamePlayer[]>();
  if (!sessionIds.length) return out;
  const { data, error } = await supabase.from("company_game_players").select(`session_id, ${PLAYER_COLUMNS}`).in("session_id", sessionIds);
  if (error) throw error;
  for (const r of data ?? []) {
    const list = out.get(r.session_id) ?? [];
    list.push(mapPlayer(r));
    out.set(r.session_id, list);
  }
  return out;
}

// Parties auxquelles un élève a participé, avec sa place.
export async function listMyGameResults(profileId: string): Promise<{ sessionId: string; score: number; rank: number; total: number }[]> {
  const { data: mine, error } = await supabase.from("company_game_players").select("session_id").eq("profile_id", profileId);
  if (error) throw error;
  const ids = (mine ?? []).map((r) => r.session_id);
  const bySession = await countPlayersBySession(ids);
  return ids.map((sessionId) => {
    const ranked = rankPlayers(bySession.get(sessionId) ?? []);
    const me = ranked.find((p) => p.profileId === profileId);
    return { sessionId, score: me?.score ?? 0, rank: me?.rank ?? 0, total: ranked.length };
  });
}

// Classement : score décroissant, ex æquo à la même place.
export function rankPlayers(players: GamePlayer[]): (GamePlayer & { rank: number })[] {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.joinedAt.localeCompare(b.joinedAt));
  let rank = 0;
  return sorted.map((p, i) => {
    if (i === 0 || p.score !== sorted[i - 1].score) rank = i + 1;
    return { ...p, rank };
  });
}

// ── Horloge du serveur ─────────────────────────────────────────────────────

// Décalage (ms) entre l'horloge du serveur et celle de l'appareil : le
// compte à rebours se cale sur question_ends_at, fixé par le serveur.
export async function measureServerOffset(): Promise<number> {
  const t0 = Date.now();
  const { data, error } = await supabase.rpc("company_game_now");
  const t1 = Date.now();
  if (error || !data) return 0;
  return new Date(data).getTime() - (t0 + t1) / 2;
}

// ── Temps réel ─────────────────────────────────────────────────────────────

export interface GameLiveHandlers {
  onSession?: (s: GameSession) => void;
  onSessionDeleted?: () => void;
  onPlayer?: (p: GamePlayer) => void;
  onPlayersChanged?: () => void; // un participant retiré : relire la liste
  onAnswer?: (a: GameAnswer) => void;
  onReconnect?: () => void; // abonnement (re)établi : relire l'état pour combler un trou
}

export function subscribeGameSession(sessionId: string, h: GameLiveHandlers): () => void {
  const channel = supabase.channel(`company-game:${sessionId}:${crypto.randomUUID()}`);
  channel.on("postgres_changes", { event: "*", schema: "public", table: "company_game_sessions", filter: `id=eq.${sessionId}` }, (payload) => {
    if (payload.eventType === "DELETE") h.onSessionDeleted?.();
    else h.onSession?.(mapSession(payload.new as SessionRow));
  });
  if (h.onPlayer || h.onPlayersChanged) {
    channel.on("postgres_changes", { event: "*", schema: "public", table: "company_game_players", filter: `session_id=eq.${sessionId}` }, (payload) => {
      if (payload.eventType === "DELETE") h.onPlayersChanged?.();
      else h.onPlayer?.(mapPlayer(payload.new as PlayerRow));
    });
  }
  if (h.onAnswer) {
    channel.on("postgres_changes", { event: "INSERT", schema: "public", table: "company_game_answers", filter: `session_id=eq.${sessionId}` },
      (payload) => h.onAnswer?.(mapAnswer(payload.new as AnswerRow)));
  }
  let first = true;
  channel.subscribe((status) => {
    if (status !== "SUBSCRIBED") return;
    if (!first) h.onReconnect?.();
    first = false;
  });
  return () => { void supabase.removeChannel(channel); };
}

// Parties d'une entreprise en direct (rubrique "Jeux" de l'élève).
export function subscribeCompanyGameSessions(companyId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`company-games:${companyId}:${crypto.randomUUID()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "company_game_sessions", filter: `company_id=eq.${companyId}` }, () => onChange())
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}
