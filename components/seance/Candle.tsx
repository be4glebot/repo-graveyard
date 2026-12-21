"use client";

/**
 * One séance candle, pure 2D: an SVG wax body (horizontal cylinder gradient,
 * melt pool, seeded drips, brass dish, wick and ember) and an HTML flame stack
 * whose transform origin sits exactly on the wick tip:
 *
 *   anchor (wick tip, zero size)
 *     lean    — skewX toward the spirit glass (transition)
 *     ignite  — overshoot on lighting (once)
 *     react   — flare / burn low / gutter / snuff (verdict)
 *     sway    — slow skew, per-candle period and phase
 *     gust    — WAAPI one-shot when a draught passes
 *     flick   — fast scale flicker, per-candle period and phase
 *       svg   — halo, outer flame, core, blue base
 *
 * Only transform and opacity animate; glow comes from SVG/CSS radial
 * gradients, never from blur filters. Styles live in app/styles/seance.css.
 */

import { useEffect, useId, useRef, type CSSProperties } from "react";
import type { ArcCandle } from "@/lib/seance-ritual";

export type CandleReact = "none" | "flare" | "low" | "gutter" | "snuff";

export interface CandleProps {
  candle: ArcCandle;
  lit: boolean;
  /** Appear already lit (no ignition), e.g. when reopening a settled séance. */
  instant?: boolean;
  react?: CandleReact;
  /** Delay before this candle reacts (gutter and snuff run one by one). */
  reactDelayMs?: number;
  /** Flames lean toward the spirit glass. */
  lean?: boolean;
  /** Wax slowly burns down (long waits). */
  burning?: boolean;
  /** Increments when a draught reaches this candle; sign gives the direction. */
  gust?: number;
  reduced?: boolean;
}

const TEAR = "M0,-30 C7,-17 8,-6 0,0 C-8,-6 -7,-17 0,-30Z";

function dripPath(x: number, top: number, length: number): string {
  const l = Math.max(4, length);
  return `M${(x - 1.5).toFixed(2)} ${top} L${(x - 1.7).toFixed(2)} ${(top + l).toFixed(2)} A2.1 2.1 0 1 0 ${(x + 2.1).toFixed(2)} ${(top + l).toFixed(2)} L${(x + 1.3).toFixed(2)} ${top} Z`;
}

