import "@fontsource/fraunces/800.css";
import "@fontsource/fraunces/500-italic.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/great-vibes/400.css";
import "@fontsource/anton/400.css";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  interpolateColors,
  random,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { CX } from "./cxData";
import { Eyes, Student } from "./RedesJaula";

// Problem (social media addiction) -> solution (Contexto, a phone-free cafe).
const FPS = 30;
const W = 1080;
const sec = (s: number) => s * FPS;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Brand palette (sampled from the Contexto logo).
const CAFE = "#4A2403";
const CANELA = "#D97A1E";
const MIEL = "#FAAF2F";
const CREMA = "#F2DBB4";
const PAPER = "#F0DBB6"; // logo background, so the full lockup blends in
// Vivid accents that liven up the brand part.
const POP = ["#FF4F9A", "#18C6B3", "#7B5CFF", "#B6E23A", "#3AB8FF", "#FF7A1A"];
const SERIF = "Fraunces, serif";
const BODY = "'DM Sans', sans-serif";

const pop = (f: number, delay = 0, damping = 12) =>
  spring({ frame: f - delay, fps: FPS, config: { damping } });

// Beat of the hopeful music (108 bpm from 13.5 s): 1 on the beat, decays fast.
const BEAT0 = 13.5;
const beat = (f: number) => {
  const t = f / FPS - BEAT0;
  if (t < 0) return 0;
  const ph = (t / (60 / 108)) % 1;
  return Math.exp(-ph * 7);
};

// Sticker labels that pop in, wobble and pop out (TikTok style).
const STICKERS: {
  from: number;
  to: number;
  text: string;
  x: number;
  y: number;
  rot: number;
  bg: string;
  fg: string;
}[] = [
  { from: sec(8.6), to: sec(13.3), text: "3 amigos, 0 conversación", x: 120, y: 300, rot: -5, bg: "#ff2d3d", fg: "white" },
  { from: sec(41.5), to: sec(46.7), text: "modo pausa: ON", x: 300, y: 180, rot: 4, bg: "#18C6B3", fg: "white" },
  { from: sec(50.5), to: sec(55.2), text: "rompe el hielo", x: 560, y: 1080, rot: -6, bg: "#7B5CFF", fg: "white" },
  { from: sec(56.3), to: sec(64.7), text: "entre clases", x: 70, y: 330, rot: -6, bg: "#FF4F9A", fg: "white" },
  { from: sec(57.3), to: sec(64.7), text: "después del parcial", x: 480, y: 250, rot: 5, bg: "#B6E23A", fg: CAFE },
  { from: sec(58.3), to: sec(64.7), text: "con tu grupo de estudio", x: 210, y: 700, rot: -2, bg: "#3AB8FF", fg: "white" },
  { from: sec(79.5), to: sec(90), text: "pensado para universitarios", x: 140, y: 140, rot: -3, bg: "#FF4F9A", fg: "white" },
];
const Stickers: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      {STICKERS.map((st, i) => {
        if (frame < st.from || frame >= st.to) return null;
        const inn = pop(frame, st.from, 9);
        const out = interpolate(frame, [st.to - 8, st.to], [1, 0], clamp);
        const wob = Math.sin((frame - st.from) / 6 + i) * 3;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: st.x,
              top: st.y,
              padding: "18px 34px",
              borderRadius: 22,
              background: st.bg,
              color: st.fg,
              fontFamily: BODY,
              fontWeight: 700,
              fontSize: 46,
              border: `6px solid ${st.fg}`,
              boxShadow: "8px 10px 0 #00000055",
              transform: `scale(${inn * out * (1 + 0.05 * beat(frame))}) rotate(${st.rot + wob}deg)`,
              whiteSpace: "nowrap",
            }}
          >
            {st.text}
          </div>
        );
      })}
    </>
  );
};

// Coffee beans and sparks drifting over the brand scenes.
const Particles: React.FC = () => {
  const frame = useCurrentFrame();
  const vis = interpolate(frame, [sec(18), sec(19.5)], [0, 1], clamp);
  if (vis <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: vis, pointerEvents: "none" }}>
      {Array.from({ length: 28 }).map((_, i) => {
        const speed = 1.2 + random(`ps${i}`) * 2.2;
        const y = 1980 - ((frame * speed + random(`py${i}`) * 2000) % 2100);
        const x = random(`px${i}`) * 1000 + Math.sin(frame / 25 + i) * 40;
        const rot = frame * (random(`pr${i}`) - 0.5) * 6;
        const size = 26 + random(`pz${i}`) * 30;
        const bean = i % 3 === 1;
        return (
          <svg
            key={i}
            width={size}
            height={size}
            viewBox="0 0 40 40"
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: `rotate(${rot}deg)`,
              opacity: 0.55,
            }}
          >
            {bean ? (
              <>
                <ellipse cx={20} cy={20} rx={12} ry={17} fill={CAFE} />
                <path d="M20 4 q-6 16 0 32" stroke={CANELA} strokeWidth={3} fill="none" />
              </>
            ) : (
              <path d="M20 2 L24 16 L38 20 L24 24 L20 38 L16 24 L2 20 L16 16 Z" fill={POP[i % POP.length]} />
            )}
          </svg>
        );
      })}
    </AbsoluteFill>
  );
};

