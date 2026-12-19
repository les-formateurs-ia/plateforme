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
const SIDE = 64;
// Zone de texte du bas, au-dessus de l'interface Instagram / TikTok.
const CAPTION_TOP = 1330;

// Un extrait plein écran. Le premier démarre dès l'image 0, sous le texte d'accroche.
const ClipView: React.FC<{ clip: Clip; index: number; len: number; captionAt: number }> = ({
  clip,
  index,
  len,
  captionAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const xf = XF_S * fps;
  const first = index === 0;
  const p = first ? 1 : interpolate(frame, [0, xf], [0, 1], { ...clamp, easing: EASE });
  const q = interpolate(frame, [len - xf, len], [0, 1], { ...clamp, easing: EASE_IN });
  // légère poussée continue : garde l'image vivante
  const push = interpolate(frame, [0, len], [1, 1.06], clamp);
  const vol = (f: number) =>
    interpolate(f, [0, first ? 1 : 0.12 * fps, len - 0.25 * fps, len], [first ? 1 : 0, 1, 1, 0], clamp);
  const cap = interpolate(frame, [captionAt, captionAt + 0.5 * fps], [0, 1], { ...clamp, easing: EASE });

  return (
    <AbsoluteFill style={{ opacity: p * (1 - q), filter: `blur(${(1 - p) * 12}px)` }}>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <OffthreadVideo
          src={staticFile(clip.file)}
          volume={vol}
          style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(push * (1.04 - 0.04 * p)) }}
        />
      </AbsoluteFill>
      {/* voiles haut et bas pour la lisibilité du texte */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${C.ink}b3 0%, ${C.ink}00 18%, ${C.ink}00 58%, ${C.ink}d9 86%, ${C.ink}f2 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: SIDE,
          right: SIDE,
          top: CAPTION_TOP,
          ...baseText,
          opacity: cap,
          translate: `0px ${(1 - cap) * 18}px`,
          filter: `blur(${(1 - cap) * 6}px)`,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 600, color: C.fg3, fontVariantNumeric: "tabular-nums", marginBottom: 14 }}>
          {String(index + 1).padStart(2, "0")} / {String(CLIPS.length).padStart(2, "0")}
        </div>
        <div
          style={{
            fontSize: 58,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            textShadow: "0 4px 40px rgba(0,0,0,0.6)",
          }}
        >
          {clip.caption}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Habillage commun aux extraits : progression, logo, étiquette, rappel.
const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const total = museDuration();
  const endClips = total - OUTRO_S;
  const o =
    interpolate(t, [HOOK_S - 0.1, HOOK_S + 0.6], [0, 1], { ...clamp, easing: EASE }) *
    (1 - interpolate(t, [endClips - 0.3, endClips + 0.2], [0, 1], clamp));
  const starts = clipStarts();
  return (
    <AbsoluteFill style={{ ...baseText, opacity: o, pointerEvents: "none" }}>
      {/* progression façon story */}
      <div style={{ position: "absolute", left: 40, right: 40, top: 64, display: "flex", gap: 8 }}>
        {CLIPS.map((c, i) => {
          const fill = interpolate(t, [starts[i], starts[i] + c.dur], [0, 1], clamp);
          return (
            <div key={i} style={{ flex: 1, height: 5, borderRadius: 5, background: "rgba(255,255,255,0.22)", overflow: "hidden" }}>
              <div style={{ width: `${fill * 100}%`, height: "100%", backgroundImage: GRAD.iris, backgroundSize: `${RW}px 100%` }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 112, left: SIDE }}>
        <Logo h={40} />
      </div>
      <div style={{ position: "absolute", top: 104, right: SIDE }}>
        <Eyebrow color={C.beige}>
          Généré par IA · <span style={{ color: C.fg, fontWeight: 600 }}>Muse Video 2</span>
        </Eyebrow>
      </div>
      <div
        style={{
          position: "absolute",
          top: CAPTION_TOP + 220,
          left: SIDE,
          fontSize: 30,
          fontWeight: 500,
          color: C.fg2,
        }}
      >
        Rien de tout ça n'a été filmé.
      </div>
    </AbsoluteFill>
  );
};

// Accroche : le texte se pose sur le premier extrait, déjà en lecture.
const Hook: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const out = HOOK_S - 0.45;
  const scrim =
    interpolate(frame, [0, 0.3 * fps], [0, 1], clamp) *
    (1 - interpolate(frame, [out * fps, HOOK_S * fps], [0, 1], { ...clamp, easing: EASE_IN }));
  return (
    <AbsoluteFill style={{ ...baseText }}>
      <AbsoluteFill
        style={{
          opacity: scrim,
          background: `radial-gradient(90% 55% at 50% 50%, ${C.ink}b8 0%, ${C.ink}73 60%, ${C.ink}40 100%)`,
        }}
      />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 70px", textAlign: "center" }}>
        <RiseLines
          at={0.05}
          out={out}
          stagger={0.1}
          lines={[
            "Ces vidéos",
            <span key="f">
              sont <GradText>fausses.</GradText>
            </span>,
          ]}
          style={{
            fontSize: 124,
            fontWeight: 800,
            lineHeight: 1.02,
            letterSpacing: "-0.035em",
            textShadow: "0 6px 50px rgba(0,0,0,0.55)",
          }}
        />
        <Reveal at={0.7} out={out} style={{ marginTop: 44 }}>
          <div
            style={{
              fontSize: 52,
              fontWeight: 500,
              lineHeight: 1.25,
              color: "rgba(255,255,255,0.86)",
              letterSpacing: "-0.01em",
              textShadow: "0 4px 40px rgba(0,0,0,0.7)",
            }}
          >
            Elles ont été générées par un
            <br />
            <span style={{ color: C.fg, fontWeight: 700 }}>tout nouveau modèle d'IA.</span>
          </div>
        </Reveal>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bg = interpolate(frame, [0, 0.35 * fps], [0, 1], { ...clamp, easing: EASE });
  return (
    <AbsoluteFill style={{ opacity: bg }}>
      <Backdrop hue={0} />
      <AbsoluteFill
        style={{ ...baseText, justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 80px" }}
      >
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
        <Reveal at={1.4} style={{ position: "absolute", bottom: 380 }}>
          <Logo h={46} />
        </Reveal>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const MuseReel: React.FC = () => {
  const { fps } = useVideoConfig();
  const starts = clipStarts();
  const total = museDuration();
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {CLIPS.map((c, i) => {
        const from = f(starts[i]);
        // chaque extrait déborde de XF_S sur le suivant (fondu croisé), le dernier sur la fin
        const to = f(starts[i] + c.dur + XF_S);
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} premountFor={fps}>
            <ClipView clip={c} index={i} len={to - from} captionAt={i === 0 ? f(HOOK_S + 0.2) : f(0.15)} />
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
      <Sequence from={f(total - OUTRO_S)} durationInFrames={f(1.2)}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.35} />
      </Sequence>
    </AbsoluteFill>
  );
};