export function Candle({
  candle,
  lit,
  instant = false,
  react = "none",
  reactDelayMs = 0,
  lean = false,
  burning = false,
  gust = 0,
  reduced = false,
}: CandleProps) {
  const rawId = useId();
  const id = `cd${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const gustRef = useRef<HTMLDivElement | null>(null);
  const lightRef = useRef<HTMLDivElement | null>(null);

  const wax = candle.waxHeight;
  const top = -wax;

  // A draught: squash and skew the flame for a moment, dip the light.
  useEffect(() => {
    if (!gust || reduced || !lit) return;
    if (react === "gutter" || react === "snuff") return;
    const dir = gust > 0 ? 1 : -1;
    const g = gustRef.current;
    const l = lightRef.current;
    if (g && typeof g.animate === "function") {
      g.animate(
        [
          { transform: "none" },
          { transform: `scale(0.82, 1.14) skewX(${8 * dir}deg)`, offset: 0.38 },
          { transform: `scale(1.03, 0.97) skewX(${-2 * dir}deg)`, offset: 0.72 },
          { transform: "none" },
        ],
        { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }
    if (l && typeof l.animate === "function") {
      l.animate([{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 300 });
    }
  }, [gust, reduced, lit, react]);

  const style = {
    "--wax": wax,
    "--sway": `${candle.swayS}s`,
    "--sway-d": `${candle.swayDelayS}s`,
    "--flick": `${candle.flickS}s`,
    "--flick-d": `${candle.flickDelayS}s`,
    "--lean": `${candle.leanDeg}deg`,
    "--rd": `${Math.max(0, Math.round(reactDelayMs))}ms`,
  } as CSSProperties;

  return (
    <div
      className="cd"
      aria-hidden="true"
      data-lit={lit ? "true" : "false"}
      data-instant={instant ? "true" : undefined}
      data-react={react}
      data-lean={lean ? "true" : undefined}
      data-burning={burning ? "true" : undefined}
      style={style}
    >
      <div className="cd-pool" />

      <svg
        className="cd-body"
        viewBox={`-22 ${top - 8} 44 ${wax + 22}`}
        focusable="false"
      >
        <defs>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--sx-wax-edge)" }} />
            <stop offset="0.3" style={{ stopColor: "var(--sx-wax-lit)" }} />
            <stop offset="0.47" style={{ stopColor: "var(--sx-wax-highlight)" }} />
            <stop offset="0.78" style={{ stopColor: "var(--sx-wax-shade)" }} />
            <stop offset="1" style={{ stopColor: "var(--sx-wax-dark)" }} />
          </linearGradient>
          <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--sx-drip-edge)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--sx-drip-highlight)" }} />
            <stop offset="1" style={{ stopColor: "var(--sx-drip-shade)" }} />
          </linearGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--sx-wax-glow)" }} stopOpacity="0.62" />
            <stop offset="1" style={{ stopColor: "var(--sx-wax-glow)" }} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--sx-brass-dark)" }} />
            <stop offset="0.35" style={{ stopColor: "var(--sx-brass)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--sx-brass-highlight)" }} />
            <stop offset="0.72" style={{ stopColor: "var(--sx-brass-shade)" }} />
            <stop offset="1" style={{ stopColor: "var(--sx-brass-deep)" }} />
          </linearGradient>
        </defs>

        {/* Brass dish */}
        <path d="M-17 2 Q-16.5 9 -8 10 L8 10 Q16.5 9 17 2 Z" fill={`url(#${id}b)`} />
        <ellipse cx="0" cy="2" rx="17" ry="3.1" style={{ fill: "var(--sx-brass-rim)" }} />
        <ellipse cx="0" cy="1.6" rx="14.6" ry="2.2" style={{ fill: "var(--sx-brass-well)" }} />
        <path d="M-15.6 3.4 Q0 6.4 15.6 3.4" style={{ stroke: "var(--sx-brass-glint)" }} strokeOpacity="0.55" strokeWidth="0.7" fill="none" />
        <path d="M-5 10 L-6.5 13 L6.5 13 L5 10 Z" style={{ fill: "var(--sx-brass-foot)" }} />

        {/* Wax (burns down) */}
        <g className="cd-wax">
          <path
            d={`M-10 2 L-10 ${top + 2.2} Q-10 ${top} -7.6 ${top - 0.4} L7.6 ${top - 0.4} Q10 ${top} 10 ${top + 2.2} L10.6 2 Z`}
            fill={`url(#${id}w)`}
          />
          <rect className="cd-wax-glow" x="-10" y={top} width="20" height="22" fill={`url(#${id}g)`} />
        </g>

        {/* Lip, drips, melt pool, wick: move down as the wax burns */}
        <g className="cd-top">
          {candle.drips.map((d, i) => (
            <path key={i} d={dripPath(d.x, top - 0.2, d.length)} fill={`url(#${id}d)`} opacity="0.95" />
          ))}
          <ellipse cx="0" cy={top + 0.6} rx="8.6" ry="2.3" className="cd-melt" />
          <path
            d={`M0 ${top + 0.6} q0.9 -2.4 -0.5 -4.9`}
            style={{ stroke: "var(--sx-wick)" }}
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          <circle className="cd-ember" cx="-0.5" cy={top - 4.3} r="1.15" style={{ fill: "var(--sx-ember)" }} />
        </g>
      </svg>

      <div className="cd-anchor">
        <div className="cd-light-wrap" ref={lightRef}>
          <div className="cd-light" />
        </div>
        <div className="cd-lean">
          <div className="cd-ignite">
            <div className="cd-react">
              <div className="cd-sway">
                <div className="cd-gust" ref={gustRef}>
                  <div className="cd-flick">
                    <svg className="cd-flame" viewBox="-18 -50 36 54" focusable="false">
                      <defs>
                        <radialGradient id={`${id}h`} cx="0.5" cy="0.62" r="0.5">
                          <stop offset="0" style={{ stopColor: "var(--sx-halo-core)" }} stopOpacity="0.8" />
                          <stop offset="0.38" style={{ stopColor: "var(--sx-flame-orange)" }} stopOpacity="0.3" />
                          <stop offset="1" style={{ stopColor: "var(--sx-halo-edge)" }} stopOpacity="0" />
                        </radialGradient>
                        <linearGradient id={`${id}o`} x1="0" y1="1" x2="0" y2="0">
                          <stop offset="0" style={{ stopColor: "var(--sx-flame-base)" }} />
                          <stop offset="0.42" style={{ stopColor: "var(--sx-flame)" }} stopOpacity="0.96" />
                          <stop offset="0.8" style={{ stopColor: "var(--sx-flame-orange)" }} stopOpacity="0.72" />
                          <stop offset="1" style={{ stopColor: "var(--sx-flame-tip)" }} stopOpacity="0.05" />
                        </linearGradient>
                        <linearGradient id={`${id}c`} x1="0" y1="1" x2="0" y2="0">
                          <stop offset="0" style={{ stopColor: "var(--sx-core)" }} />
                          <stop offset="0.7" style={{ stopColor: "var(--sx-core-mid)" }} />
                          <stop offset="1" style={{ stopColor: "var(--sx-core-tip)" }} stopOpacity="0.2" />
                        </linearGradient>
                      </defs>
                      <ellipse className="cd-halo" cx="0" cy="-15" rx="16" ry="30" fill={`url(#${id}h)`} />
                      <path d={TEAR} fill={`url(#${id}o)`} />
                      <path d={TEAR} transform="translate(0 -1.2) scale(0.55)" fill={`url(#${id}c)`} />
                      <ellipse cx="0" cy="-2.6" rx="3.5" ry="2.2" style={{ fill: "var(--sx-flame-blue)" }} opacity="0.55" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <svg className="cd-smoke" viewBox="-12 -74 24 76" focusable="false">
          <path
            d="M0 0 C-4 -10 5 -18 0 -28 S-6 -46 2 -58 S-3 -68 1 -73"
            pathLength={1}
            fill="none"
            style={{ stroke: "var(--sx-smoke)" }}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

export default Candle;
