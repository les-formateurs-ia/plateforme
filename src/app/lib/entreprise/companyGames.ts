// Jeux en direct de l'espace Entreprise (voir la migration
// 20261130120000_company_games.sql). Premier concept : le quiz live — le
// formateur lance une partie, les collaborateurs la rejoignent depuis leur
// rubrique "Jeux" et répondent en temps réel, un écran de projection affiche
// le déroulé.
//
// Le jeu (company_games, bonnes réponses comprises) n'est lisible que par le
// staff ; les élèves ne lisent que la partie (company_game_sessions), qui ne
// porte la bonne réponse qu'une fois la question corrigée. Le score et le
// chronomètre sont calculés par la base.
import { supabase } from "@/app/lib/supabase/client";
import type { CompanyGameKind, CompanyGameStatus, Json } from "@/app/lib/supabase/database.types";

export type { CompanyGameKind, CompanyGameStatus };

export const GAME_MIN_OPTIONS = 2;
export const GAME_MAX_OPTIONS = 6;
export const GAME_TIME_LIMITS = [10, 20, 30, 45, 60, 90] as const;
export const GAME_DEFAULT_TIME_LIMIT = 20;
// Une partie oubliée (jamais terminée) n'est plus proposée aux élèves après ce délai.
const LIVE_WINDOW_MS = 12 * 60 * 60 * 1000;

// ── Types ──────────────────────────────────────────────────────────────────

export interface GameOption { label: string; correct: boolean; }
export interface GameQuestion {
  id: string;
  question: string;
  options: GameOption[];
  timeLimit: number;
  doublePoints: boolean;
  explanation: string;
}

export interface CompanyGame {
  id: string;
  companyId: string;
  title: string;
  kind: CompanyGameKind;
  questions: GameQuestion[];
  updatedAt: string;
}

// La question telle que les élèves la voient : sans les bonnes réponses.
export interface PublicQuestion {
  id: string;
  question: string;
  options: string[];
  timeLimit: number;
  doublePoints: boolean;
}

export interface GameReveal {
  questionId: string;
  correct: number[];
  counts: number[];
  explanation: string | null;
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
  optionIndex: number;
  isCorrect: boolean;
  points: number;
  responseMs: number;
}

// ── Conversion base ⇄ app ──────────────────────────────────────────────────

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const newGameQuestion = (): GameQuestion => ({
  id: crypto.randomUUID(),
  question: "",
  options: [{ label: "", correct: false }, { label: "", correct: false }, { label: "", correct: false }, { label: "", correct: false }],
  timeLimit: GAME_DEFAULT_TIME_LIMIT,
  doublePoints: false,
  explanation: "",
});

function questionFromJson(raw: unknown): GameQuestion {
  const q = asObj(raw);
  return {
    id: typeof q.id === "string" && q.id ? q.id : crypto.randomUUID(),
    question: String(q.question ?? ""),
    options: asArr(q.options).map((o) => ({ label: String(asObj(o).label ?? ""), correct: asObj(o).correct === true })),
    timeLimit: Number(q.time_limit) || GAME_DEFAULT_TIME_LIMIT,
    doublePoints: q.double_points === true,
    explanation: String(q.explanation ?? ""),
  };
}

const questionToJson = (q: GameQuestion): Json => ({
  id: q.id,
  question: q.question.trim(),
  options: q.options.filter((o) => o.label.trim()).map((o) => ({ label: o.label.trim(), correct: o.correct })),
  time_limit: q.timeLimit,
  double_points: q.doublePoints,
  explanation: q.explanation.trim(),
});

type GameRow = { id: string; company_id: string; title: string; kind: CompanyGameKind; questions: Json; updated_at: string };
const mapGame = (r: GameRow): CompanyGame => ({
  id: r.id, companyId: r.company_id, title: r.title, kind: r.kind, questions: asArr(r.questions).map(questionFromJson), updatedAt: r.updated_at,
});

type SessionRow = {
  id: string; game_id: string | null; company_id: string; title: string; status: CompanyGameStatus;
  question_id: string | null; question_index: number | null; question_count: number; played_ids: Json; question: Json | null;
  question_started_at: string | null; question_ends_at: string | null; reveal: Json | null; created_at: string; ended_at: string | null;
};

export function mapSession(r: SessionRow): GameSession {
  const q = r.question ? asObj(r.question) : null;
  const rv = r.reveal ? asObj(r.reveal) : null;
  return {
    id: r.id, gameId: r.game_id, companyId: r.company_id, title: r.title, status: r.status,
    questionId: r.question_id, questionIndex: r.question_index, questionCount: r.question_count, playedIds: asArr(r.played_ids).map(String),
    question: q ? {
      id: String(q.id ?? ""), question: String(q.question ?? ""), options: asArr(q.options).map(String),
      timeLimit: Number(q.time_limit) || GAME_DEFAULT_TIME_LIMIT, doublePoints: q.double_points === true,
    } : null,
    startedAt: r.question_started_at, endsAt: r.question_ends_at,
    reveal: rv ? {
      questionId: String(rv.question_id ?? ""), correct: asArr(rv.correct).map(Number), counts: asArr(rv.counts).map(Number),
      explanation: typeof rv.explanation === "string" ? rv.explanation : null,
    } : null,
    createdAt: r.created_at, endedAt: r.ended_at,
  };
}

type PlayerRow = { id: string; profile_id: string; display_name: string; score: number; streak: number; correct_count: number; joined_at: string };
const mapPlayer = (r: PlayerRow): GamePlayer => ({
  id: r.id, profileId: r.profile_id, displayName: r.display_name, score: r.score, streak: r.streak, correctCount: r.correct_count, joinedAt: r.joined_at,
});

type AnswerRow = { id: string; player_id: string; question_id: string; option_index: number; is_correct: boolean; points: number; response_ms: number };
const mapAnswer = (r: AnswerRow): GameAnswer => ({
  id: r.id, playerId: r.player_id, questionId: r.question_id, optionIndex: r.option_index, isCorrect: r.is_correct, points: r.points, responseMs: r.response_ms,
});

// Message d'erreur lisible (les fonctions SQL lèvent des messages en français).
export const gameErrorMessage = (err: unknown, fallback = "Une erreur est survenue.") =>
  (err && typeof err === "object" && "message" in err && typeof err.message === "string" && err.message) || fallback;

// Une question jouable : un intitulé, au moins deux réponses, au moins une bonne.
export function questionProblem(q: GameQuestion): string | null {
  const filled = q.options.filter((o) => o.label.trim());
  if (!q.question.trim()) return "l'intitulé est vide";
  if (filled.length < GAME_MIN_OPTIONS) return "il faut au moins deux réponses";
  if (!filled.some((o) => o.correct)) return "aucune bonne réponse n'est cochée";
  return null;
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

export async function submitGameAnswer(sessionId: string, questionId: string, optionIndex: number): Promise<void> {
  const { error } = await supabase.rpc("submit_company_game_answer", { p_session_id: sessionId, p_question_id: questionId, p_option_index: optionIndex });
  if (error) throw error;
}

const PLAYER_COLUMNS = "id, profile_id, display_name, score, streak, correct_count, joined_at";
const ANSWER_COLUMNS = "id, player_id, question_id, option_index, is_correct, points, response_ms";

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
