// Import CSV des quiz entreprise (positionnement / validation, et quiz
// live). Une ligne par question, séparateur « ; », ligne d'en-tête facultative :
//   section;description_section;question;type;reponse_1;points_1;…;reponse_6;points_6;explication
// - section : renseignée, la question ouvre une nouvelle section (titre),
//   description_section en est la phrase d'introduction ;
// - type : « unique » (par défaut) ou « multiple » ;
// - points_N : points de la réponse N (entier, vide = 0, négatif possible) ;
//   une question sans aucun point est une auto-évaluation, hors score.
// Réponses vides ignorées (2 minimum). L'ancien format (question;reponse_1…
// reponse_5;bonne_reponse;explication, avec son en-tête) reste accepté : la
// bonne réponse vaut 1 point.
import type { QuizQuestionDraft, QuizQuestionType } from "@/app/lib/entreprise/companyPositioning";

const ANSWER_COUNT = 6;
const HEADER = [
  "section", "description_section", "question", "type",
  ...Array.from({ length: ANSWER_COUNT }, (_, i) => [`reponse_${i + 1}`, `points_${i + 1}`]).flat(),
  "explication",
];
const LEGACY_ANSWER_COUNT = 5;

// Excel (Windows, français) enregistre souvent en Windows-1252 plutôt qu'en
// UTF-8 : on retente dans cet encodage si le fichier n'est pas de l'UTF-8 valide.
async function readText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1252").decode(buffer);
  }
  return text.replace(/^﻿/, "");
}

// Parseur CSV minimal : guillemets doubles (avec "" échappé et retours à la
// ligne dans une cellule), fins de ligne \n ou \r\n.
function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const normalize = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function resolveCorrect(raw: string, answers: string[]): number | null {
  const value = raw.trim();
  if (!value) return null;
  const digits = value.match(/^(?:r[ée]ponse[\s_-]*)?(\d)$/i);
  if (digits) return Number(digits[1]) - 1;
  if (/^[a-e]$/i.test(value)) return value.toLowerCase().charCodeAt(0) - 97;
  const index = answers.findIndex((a) => a && normalize(a) === normalize(value));
  return index >= 0 ? index : null;
}

function parseType(raw: string): QuizQuestionType | null {
  const v = normalize(raw).replace(/^choix\s*/, "");
  if (!v || v === "unique" || v === "single" || v === "u") return "single";
  if (v === "multiple" || v === "multiples" || v === "m") return "multiple";
  return null;
}

export interface QuizCsvResult { questions: QuizQuestionDraft[]; errors: string[]; }

// Ancien format : question;reponse_1…reponse_5;bonne_reponse;explication.
function parseLegacyRow(cells: string[], line: number, questions: QuizQuestionDraft[], errors: string[]) {
  const question = (cells[0] ?? "").trim();
  const answers = Array.from({ length: LEGACY_ANSWER_COUNT }, (_, j) => (cells[1 + j] ?? "").trim());
  const correctRaw = cells[1 + LEGACY_ANSWER_COUNT] ?? "";
  const explanation = (cells[2 + LEGACY_ANSWER_COUNT] ?? "").trim();
  if (!question) { errors.push(`Ligne ${line} : question vide.`); return; }
  if (answers.filter(Boolean).length < 2) { errors.push(`Ligne ${line} : au moins 2 réponses sont nécessaires.`); return; }
  const correct = correctRaw.trim() ? resolveCorrect(correctRaw, answers) : -1;
  if (correct === null || correct >= LEGACY_ANSWER_COUNT || (correct >= 0 && !answers[correct])) {
    errors.push(`Ligne ${line} : bonne réponse « ${correctRaw.trim()} » invalide (attendu : numéro 1 à 5 d'une réponse renseignée).`);
    return;
  }
  questions.push({
    question, explanation, type: "single",
    options: answers.map((label, j) => ({ label, points: j === correct ? 1 : 0 })).filter((o) => o.label),
  });
}

function parseRow(cells: string[], line: number, questions: QuizQuestionDraft[], errors: string[]) {
  const cell = (i: number) => (cells[i] ?? "").trim();
  const question = cell(2);
  if (!question) { errors.push(`Ligne ${line} : question vide.`); return; }
  const type = parseType(cell(3));
  if (!type) { errors.push(`Ligne ${line} : type « ${cell(3)} » invalide (attendu : unique ou multiple).`); return; }
  const options: QuizQuestionDraft["options"] = [];
  for (let j = 0; j < ANSWER_COUNT; j++) {
    const label = cell(4 + j * 2);
    const rawPoints = cell(5 + j * 2).replace(",", ".");
    if (!label) continue;
    const points = rawPoints ? Number(rawPoints) : 0;
    if (!Number.isInteger(points) || Math.abs(points) > 1000) {
      errors.push(`Ligne ${line} : points « ${cell(5 + j * 2)} » de la réponse ${j + 1} invalides (attendu : nombre entier).`);
      return;
    }
    options.push({ label, points });
  }
  if (options.length < 2) { errors.push(`Ligne ${line} : au moins 2 réponses sont nécessaires.`); return; }
  questions.push({
    question, type, options, explanation: cell(4 + ANSWER_COUNT * 2),
    section: cell(0) ? { title: cell(0), description: cell(1) } : null,
  });
}

export async function parseQuizCsv(file: File): Promise<QuizCsvResult> {
  const text = await readText(file);
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  // Séparateur attendu : ";" — on tolère "," ou tabulation si aucun ";" n'apparaît.
  const delimiter = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : firstLine.includes(",") ? "," : ";";
  const rows = parseRows(text, delimiter);
  const head = (rows[0] ?? []).map(normalize);
  const legacy = head[0] === "question";
  const hasHeader = legacy || head[0] === "section" || head.includes("question");

  const questions: QuizQuestionDraft[] = [];
  const errors: string[] = [];
  rows.forEach((cells, i) => {
    if (hasHeader && i === 0) return;
    (legacy ? parseLegacyRow : parseRow)(cells, i + 1, questions, errors);
  });
  return { questions, errors };
}

export function downloadQuizCsvTemplate() {
  const answers = (...pairs: [string, number][]) => Array.from({ length: ANSWER_COUNT }, (_, i) => pairs[i] ? [pairs[i][0], String(pairs[i][1])] : ["", ""]).flat();
  const rows = [
    HEADER,
    ["Les bases", "Quelques questions pour situer tes connaissances.", "Que signifie IA ?", "unique",
      ...answers(["Intelligence artificielle", 2], ["Internet avancé", 0], ["Interface automatique", 0]), "IA est l'abréviation d'intelligence artificielle."],
    ["", "", "Lesquels de ces outils sont des IA génératives ?", "multiple",
      ...answers(["ChatGPT", 1], ["Claude", 1], ["Excel", -1], ["Mistral Le Chat", 1]), "Excel est un tableur, pas une IA générative."],
    ["Tes usages", "Pas de bonne ou de mauvaise réponse : réponds simplement.", "À quelle fréquence utilises-tu l'IA ?", "unique",
      ...answers(["Jamais", 0], ["De temps en temps", 0], ["Tous les jours", 0]), ""],
  ];
  const cellCsv = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = "\ufeff" + rows.map((r) => r.map(cellCsv).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "modele-quiz.csv";
  link.click();
  URL.revokeObjectURL(url);
}