// Full-screen punch words that slam in on key moments.
const PUNCH: { at: number; dur: number; text: string; color: string }[] = [
  { at: sec(16.2), dur: 40, text: "DIFERENTE", color: MIEL },
];
const Punch: React.FC = () => {
  const frame = useCurrentFrame();
  const pw = PUNCH.find((x) => frame >= x.at && frame < x.at + x.dur);
  if (!pw) return null;
  const l = frame - pw.at;
  const sIn = interpolate(l, [0, 6], [2.4, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const o = interpolate(l, [0, 3, pw.dur - 6, pw.dur], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", top: -250 }}>
      <div
        style={{
          fontFamily: "Anton, sans-serif",
          fontSize: 210,
          color: pw.color,
          opacity: o,
          transform: `scale(${sIn}) rotate(-4deg)`,
          textShadow: `0 0 30px ${CANELA}, 10px 12px 0 ${CAFE}`,
          letterSpacing: 4,
        }}
      >
        {pw.text}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ helpers
const Bubble: React.FC<{ x: number; y: number; s: number; flip?: boolean }> = ({
  x,
  y,
  s,
  flip,
}) => {
  const frame = useCurrentFrame();
  return (
    <svg
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `scale(${s}) scaleX(${flip ? -1 : 1})`,
        transformOrigin: "50% 100%",
        overflow: "visible",
      }}
      width={220}
      height={150}
      viewBox="0 0 220 150"
    >
      <path
        d="M30 10 h160 a24 24 0 0 1 24 24 v56 a24 24 0 0 1 -24 24 h-110 l-34 28 v-28 h-16 a24 24 0 0 1 -24 -24 v-56 a24 24 0 0 1 24 -24 z"
        fill={CREMA}
        stroke={CAFE}
        strokeWidth={7}
      />
      {[0, 1, 2].map((k) => (
        <circle
          key={k}
          cx={70 + k * 40}
          cy={62 - Math.max(0, Math.sin(frame / 5 - k)) * 8}
          r={11}
          fill={k === 1 ? CANELA : CAFE}
        />
      ))}
    </svg>
  );
};

const Steam: React.FC<{ x: number; y: number; scale?: number }> = ({
  x,
  y,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  return (
    <svg
      style={{ position: "absolute", left: x, top: y, overflow: "visible" }}
      width={200 * scale}
      height={220 * scale}
      viewBox="0 0 200 220"
    >
      {[0, 1, 2].map((k) => {
        const o = (frame * 1.5 + k * 40) % 120;
        return (
          <path
            key={k}
            d={`M${50 + k * 50} ${200 - o} q-22 -30 0 -60 q22 -30 0 -60`}
            stroke="white"
            strokeWidth={12}
            strokeLinecap="round"
            fill="none"
            opacity={0.55 * (1 - o / 120)}
          />
        );
      })}
    </svg>
  );
};

const Cup: React.FC<{ x: number; y: number; w: number; logo?: boolean }> = ({
  x,
  y,
  w,
  logo,
}) => (
  <div style={{ position: "absolute", left: x, top: y, width: w }}>
    <svg viewBox="0 0 300 260" width={w} height={(w * 260) / 300}>
      <ellipse cx={140} cy={242} rx={140} ry={16} fill="#00000033" />
      <path
        d="M250 90 a46 46 0 0 1 0 92 h-14"
        stroke={CREMA}
        strokeWidth={22}
        fill="none"
      />
      <path d="M20 40 h240 l-24 180 a20 20 0 0 1 -20 18 h-152 a20 20 0 0 1 -20 -18 z" fill={CREMA} />
      <ellipse cx={140} cy={42} rx={120} ry={18} fill={CAFE} />
    </svg>
    {logo && (
      <div
        style={{
          position: "absolute",
          left: w * 0.2,
          top: w * 0.27,
          width: w * 0.5,
        }}
      >
        <Img src={staticFile("cx/simbolo.png")} style={{ width: "100%" }} />
      </div>
    )}
  </div>
);

const People: React.FC<{
  phones: boolean;
  happy: number;
  glow: number;
}> = ({ phones, happy, glow }) => {
  const seats = [
    { x: -60, y: 760, w: 520, hoodie: "#3b5b6e", skin: "#d9a07a" },
    { x: 280, y: 700, w: 520, hoodie: "#9c4a2f", skin: "#c68863", hair: "#3a2416" },
    { x: 620, y: 760, w: 520, hoodie: "#4d6b3c", skin: "#e2b08c" },
  ];
  const frame = useCurrentFrame();
  return (
    <>
      {seats.map((s, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: s.x,
            top: s.y,
            width: s.w,
            height: (s.w * 800) / 600,
            transformOrigin: "50% 100%",
            transform: phones
              ? `rotate(${(i - 1) * 2 + Math.sin(frame / 20 + i) * 1}deg) translateY(${Math.sin(frame / 14 + i) * 4}px)`
              : `rotate(${(i - 1) * -3 + Math.sin(frame / 9 + i * 2) * 4}deg) translateY(${-beat(frame + i * 6) * 28}px)`,
          }}
        >
          <Student
            phone={phones}
            glow={glow}
            lids={phones ? 0.55 : 0.1}
            smile={happy}
            hoodie={s.hoodie}
            skin={s.skin}
            hair={s.hair}
          />
        </div>
      ))}
    </>
  );
};

const Table: React.FC<{ color: string }> = ({ color }) => (
  <div
    style={{
      position: "absolute",
      left: -40,
      right: -40,
      top: 1330,
      height: 700,
      background: color,
      borderTop: "18px solid #00000040",
      borderRadius: "60px 60px 0 0",
    }}
  />
);

// ------------------------------------------------------------------- scenes
// Friends at the same table, each one lost in the phone.
const PhoneTable: React.FC<{ local: number; dur: number }> = ({ local, dur }) => {
  const z = interpolate(local, [0, dur], [1.12, 1.0]);
  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse at 50% 45%, #1b2a40 0%, #06080e 75%)",
        transform: `scale(${z})`,
      }}
    >
      <People phones happy={0} glow={1} />
      <Table color="#2a2321" />
      <Cup x={170} y={1250} w={170} />
      <Cup x={720} y={1260} w={170} />
    </AbsoluteFill>
  );
};

