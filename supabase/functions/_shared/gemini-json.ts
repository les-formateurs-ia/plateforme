// Évaluations JSON par Gemini (exercices prompts, images & vidéos) : appel
// avec schéma de sortie imposé, lecture tolérante de la réponse et une
// seconde chance si la première est inexploitable.
//
// Pourquoi : sans `responseSchema`, `responseMimeType: "application/json"`
// laisse le modèle libre de la forme — tableau `[{...}]` au lieu d'un objet,
// score en chaîne ("8"), JSON entouré de ```json, réponse coupée… Chacun de
// ces cas finissait en « Réponse IA invalide, réessaie. » côté élève.

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

// Texte de la réponse, sans les éventuelles parties de « réflexion » du
// modèle (parts[0] n'est pas forcément la réponse sur un modèle qui pense).
function responseText(json: unknown): { text: string; finishReason: string } {
  const candidate = (json as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] })
    ?.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
  return { text, finishReason: candidate?.finishReason ?? "none" };
}

// JSON.parse tolérant : retire les clôtures ```json, isole l'objet si du
// texte l'entoure, et prend le premier élément si c'est un tableau.
export function parseModelJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  if (Array.isArray(parsed)) parsed = parsed.find((x) => x && typeof x === "object" && !Array.isArray(x)) ?? null;
  return parsed;
}

// Note renvoyée par le modèle : nombre, ou chaîne numérique ("8", "8/20").
export function toScore(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number.parseFloat(value.replace(",", "."));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export type GeminiJsonResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string };

// Appelle Gemini avec un schéma de sortie, valide avec `sanitize`, et
// réessaie une fois si la réponse est vide ou inexploitable. Les échecs
// sont journalisés (raison de fin + début du texte brut) pour qu'on puisse
// voir dans les logs Supabase ce que le modèle a vraiment renvoyé.
export async function generateGeminiJson<T>(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  schema: Record<string, unknown>;
  sanitize: (raw: unknown) => T | null;
  logTag: string;
  attempts?: number;
}): Promise<GeminiJsonResult<T>> {
  const attempts = opts.attempts ?? 2;
  let lastError = "Réponse IA invalide, réessaie.";
  for (let i = 1; i <= attempts; i++) {
    const resp = await fetch(`${GEMINI_API_BASE}/models/${opts.model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": opts.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: opts.prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: opts.schema },
      }),
    });
    if (!resp.ok) {
      const body = await resp.text();
      console.warn(`${opts.logTag}: Gemini HTTP ${resp.status} (essai ${i}/${attempts})`, body.slice(0, 500));
      // Erreur de requête (clé, modèle, schéma) : inutile de réessayer.
      if (resp.status < 500 && resp.status !== 429) return { ok: false, status: 502, error: `Gemini a échoué : ${body}` };
      lastError = `Gemini a échoué : ${body}`;
      continue;
    }
    const { text, finishReason } = responseText(await resp.json());
    if (!text.trim()) {
      console.warn(`${opts.logTag}: réponse vide (finishReason=${finishReason}, essai ${i}/${attempts})`);
      lastError = "Gemini n'a renvoyé aucune évaluation.";
      continue;
    }
    const value = opts.sanitize(parseModelJson(text));
    if (value) return { ok: true, value };
    console.warn(`${opts.logTag}: JSON inexploitable (finishReason=${finishReason}, essai ${i}/${attempts})`, text.slice(0, 1500));
    lastError = "Réponse IA invalide, réessaie.";
  }
  return { ok: false, status: 502, error: lastError };
}
