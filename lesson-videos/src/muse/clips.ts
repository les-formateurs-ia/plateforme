// Montage vertical « Muse Video 2 » (Meta, sorti le 16 décembre 2026).
// Chaque extrait vient d'une source officielle de Meta (voir `source`).
// `start` / `dur` : partie gardée, en secondes de la source.
// `aspect` : largeur / hauteur de la source (16/9, 9/16, 1…).

export type Clip = {
  file: string; // dans public/
  start: number;
  dur: number;
  aspect: number;
  caption: string; // ce que montre l'extrait, en une ligne
  source: string;
};

export const HOOK_S = 3.2; // texte seul avant que le premier extrait n'apparaisse
export const OUTRO_S = 3.4;
export const XF_S = 0.3; // fondu entre deux extraits

// Extraits choisis parmi les vidéos de démonstration du blog officiel de Meta
// (https://research.meta.ai/blog/muse-video2-and-image2), découpés, agrandis (lanczos) et normalisés à -16 LUFS.
// clip-1 commence 3,2 s avant la partie visible : son sous le texte d'ouverture.
const SRC = "https://research.meta.ai/blog/muse-video2-and-image2";
export const CLIPS: Clip[] = [
  { file: "muse/clip-1.mp4", start: HOOK_S, dur: 5.0, aspect: 9 / 16, caption: "Un dragon et un ogre en plein Manhattan", source: SRC },
  { file: "muse/clip-2.mp4", start: 0, dur: 4.0, aspect: 4 / 3, caption: "Paris, années 70, pellicule 16 mm", source: SRC },
  { file: "muse/clip-3.mp4", start: 0, dur: 3.6, aspect: 9 / 16, caption: "Pancakes soufflés, sirop d'érable", source: SRC },
  { file: "muse/clip-4.mp4", start: 0, dur: 4.0, aspect: 4 / 3, caption: "Une mauvaise nouvelle, caméra à l'épaule", source: SRC },
  { file: "muse/clip-5.mp4", start: 0, dur: 4.2, aspect: 9 / 16, caption: "Une raie manta frôle une apnéiste", source: SRC },
  { file: "muse/clip-6.mp4", start: 0, dur: 4.0, aspect: 16 / 9, caption: "Wingsuit au lever du soleil", source: SRC },
  { file: "muse/clip-7.mp4", start: 0, dur: 4.6, aspect: 16 / 9, caption: "Un chat, deux souris, de la pâte à modeler", source: SRC },
];

// Début (s) de chaque extrait visible dans la vidéo finale.
export const clipStarts = (clips: Clip[] = CLIPS) => {
  const out: number[] = [];
  let t = HOOK_S;
  for (const c of clips) {
    out.push(t);
    t += c.dur;
  }
  return out;
};

export const museDuration = (clips: Clip[] = CLIPS) =>
  HOOK_S + clips.reduce((s, c) => s + c.dur, 0) + OUTRO_S;
