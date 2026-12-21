"use client";

/**
 * A shallow arc of candles standing on a curved stone ledge. Outer candles
 * sit at the back of the ledge, the centre ones at the front, so the arc
 * reads as embracing the spirit glass above it.
 *
 * Gusts: every few seconds a draught starts at one candle and ripples to its
 * neighbours GUST_RIPPLE_MS apart. Seeded, so every visit feels the same room.
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Candle, type CandleReact } from "./Candle";
import { GUST_RIPPLE_MS, nextGust, seededRandom, type ArcCandle } from "@/lib/seance-ritual";

export interface CandleArcProps {
  candles: ArcCandle[];
  /** Lit flag per candle index. */
  lit: readonly boolean[];
  instant?: boolean;
  react: CandleReact;
  /** Delay per candle index for the reaction (gutter/snuff run one by one). */
  reactDelays?: readonly number[];
  lean: boolean;
  burning: boolean;
  /** Draughts run only while this is true. */
  gusts: boolean;
  reduced: boolean;
  seed: string;
}

/* Ledge geometry, in a 600×86 viewBox stretched to the arc's width. */
const BACK_END = 14;
const BACK_MID = 34;
const FRONT_END = 34;
const FRONT_MID = 62;
const LEDGE_VB_H = 86;

/** y of a quadratic curve with equal ends, at parameter t (0..1). */
function curveY(end: number, mid: number, t: number): number {
  return end + 4 * (mid - end) * t * (1 - t);
}

export function CandleArc({
  candles,
  lit,
  instant = false,
  react,
  reactDelays,
  lean,
  burning,
  gusts,
  reduced,
  seed,
}: CandleArcProps) {
  const [gust, setGust] = useState<number[]>(() => candles.map(() => 0));

  useEffect(() => {
    if (!gusts || reduced || candles.length === 0) return undefined;
    const rand = seededRandom(`gust:${seed}`);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let alive = true;
    const schedule = () => {
      const { inMs, origin } = nextGust(rand, candles.length);
      const dir = rand() < 0.5 ? -1 : 1;
      timers.push(
        setTimeout(() => {
          if (!alive) return;
          candles.forEach((_, i) => {
            const steps = Math.abs(i - origin);
            timers.push(
              setTimeout(() => {
                if (!alive) return;
                setGust((g) => g.map((v, j) => (j === i ? (Math.abs(v) + 1) * dir : v)));
              }, steps * GUST_RIPPLE_MS),
            );
          });
          schedule();
        }, inMs),
      );
    };
    schedule();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [gusts, reduced, candles, seed]);

  const placed = useMemo(
    () =>
      candles.map((c) => {
        const t = 0.5 + c.x * 0.41;
        const xVb = 20 + t * 560;
        const back = curveY(BACK_END, BACK_MID, t);
        const front = curveY(FRONT_END, FRONT_MID, t);
        const baseY = back + (front - back) * (0.45 + 0.25 * c.depth);
        const scale = 0.84 + 0.16 * c.depth;
        return {
          c,
          left: `${((xVb / 600) * 100).toFixed(3)}%`,
          bottom: `calc(var(--ledge-h) * ${(1 - baseY / LEDGE_VB_H).toFixed(4)})`,
          scale,
          z: Math.round(c.depth * 10),
        };
      }),
    [candles],
  );

  return (
    <div className="ca" aria-hidden="true">
      <svg className="ca-ledge" viewBox={`0 0 600 ${LEDGE_VB_H}`} preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="ca-top" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--sx-ledge-top)" }} />
            <stop offset="1" style={{ stopColor: "var(--sx-ledge-top-low)" }} />
          </linearGradient>
          <linearGradient id="ca-face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--color-iron)" }} />
            <stop offset="1" style={{ stopColor: "var(--color-ink)" }} />
          </linearGradient>
          <radialGradient id="ca-warm" cx="0.5" cy="0.55" r="0.55">
            <stop offset="0" style={{ stopColor: "var(--color-candle)" }} stopOpacity="0.34" />
            <stop offset="0.6" style={{ stopColor: "var(--color-candle)" }} stopOpacity="0.08" />
            <stop offset="1" style={{ stopColor: "var(--color-candle)" }} stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* front face */}
        <path
          d={`M0 ${FRONT_END} Q300 ${2 * FRONT_MID - FRONT_END} 600 ${FRONT_END} L600 ${FRONT_END + 14} Q300 ${2 * FRONT_MID - FRONT_END + 14} 0 ${FRONT_END + 14} Z`}
          fill="url(#ca-face)"
        />
        {/* top surface */}
        <path
          d={`M0 ${BACK_END} Q300 ${2 * BACK_MID - BACK_END} 600 ${BACK_END} L600 ${FRONT_END} Q300 ${2 * FRONT_MID - FRONT_END} 0 ${FRONT_END} Z`}
          fill="url(#ca-top)"
        />
        <path
          className="ca-warm"
          d={`M0 ${BACK_END} Q300 ${2 * BACK_MID - BACK_END} 600 ${BACK_END} L600 ${FRONT_END} Q300 ${2 * FRONT_MID - FRONT_END} 0 ${FRONT_END} Z`}
          fill="url(#ca-warm)"
        />
        {/* bevel highlights */}
        <path
          d={`M0 ${FRONT_END} Q300 ${2 * FRONT_MID - FRONT_END} 600 ${FRONT_END}`}
          style={{ stroke: "var(--sx-ledge-bevel)" }}
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
        <path
          d={`M0 ${BACK_END} Q300 ${2 * BACK_MID - BACK_END} 600 ${BACK_END}`}
          style={{ stroke: "var(--sx-ledge-bevel-back)" }}
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
      </svg>

      {placed.map(({ c, left, bottom, scale, z }) => (
        <div
          key={c.index}
          className="ca-slot"
          style={{ left, bottom, zIndex: z, "--depth": scale } as CSSProperties}
        >
          <Candle
            candle={c}
            lit={lit[c.index] ?? false}
            instant={instant}
            react={react}
            reactDelayMs={reactDelays?.[c.index] ?? 0}
            lean={lean}
            burning={burning}
            gust={gust[c.index] ?? 0}
            reduced={reduced}
          />
        </div>
      ))}
    </div>
  );
}

export default CandleArc;