// "What if there was a place to disconnect?" A warm door opens in the dark.
const Question: React.FC<{ local: number; dur: number }> = ({ local, dur }) => {
  const open = interpolate(local, [8, dur * 0.65], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const flood = interpolate(local, [dur * 0.75, dur], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#07090f" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 42%, rgba(250,175,47,${0.55 * open}) 0%, rgba(0,0,0,0) 60%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 340,
          top: 260,
          width: 400,
          height: 760,
          background: "#1a120c",
          border: `14px solid ${CAFE}`,
          borderRadius: "200px 200px 0 0",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(180deg, ${MIEL}, ${CANELA})`,
            clipPath: `inset(0 ${50 - 50 * open}% 0 ${50 - 50 * open}%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 90,
            top: 230,
            width: 200,
            opacity: open,
            transform: `scale(${0.6 + 0.4 * open})`,
          }}
        >
          <Img src={staticFile("cx/simbolo.png")} style={{ width: "100%" }} />
        </div>
      </div>
      <AbsoluteFill style={{ background: CREMA, opacity: flood }} />
    </AbsoluteFill>
  );
};

// Brand reveal: the symbol pops in, then the name and slogan.
const Reveal: React.FC<{ local: number }> = ({ local }) => {
  const a = pop(local, 4, 11);
  const b = pop(local, 40, 14);
  const sparks = pop(local, 20, 9);
  return (
    <AbsoluteFill style={{ background: CREMA }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 30%, ${MIEL}55 0%, rgba(0,0,0,0) 55%)`,
        }}
      />
      {Array.from({ length: 12 }).map((_, i) => {
        const ang = (i / 12) * Math.PI * 2 + local / 90;
        const r = 330 + 60 * sparks;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 540 + Math.cos(ang) * r - 8,
              top: 560 + Math.sin(ang) * r - 30,
              width: 16,
              height: 60,
              borderRadius: 8,
              background: i % 2 ? MIEL : CANELA,
              transform: `rotate(${(ang * 180) / Math.PI + 90}deg) scale(${sparks})`,
              opacity: sparks * interpolate(local, [60, 120], [1, 0.35], clamp),
            }}
          />
        );
      })}
      <div
        style={{
          position: "absolute",
          left: 230,
          top: 290,
          width: 620,
          transform: `scale(${a * (1 + 0.03 * beat(local + sec(18)))}) rotate(${(1 - a) * -12 + Math.sin(local / 14) * 2}deg)`,
        }}
      >
        <Img src={staticFile("cx/simbolo.png")} style={{ width: "100%" }} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 870,
          width: 900,
          opacity: b,
          transform: `translateY(${(1 - b) * 80}px)`,
          clipPath: `inset(0 ${100 - interpolate(local, [40, 70], [0, 100], clamp)}% 0 0)`,
        }}
      >
        <Img src={staticFile("cx/logotipo.png")} style={{ width: "100%" }} />
      </div>
    </AbsoluteFill>
  );
};

// The phone drops into the "caja de pausa" and the conversation starts.
const PauseBox: React.FC<{ local: number }> = ({ local }) => {
  const lid = interpolate(local, [82, 98], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.back(1.5)),
  });
  const talk = pop(local, 110, 12);
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(170deg, #7B5CFF 0%, #FF4F9A 100%)",
      }}
    >
      {/* three phones with notifications drop into the box */}
      {[0, 1, 2].map((k) => {
        const d = k * 14;
        const dp = interpolate(local, [10 + d, 48 + d], [0, 1], {
          ...clamp,
          easing: Easing.in(Easing.quad),
        });
        const sx = [120, 420, 720][k];
        const shake = local < 48 + d ? Math.sin(local * 1.6 + k) * 6 : 0;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: sx + (420 - sx) * dp,
              top: 140 + k * 40 + dp * (700 - k * 40),
              width: 220,
              height: 400,
              borderRadius: 36,
              background: "#0d0f14",
              border: "10px solid #2a2f3a",
              transform: `rotate(${shake + dp * (k - 1) * 25}deg) scale(${1 - 0.3 * dp})`,
              opacity: interpolate(local, [44 + d, 52 + d], [1, 0], clamp),
              boxShadow: "0 0 60px #3a86ff88",
            }}
          >
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                style={{
                  margin: "20px 16px 0",
                  height: 56,
                  borderRadius: 14,
                  background: ["#ff4d6d", "#3a86ff", "#ffbe0b", "#8338ec"][(n + k) % 4],
                  opacity: 0.85,
                }}
              />
            ))}
          </div>
        );
      })}
      {/* box */}
      <div
        style={{
          position: "absolute",
          left: 200,
          top: 820,
          width: 680,
          height: 400,
          background: CANELA,
          borderRadius: "0 0 30px 30px",
          border: `12px solid ${CAFE}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 26,
        }}
      >
        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: 85,
            background: CREMA,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img src={staticFile("cx/simbolo.png")} style={{ width: 130 }} />
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 800,
            fontSize: 64,
            lineHeight: 0.95,
            color: CREMA,
          }}
        >
          caja de
          <br />
          pausa
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 180,
          top: 790,
          width: 720,
          height: 50,
          background: "#8a4a17",
          border: `12px solid ${CAFE}`,
          borderRadius: 18,
          transformOrigin: "0% 100%",
          transform: `rotate(${(1 - lid) * -70}deg)`,
        }}
      />
      {/* box jumps when the lid closes, then zzz */}
      {local > 98 &&
        [0, 1, 2].map((k) => {
          const t = (local - 98 - k * 10) / 60;
          if (t < 0) return null;
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: 820 + k * 40 + Math.sin(t * 6) * 20,
                top: 760 - t * 260,
                fontFamily: SERIF,
                fontWeight: 800,
                fontSize: 60 + k * 14,
                color: CREMA,
                opacity: Math.max(0, 1 - t),
              }}
            >
              z
            </div>
          );
        })}
      {/* conversation starts */}
      <Bubble x={90} y={420} s={talk * 1.5} />
      <Bubble x={700} y={520} s={pop(local, 125, 12) * 1.3} flip />
    </AbsoluteFill>
  );
};

