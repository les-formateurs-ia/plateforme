import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop } from "../components/Backdrop";
import { Eyebrow, GradText, Logo, Reveal, RiseLines, baseText } from "../components/ui";
import { C, EASE, EASE_IN, GRAD, clamp } from "../theme";
import { CLIPS, Clip, HOOK_S, OUTRO_S, XF_S, clipStarts, museDuration } from "./clips";

export const RW = 1080;
export const RH = 1920;
const SIDE = 48;
const CARD_W = RW - SIDE * 2;
const CARD_CY = 900; // centre vertical de la carte vidéo

// Taille de la carte selon le format de la source : un 9:16 occupe tout l'écran.
const cardBox = (aspect: number) => {
  if (aspect < 0.7) return { full: false, w: 640, h: 640 / aspect };
  const w = CARD_W;
  const h = Math.min(w / aspect, 1180);
  return { full: false, w, h };
};

// Un extrait : copie floue en fond (remplit le vertical) + carte nette au centre.
const ClipView: React.FC<{ clip: Clip; index: number; first: boolean; visibleFrom: number; len: number }> = ({
  clip,
  index,
  first,
  visibleFrom,
  len,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const xf = XF_S * fps;
  // entrée : le premier extrait sort du texte (plus lent), les autres en fondu court
  const enterDur = first ? 0.9 * fps : xf;
  const p = interpolate(frame, [visibleFrom, visibleFrom + enterDur], [0, 1], { ...clamp, easing: EASE });
  const q = interpolate(frame, [len - xf, len], [0, 1], { ...clamp, easing: EASE_IN });
  const o = p * (1 - q);
  const box = cardBox(clip.aspect);
  // très légère poussée continue (effet « caméra » qui garde l'œil en mouvement)
  const push = interpolate(frame, [visibleFrom, len], [1, 1.035], clamp);
  const vol = (f: number) =>
    interpolate(f, [0, 0.15 * fps, len - 0.25 * fps, len], [0, 1, 1, 0], clamp);
  const src = staticFile(clip.file);
  const trimBefore = Math.max(0, Math.round(clip.start * fps - visibleFrom));

  return (
    <AbsoluteFill style={{ opacity: o }}>
      {!box.full && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <OffthreadVideo
            src={src}
            trimBefore={trimBefore}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "blur(60px) saturate(1.3)",
              opacity: 0.42,
              scale: "1.25",
            }}
          />
          <AbsoluteFill
            style={{
              background: `linear-gradient(180deg, ${C.ink}f0 0%, ${C.ink}66 30%, ${C.ink}66 62%, ${C.ink}f5 100%)`,
            }}
          />
        </AbsoluteFill>
      )}
      <div
        style={{
          position: "absolute",
          left: (RW - box.w) / 2,
          top: box.full ? 0 : CARD_CY - box.h / 2,
          width: box.w,
          height: box.h,
          borderRadius: box.full ? 0 : 36,
          overflow: "hidden",
          border: box.full ? "none" : `1px solid ${C.hairline2}`,
          boxShadow: box.full ? "none" : `0 50px 140px -40px ${C.violet}66, 0 30px 80px -30px rgba(0,0,0,0.9)`,
          scale: String((0.94 + 0.06 * p) * 1),
          filter: `blur(${(1 - p) * 14}px)`,
        }}
      >
        <OffthreadVideo
          src={src}
          trimBefore={trimBefore}
          volume={vol}
          style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(push) }}
        />
      </div>
      {box.full && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(180deg, ${C.ink}cc 0%, transparent 22%, transparent 66%, ${C.ink}e6 100%)`,
          }}
        />
      )}
      {/* légende de l'extrait */}
      <div
        style={{
          position: "absolute",
          left: SIDE + 8,
          right: SIDE + 8,
          top: box.full ? 1500 : CARD_CY + box.h / 2 + 56,
          ...baseText,
          fontSize: 44,
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: "-0.01em",
          textAlign: "center",
          opacity: interpolate(frame, [visibleFrom + 0.15 * fps, visibleFrom + 0.6 * fps], [0, 1], clamp),
          translate: `0px ${interpolate(frame, [visibleFrom + 0.15 * fps, visibleFrom + 0.6 * fps], [16, 0], { ...clamp, easing: EASE })}px`,
          textShadow: "0 4px 30px rgba(0,0,0,0.7)",
        }}
      >
        {clip.caption}
      </div>
      <div
        style={{
          position: "absolute",
          right: SIDE,
          top: box.full ? 250 : CARD_CY - box.h / 2 - 64,
          ...baseText,
          fontSize: 26,
          fontWeight: 600,
          color: C.fg3,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {String(index + 1).padStart(2, "0")} / {String(CLIPS.length).padStart(2, "0")}
      </div>
    </AbsoluteFill>
  );
};

// Habillage commun aux extraits : logo, étiquette, rappel « généré par IA », progression.
const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const total = museDuration();
  const endClips = total - OUTRO_S;
  const o =
    interpolate(t, [HOOK_S + 0.2, HOOK_S + 1], [0, 1], { ...clamp, easing: EASE }) *
    (1 - interpolate(t, [endClips - 0.2, endClips + 0.3], [0, 1], clamp));
  const starts = clipStarts();
  return (
    <AbsoluteFill style={{ ...baseText, opacity: o, pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 120, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Logo h={40} style={{ opacity: 0.95 }} />
      </div>
      <div style={{ position: "absolute", top: 196, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Eyebrow color={C.beige}>
          Généré par IA · <span style={{ color: C.fg, fontWeight: 600 }}>Muse Video 2</span>
        </Eyebrow>
      </div>
      {/* progression par extrait */}
      <div style={{ position: "absolute", left: SIDE + 40, right: SIDE + 40, bottom: 150, display: "flex", gap: 10 }}>
        {CLIPS.map((c, i) => {
          const fill = interpolate(t, [starts[i], starts[i] + c.dur], [0, 1], clamp);
          return (
            <div key={i} style={{ flex: 1, height: 5, borderRadius: 5, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
              <div style={{ width: `${fill * 100}%`, height: "100%", backgroundImage: GRAD.iris, backgroundSize: `${RW}px 100%` }} />
            </div>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 196,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 28,
          fontWeight: 500,
          color: C.fg2,
        }}
      >
        Rien de tout ça n'a été filmé.
      </div>
    </AbsoluteFill>
  );
};

// Ouverture : uniquement du texte, le son du premier extrait démarre dessous.
const Hook: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const out = HOOK_S - 0.45;
  const pulse = interpolate(frame, [0, HOOK_S * fps], [1, 1.04], clamp);
  return (
    <AbsoluteFill style={{ ...baseText, justifyContent: "center", alignItems: "center", padding: "0 80px" }}>
      <div style={{ scale: String(pulse), textAlign: "center" }}>
        <RiseLines
          at={0.1}
          out={out}
          stagger={0.1}
          lines={[
            "Ces vidéos",
            <span key="f">
              sont <GradText>fausses.</GradText>
            </span>,
          ]}
          style={{ fontSize: 120, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.035em" }}
        />
        <Reveal at={0.85} out={out} style={{ marginTop: 48 }}>
          <div style={{ fontSize: 50, fontWeight: 500, lineHeight: 1.25, color: C.fg2, letterSpacing: "-0.01em" }}>
            Elles ont été générées par un
            <br />
            <span style={{ color: C.fg, fontWeight: 700 }}>tout nouveau modèle d'IA.</span>
          </div>
        </Reveal>
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => (
  <AbsoluteFill style={{ ...baseText, justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 80px" }}>
    <Reveal at={0.15}>
      <Eyebrow color={C.bleu}>Meta · 16 décembre 2026</Eyebrow>
    </Reveal>
    <RiseLines
      at={0.3}
      stagger={0.09}
      lines={["Muse Video 2", <GradText key="g">son compris.</GradText>]}
      style={{ marginTop: 40, fontSize: 112, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.035em" }}
    />
    <Reveal at={0.9} style={{ marginTop: 44 }}>
      <div style={{ fontSize: 46, fontWeight: 500, color: C.fg2, lineHeight: 1.3 }}>
        Vous auriez fait
        <br />
        la différence ?
      </div>
    </Reveal>
    <Reveal at={1.4} style={{ position: "absolute", bottom: 190 }}>
      <Logo h={46} />
    </Reveal>
  </AbsoluteFill>
);

export const MuseReel: React.FC = () => {
  const { fps } = useVideoConfig();
  const starts = clipStarts();
  const total = museDuration();
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Backdrop hue={0} />
      {CLIPS.map((c, i) => {
        // le premier extrait démarre à 0 (son sous le texte), visible à HOOK_S
        const from = i === 0 ? 0 : f(starts[i]);
        const to = f(starts[i] + c.dur) + (i === CLIPS.length - 1 ? 0 : f(XF_S));
        const visibleFrom = i === 0 ? f(HOOK_S) : 0;
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} premountFor={fps}>
            <ClipView clip={c} index={i} first={i === 0} visibleFrom={visibleFrom} len={to - from} />
          </Sequence>
        );
      })}
      <Sequence durationInFrames={f(HOOK_S)}>
        <Hook />
      </Sequence>
      <Overlay />
      <Sequence from={f(total - OUTRO_S)} durationInFrames={f(OUTRO_S)}>
        <Outro />
      </Sequence>
      <Sequence from={f(HOOK_S - 0.35)} durationInFrames={f(1.2)}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} />
      </Sequence>
      <Sequence from={f(total - OUTRO_S)} durationInFrames={f(1.2)}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.35} />
      </Sequence>
    </AbsoluteFill>
  );
};
