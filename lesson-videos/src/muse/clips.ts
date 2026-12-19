// Montage vertical « Muse Video 2 » (Meta, sorti le 16 décembre 2026).
// Chaque extrait vient d'une source officielle de Meta (voir `source`).
// Les fichiers sont déjà recadrés en 9:16 (1080×1920) : affichés plein écran.
// `dur` : durée gardée dans le montage, depuis le début du fichier.

export type Clip = {
  file: string; // dans public/
  dur: number;
  caption: string; // ce que montre l'extrait, en une ligne
  source: string;
};

export const HOOK_S = 3.2; // texte d'accroche posé sur le début du premier extrait
export const OUTRO_S = 3.4;
export const XF_S = 0.3; // fondu entre deux extraits

// Extraits choisis parmi les vidéos de démonstration du blog officiel de Meta
// (https://research.meta.ai/blog/muse-video2-and-image2), découpés, agrandis (lanczos) et normalisés à -16 LUFS.
const SRC = "https://research.meta.ai/blog/muse-video2-and-image2";
export const CLIPS: Clip[] = [
  { file: "muse/clip-1.mp4", dur: 8.2, caption: "Un dragon et un ogre en plein Manhattan", source: SRC },
  { file: "muse/clip-2.mp4", dur: 4.0, caption: "Paris, années 70, pellicule 16 mm", source: SRC },
  { file: "muse/clip-3.mp4", dur: 3.6, caption: "Pancakes soufflés, sirop d'érable", source: SRC },
  { file: "muse/clip-4.mp4", dur: 4.0, caption: "Une mauvaise nouvelle, caméra à l'épaule", source: SRC },
  { file: "muse/clip-5.mp4", dur: 4.2, caption: "Une raie manta frôle une apnéiste", source: SRC },
  { file: "muse/clip-6.mp4", dur: 4.0, caption: "Wingsuit au lever du soleil", source: SRC },
  { file: "muse/clip-7.mp4", dur: 4.6, caption: "Un chat, deux souris, de la pâte à modeler", source: SRC },
];

// Début (s) de chaque extrait visible dans la vidéo finale.
export const clipStarts = (clips: Clip[] = CLIPS) => {
  const out: number[] = [];
  let t = 0;
  for (const c of clips) {
    out.push(t);
    t += c.dur;
  }
  return out;
};

export const museDuration = (clips: Clip[] = CLIPS) =>
  clips.reduce((s, c) => s + c.dur, 0) + OUTRO_S;