// Each cup comes with a curious fact to break the ice.
const CupFact: React.FC<{ local: number }> = ({ local }) => {
  const card = pop(local, 35, 14);
  const z = interpolate(local, [0, 210], [1.0, 1.08]);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 60%, ${MIEL} 0%, ${CANELA} 70%)`,
        transform: `scale(${z})`,
      }}
    >
      {Array.from({ length: 10 }).map((_, i) => {
        const t = local - i * 6;
        const y = -100 + t * 14;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 60 + ((i * 97) % 940),
              top: y,
              width: 36,
              height: 50,
              borderRadius: "50%",
              background: CAFE,
              transform: `rotate(${t * 9}deg)`,
              opacity: y > 1900 ? 0 : 0.7,
            }}
          />
        );
      })}
      <Steam x={330} y={360} scale={1.6} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateY(${(1 - pop(local, 0, 9)) * 900}px) rotate(${Math.sin(local / 12) * 1.5}deg)`,
          transformOrigin: "50% 80%",
        }}
      >
        <Cup x={170} y={640} w={700} logo />
      </div>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 130,
          width: 840,
          padding: "34px 40px",
          boxSizing: "border-box",
          background: CREMA,
          border: `8px solid ${CAFE}`,
          borderRadius: 26,
          transform: `perspective(1200px) rotateX(${(1 - card) * 90}deg) translateY(${(1 - card) * -120}px) rotate(${-2 + Math.sin(local / 15) * 1.5}deg)`,
          opacity: card,
          boxShadow: "0 18px 40px #0005",
        }}
      >
        <div
          style={{
            fontFamily: BODY,
            fontWeight: 700,
            fontSize: 30,
            letterSpacing: 6,
            color: CANELA,
          }}
        >
          DATO DEL DÍA
        </div>
        <div
          style={{
            fontFamily: SERIF,
            fontStyle: "italic",
            fontWeight: 500,
            fontSize: 50,
            lineHeight: 1.15,
            color: CAFE,
            marginTop: 10,
          }}
        >
          Las nutrias se toman de la mano al dormir para no separarse.
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Phone-free cafe: friends talking, board games, music, coffee.
const Cafe: React.FC<{ local: number; dur: number }> = ({ local, dur }) => {
  const frame = useCurrentFrame();
  const z = interpolate(local, [0, dur], [1.0, 1.1]);
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, #f7c77e 0%, ${CANELA} 70%)`,
        transform: `scale(${z})`,
      }}
    >
      {/* hanging lamps */}
      {[200, 540, 880].map((x, i) => (
        <div key={x}>
          <div
            style={{
              position: "absolute",
              left: x - 3,
              top: 0,
              width: 6,
              height: 150 + i * 30,
              background: CAFE,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: x - 70,
              top: 150 + i * 30,
              width: 140,
              height: 70,
              borderRadius: "70px 70px 0 0",
              background: CAFE,
              boxShadow: `0 60px 120px 30px ${MIEL}aa`,
            }}
          />
        </div>
      ))}
      {/* music notes */}
      {[0, 1, 2, 3].map((k) => {
        const t = (frame * 2 + k * 90) % 360;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: 120 + k * 250 + Math.sin(t / 30) * 30,
              top: 700 - t,
              fontSize: 80,
              color: CAFE,
              opacity: 0.6 * Math.sin((t / 360) * Math.PI),
            }}
          >
            ♪
          </div>
        );
      })}
      <People phones={false} happy={1} glow={0} />
      <Bubble x={60} y={520} s={pop(local, 10) * 1.1} />
      <Bubble x={760} y={480} s={pop(local, 40) * 1.1} flip />
      <Table color="#6b3a14" />
      {/* board game: board + dice */}
      <div
        style={{
          position: "absolute",
          left: 380,
          top: 1380,
          width: 320,
          height: 200,
          borderRadius: 12,
          background:
            `repeating-conic-gradient(${CREMA} 0 25%, ${CANELA} 0 50%) 0 0 / 80px 80px`,
          border: `8px solid ${CAFE}`,
          transform: "perspective(600px) rotateX(35deg)",
        }}
      />
      {[0, 1].map((k) => {
        const roll = pop(local, 160 + k * 6, 10);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: 470 + k * 100,
              top: 1300 + (1 - roll) * -200,
              width: 70,
              height: 70,
              borderRadius: 14,
              background: "white",
              border: `5px solid ${CAFE}`,
              transform: `rotate(${(1 - roll) * 360 + k * 15}deg)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: BODY,
              fontWeight: 700,
              fontSize: 40,
              color: CAFE,
            }}
          >
            {k ? "⚃" : "⚄"}
          </div>
        );
      })}
      <Cup x={110} y={1290} w={180} logo />
      <Cup x={800} y={1300} w={180} logo />
    </AbsoluteFill>
  );
};

// Closing card: full lockup and the call to action.
const End: React.FC<{ local: number }> = ({ local }) => {
  const a = pop(local, 0, 14);
  const b = pop(local, 60, 14);
  return (
    <AbsoluteFill style={{ background: PAPER, alignItems: "center" }}>
      <AbsoluteFill
        style={{
          background: `repeating-conic-gradient(from ${local / 2}deg at 50% 32%, ${MIEL}33 0deg 10deg, transparent 10deg 20deg)`,
          opacity: a,
        }}
      />
      <div
        style={{
          marginTop: 300,
          width: 1000,
          transform: `scale(${(0.85 + 0.15 * a) * (1 + 0.02 * beat(local + sec(75)))}) rotate(${Math.sin(local / 20) * 1.2}deg)`,
          opacity: a,
        }}
      >
        <Img src={staticFile("cx/logo_contexto.png")} style={{ width: "100%" }} />
      </div>
      <div
        style={{
          marginTop: 40,
          fontFamily: SERIF,
          fontWeight: 800,
          fontSize: 64,
          lineHeight: 1.1,
          color: CAFE,
          textAlign: "center",
          opacity: b,
          transform: `translateY(${(1 - b) * 40}px)`,
        }}
      >
        Desconéctate de la pantalla.
        <br />
        <span style={{ color: CANELA }}>Conéctate con las personas.</span>
      </div>
      <div
        style={{
          marginTop: 50,
          padding: "22px 60px",
          borderRadius: 60,
          background: CAFE,
          color: CREMA,
          fontFamily: BODY,
          fontWeight: 700,
          fontSize: 54,
          opacity: pop(local, 150, 12),
          transform: `scale(${pop(local, 150, 9) * (1 + 0.06 * beat(local + sec(75)))})`,
        }}
      >
        ¡Te esperamos!
      </div>
    </AbsoluteFill>
  );
};

// What the symbol means: callouts on the person, the cup and the bubble.
const Meaning: React.FC<{ local: number; start: number }> = ({ local, start }) => {
  const a = pop(local, 0, 14);
  const z = interpolate(local, [0, 330], [1.0, 1.06]);
  const calls = [
    { at: CX.marks["piensa"], label: "alguien que piensa", lx: 60, ly: 300, px: 474, py: 594 },
    { at: CX.marks["café"], label: "su café en la mano", lx: 60, ly: 1150, px: 493, py: 845 },
    { at: CX.marks["conversación"], label: "una conversación", lx: 560, ly: 260, px: 738, py: 518 },
  ];
  return (
    <AbsoluteFill style={{ background: CREMA, transform: `scale(${z})` }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 40%, ${MIEL}44 0%, rgba(0,0,0,0) 60%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 160,
          top: 380,
          width: 760,
          opacity: a,
          transform: `scale(${(0.9 + 0.1 * a) * (1 + 0.025 * beat(local + start))}) rotate(${Math.sin(local / 18) * 1.5}deg)`,
        }}
      >
        <Img src={staticFile("cx/simbolo.png")} style={{ width: "100%" }} />
      </div>
      <svg style={{ position: "absolute", inset: 0 }} width={1080} height={1920}>
        {calls.map((c, i) => {
          const p = pop(local, c.at - start, 15);
          const ex = c.lx + 220;
          const ey = c.ly + (c.ly < c.py ? 90 : 0);
          return (
            <g key={i} opacity={p}>
              <line
                x1={ex}
                y1={ey}
                x2={ex + (c.px - ex) * p}
                y2={ey + (c.py - ey) * p}
                stroke={CAFE}
                strokeWidth={5}
                strokeDasharray="14 10"
              />
              <circle cx={c.px} cy={c.py} r={16 * p} fill={CANELA} stroke={CREMA} strokeWidth={5} />
            </g>
          );
        })}
      </svg>
      {calls.map((c, i) => {
        const p = pop(local, c.at - start, 13);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: c.lx,
              top: c.ly,
              width: 440,
              height: 90,
              borderRadius: 45,
              background: i === 2 ? MIEL : CAFE,
              color: i === 2 ? CAFE : CREMA,
              fontFamily: SERIF,
              fontWeight: 800,
              fontSize: 42,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${p}) translateY(${Math.sin(local / 12 + i * 2) * 8}px) rotate(${Math.sin(local / 16 + i) * 2}deg)`,
              opacity: p,
              boxShadow: "0 10px 26px #0003",
            }}
          >
            {c.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// The slogan, word by word: un dato, un sorbo, un buen rato.
const Slogan: React.FC<{ local: number; start: number }> = ({ local, start }) => {
  const rows = [
    { at: CX.marks["dato"], text: "Un dato,", bg: "#FF4F9A", fg: "white", icon: "?" },
    { at: CX.marks["sorbo"], text: "un sorbo", bg: "#18C6B3", fg: "white", icon: "☕" },
    { at: CX.marks["rato"], text: "y un buen rato", bg: "#7B5CFF", fg: "white", icon: "☺" },
  ];
  return (
    <AbsoluteFill style={{ background: "linear-gradient(160deg, #2E1A6B 0%, #4A2403 100%)" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 35%, ${CANELA}66 0%, rgba(0,0,0,0) 60%)`,
        }}
      />
      {rows.map((r, i) => {
        const p = pop(local, r.at - start - 4, 12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 90,
              top: 230 + i * 320,
              width: 900,
              height: 250,
              borderRadius: 40,
              background: r.bg,
              display: "flex",
              alignItems: "center",
              gap: 36,
              padding: "0 50px",
              boxSizing: "border-box",
              transform: `translateX(${(1 - p) * (i % 2 ? 1 : -1) * 1100}px) rotate(${(i - 1) * 2 + Math.sin(local / 10 + i) * 1.5}deg) scale(${1 + 0.04 * beat(local + start + i * 4)})`,
              boxShadow: "0 16px 40px #0006",
            }}
          >
            <div
              style={{
                width: 150,
                height: 150,
                borderRadius: 75,
                background: r.fg,
                color: r.bg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: SERIF,
                fontWeight: 800,
                fontSize: 90,
                flexShrink: 0,
                transform: `rotate(${(1 - pop(local, r.at - start, 8)) * 360}deg)`,
              }}
            >
              {r.icon}
            </div>
            <div
              style={{
                fontFamily: SERIF,
                fontStyle: "italic",
                fontWeight: 500,
                fontSize: 92,
                color: r.fg,
                lineHeight: 1,
              }}
            >
              {r.text}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ----------------------------------------------------------- scene switcher
const renderScene = (id: string, local: number, dur: number, start: number) => {
  switch (id) {
    case "eyes":
      return <Eyes />;
    case "table":
      return <PhoneTable local={local} dur={dur} />;
    case "question":
      return <Question local={local} dur={dur} />;
    case "reveal":
      return <Reveal local={local} />;
    case "meaning":
      return <Meaning local={local} start={start} />;
    case "box":
      return <PauseBox local={local} />;
    case "cup":
      return <CupFact local={local} />;
    case "cafe":
      return <Cafe local={local} dur={dur} />;
    case "slogan":
      return <Slogan local={local} start={start} />;
    default:
      return <End local={local} />;
  }
};

type Scene = (typeof CX.scenes)[number];
const sceneAt = (f: number): Scene =>
  CX.scenes.find((s) => f >= s.from && f < s.to) ??
  CX.scenes[CX.scenes.length - 1];
const draw = (s: Scene, f: number) => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    {renderScene(s.id, f - s.from, s.to - s.from, s.from)}
  </AbsoluteFill>
);

// Whip pans between the solution scenes; glitch cuts in the problem part.
const WHIPS = [sec(28), sec(39), sec(47), sec(55.5), sec(65), sec(75)];
const Scenes: React.FC = () => {
  const frame = useCurrentFrame();
  const at = WHIPS.find((w) => Math.abs(frame - w) < 8);
  if (at !== undefined) {
    const wp = interpolate(frame, [at - 8, at + 8], [0, 1], clamp);
    const e = Easing.inOut(Easing.cubic)(wp);
    return (
      <AbsoluteFill style={{ filter: `blur(${Math.sin(wp * Math.PI) * 28}px)` }}>
        <AbsoluteFill style={{ transform: `translateX(${-e * W}px)` }}>
          {draw(sceneAt(at - 1), frame)}
        </AbsoluteFill>
        <AbsoluteFill style={{ transform: `translateX(${(1 - e) * W}px)` }}>
          {draw(sceneAt(at), frame)}
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const b = frame > sec(18) ? beat(frame) : 0;
  return (
    <AbsoluteFill style={{ transform: `scale(${1 + 0.015 * b})` }}>
      {draw(sceneAt(frame), frame)}
    </AbsoluteFill>
  );
};

const GLITCH_AT = [sec(6), sec(13.5)];
const Glitch: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const near = GLITCH_AT.find((g) => Math.abs(frame - g) <= 6);
  const inCage =
    frame < sec(13) && random(`c${Math.floor(frame / 3)}`) > 0.93;
  if (near === undefined && !inCage) return <>{children}</>;
  const amt = near !== undefined ? 1 - Math.abs(frame - near) / 7 : 0.5;
  const r = (k: string) => (random(`${k}${frame}`) - 0.5) * 2;
  return (
    <AbsoluteFill>
      {children}
      {[
        [18, "sepia(1) saturate(9) hue-rotate(-50deg)"],
        [-18, "sepia(1) saturate(9) hue-rotate(150deg)"],
      ].map(([dx, f], k) => (
        <AbsoluteFill
          key={k}
          style={{
            mixBlendMode: "screen",
            opacity: 0.6 * amt,
            transform: `translateX(${(dx as number) * amt}px)`,
            filter: f as string,
          }}
        >
          {children}
        </AbsoluteFill>
      ))}
      {[0, 1, 2, 3].map((k) => {
        const top = Math.abs(r(`t${k}`)) * 90;
        return (
          <AbsoluteFill
            key={k}
            style={{
              clipPath: `inset(${top}% 0 ${Math.max(0, 100 - top - 6)}% 0)`,
              transform: `translateX(${r(`x${k}`) * 90 * amt}px)`,
            }}
          >
            {children}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

// Warm -> cold blue during the problem, brand warmth after the door opens.
const Grade: React.FC = () => {
  const frame = useCurrentFrame();
  const c = interpolateColors(
    frame,
    [0, sec(3), sec(8), sec(13), sec(17), sec(90)],
    ["#ff9f43", "#2e86de", "#1e3799", "#1e3799", "#ffb142", "#ffb142"],
  );
  const op = interpolate(frame, [sec(16), sec(19)], [0.45, 0.06], clamp);
  return (
    <>
      <AbsoluteFill style={{ background: c, mixBlendMode: "soft-light", opacity: op }} />
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,${frame < sec(17) ? 0.5 : 0.25}) 100%)`,
        }}
      />
    </>
  );
};

// Captions in the same TikTok style as the first video; the solution part
// switches the neon to the brand colors.
const SANS = "Inter, sans-serif";
const SCRIPT = "'Great Vibes', cursive";
const CAPS = "Anton, sans-serif";
const neon = (c: string) =>
  `0 0 6px ${c}, 0 0 18px ${c}, 0 0 42px ${c}, 0 4px 10px rgba(0,0,0,0.6)`;

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const ci = CX.captions.findIndex((c) => frame >= c.from && frame < c.to);
  if (ci < 0) return null;
  const cap = CX.captions[ci];
  const solution = frame >= sec(18);
  const neonColor = solution
    ? POP[ci % POP.length]
    : ci % 2
      ? "#ff2d3d"
      : "#ffe14d";
  return (
    <>
      <AbsoluteFill
        style={{
          background:
            `linear-gradient(180deg, rgba(0,0,0,0) 58%, rgba(20,8,0,${solution ? 0.32 : 0.55}) 70%, rgba(20,8,0,${solution ? 0.32 : 0.55}) 88%, rgba(0,0,0,0) 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          top: 1290,
          height: 420,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "center",
          alignItems: "center",
          gap: "0 16px",
          padding: "0 70px",
        }}
      >
        {cap.words.map((w, i) => {
          if (frame < w.t) return null;
          const p = spring({ frame: frame - w.t, fps: FPS, config: { damping: 14 } });
          const reveal: React.CSSProperties = {
            display: "inline-block",
            opacity: p,
            filter: `blur(${(1 - p) * 14}px)`,
            transform: `translateY(${(1 - p) * 24}px) scale(${0.9 + 0.1 * p})`,
          };
          if (w.style === "script") {
            return (
              <span
                key={i}
                style={{
                  ...reveal,
                  fontFamily: SCRIPT,
                  fontSize: 180,
                  lineHeight: 0.9,
                  color: neonColor,
                  textShadow: neon(neonColor),
                  transform: `${reveal.transform} rotate(-6deg)`,
                  padding: "0 10px",
                  flexBasis: "100%",
                  textAlign: "center",
                }}
              >
                {w.w}
              </span>
            );
          }
          if (w.style === "shout") {
            return (
              <span
                key={i}
                style={{
                  ...reveal,
                  fontFamily: CAPS,
                  fontSize: 170,
                  lineHeight: 1,
                  color: solution ? POP[(ci + 2) % POP.length] : "#e5121b",
                  textTransform: "uppercase",
                  textShadow: "0 6px 24px rgba(0,0,0,0.7)",
                  flexBasis: "100%",
                  textAlign: "center",
                }}
              >
                {w.w}
              </span>
            );
          }
          return (
            <span
              key={i}
              style={{
                ...reveal,
                fontFamily: SANS,
                fontWeight: 800,
                fontSize: 66,
                letterSpacing: -2.5,
                color: "white",
                textTransform: "lowercase",
                textShadow: "0 3px 14px rgba(0,0,0,0.85)",
                lineHeight: 1.2,
              }}
            >
              {w.w}
            </span>
          );
        })}
      </AbsoluteFill>
    </>
  );
};

// Big soft colour blobs drifting over the brand scenes.
const ColorBlobs: React.FC = () => {
  const frame = useCurrentFrame();
  const vis = interpolate(frame, [sec(17.5), sec(19)], [0, 1], clamp);
  if (vis <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: vis * 0.8, mixBlendMode: "soft-light", pointerEvents: "none" }}>
      {POP.map((c, i) => {
        const t = frame / 60 + i * 1.7;
        return (
          <div
            key={c}
            style={{
              position: "absolute",
              left: 540 + Math.cos(t * (0.6 + i * 0.1)) * 420 - 380,
              top: 960 + Math.sin(t * (0.5 + i * 0.13)) * 760 - 380,
              width: 760,
              height: 760,
              borderRadius: 380,
              background: c,
              filter: "blur(90px)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// Spinning doodles (stars, rings, squiggles) around the edges.
const Doodles: React.FC = () => {
  const frame = useCurrentFrame();
  const vis = interpolate(frame, [sec(18), sec(19.5)], [0, 1], clamp);
  if (vis <= 0 || frame > sec(88)) return null;
  const spots = [
    [70, 520], [960, 640], [90, 1160], [950, 1240], [520, 120], [880, 90],
  ];
  return (
    <AbsoluteFill style={{ opacity: vis, pointerEvents: "none" }}>
      {spots.map(([x, y], i) => {
        const c = POP[i % POP.length];
        const s = 1 + 0.25 * Math.sin(frame / 9 + i);
        return (
          <svg
            key={i}
            width={90}
            height={90}
            viewBox="0 0 90 90"
            style={{ position: "absolute", left: x - 45, top: y - 45 + Math.sin(frame / 14 + i) * 14, transform: `rotate(${frame * (i % 2 ? 2 : -2)}deg) scale(${s})` }}
          >
            {i % 3 === 0 && <path d="M45 5 L54 36 L85 45 L54 54 L45 85 L36 54 L5 45 L36 36 Z" fill={c} />}
            {i % 3 === 1 && <circle cx={45} cy={45} r={30} fill="none" stroke={c} strokeWidth={12} strokeDasharray="20 14" />}
            {i % 3 === 2 && <path d="M8 55 q12 -30 24 0 t24 0 t24 0" fill="none" stroke={c} strokeWidth={10} strokeLinecap="round" />}
          </svg>
        );
      })}
    </AbsoluteFill>
  );
};

// Colourful confetti bursts at the brand reveal and every scene change.
const BURSTS = [sec(18.6), ...WHIPS, CX.marks["rato"]];
const Confetti: React.FC = () => {
  const frame = useCurrentFrame();
  const at = BURSTS.find((b) => frame >= b && frame < b + 45);
  if (at === undefined) return null;
  const l = frame - at;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 46 }).map((_, i) => {
        const ang = random(`ca${at}${i}`) * Math.PI * 2;
        const v = 14 + random(`cv${at}${i}`) * 26;
        const x = 540 + Math.cos(ang) * v * l;
        const y = 900 + Math.sin(ang) * v * l + 0.55 * l * l;
        const w = 18 + random(`cw${at}${i}`) * 18;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: w,
              height: i % 2 ? w : w * 0.45,
              borderRadius: i % 3 === 0 ? w : 4,
              background: POP[i % POP.length],
              transform: `rotate(${l * (8 + i)}deg)`,
              opacity: interpolate(l, [30, 45], [1, 0], clamp),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// Coloured diagonal bands that sweep across on each scene change.
const ColorWipe: React.FC = () => {
  const frame = useCurrentFrame();
  const at = WHIPS.find((w) => Math.abs(frame - w) < 10);
  if (at === undefined) return null;
  const p = interpolate(frame, [at - 10, at + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const k = WHIPS.indexOf(at);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {[0, 1, 2].map((j) => (
        <div
          key={j}
          style={{
            position: "absolute",
            top: -400,
            left: -1600 + (p * 3400) - j * 260,
            width: 320,
            height: 2800,
            background: POP[(k + j) % POP.length],
            transform: "rotate(18deg)",
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

export const CafeContexto: React.FC = () => {
  const musicVolume = (f: number) => {
    const speaking = CX.captions.some((c) => f >= c.from - 6 && f < c.to + 6);
    const fadeOut = interpolate(f, [CX.duration - 60, CX.duration], [1, 0], clamp);
    return (speaking ? 0.3 : 0.6) * interpolate(f, [0, 15], [0, 1], clamp) * fadeOut;
  };
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Glitch>
        <Scenes />
      </Glitch>
      <ColorBlobs />
      <Doodles />
      <Particles />
      <Grade />
      <ColorWipe />
      <Confetti />
      <Stickers />
      <Punch />
      <Captions />
      <Audio src={staticFile("cx/musica.wav")} volume={musicVolume} />
      {CX.voice.map((v, i) => (
        <Sequence key={i} from={v.from}>
          <Audio src={staticFile(v.src)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
