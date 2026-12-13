import { useId, useEffect, useRef } from "react";
import { m, useMotionValue, useSpring } from "framer-motion";
import { breathe, springs, time, useReducedMotion } from "@/lib/motion";

type Mood = "play" | "wait" | "judge" | "win";
/** A heart made of ink. Head, gaze, brows, eyelids and hands move independently. */
export default function Muse({
  mood = "play",
  className = "",
}: {
  mood?: Mood;
  className?: string;
}) {
  const id = useId().replace(/:/g, ""),
    quiet = useReducedMotion(),
    judge = mood === "judge",
    win = mood === "win";
  const svg = useRef<SVGSVGElement>(null),
    x = useMotionValue(0),
    y = useMotionValue(0);
  const lookX = useSpring(x, springs.smooth),
    lookY = useSpring(y, springs.smooth);
  useEffect(() => {
    if (quiet) {
      x.set(0);
      y.set(0);
      return;
    }
    let until = 0;
    const glance = () => {
      if (Date.now() > until) {
        x.set(judge ? 0 : Math.random() * 12 - 7);
        y.set(judge ? 5 : Math.random() * 6 - 2);
      }
    };
    const track = (e: PointerEvent) => {
      if (!svg.current || judge) return;
      const box = svg.current.getBoundingClientRect();
      const dx = e.clientX - box.left - box.width * 0.5,
        dy = e.clientY - box.top - box.height * 0.52;
      const distance = Math.max(50, Math.hypot(dx, dy));
      x.set((7 * dx) / distance);
      y.set((6 * dy) / distance);
      until = Date.now() + time.pulse * 1000;
    };
    glance();
    const timer = setInterval(glance, time.pulse * 1000);
    window.addEventListener("pointermove", track, { passive: true });
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", track);
    };
  }, [quiet, judge, x, y]);
  const fill = (s: string) => "url(#" + id + s + ")";
  return (
    <svg
      className={className}
      ref={svg}
      viewBox="0 0 240 204"
      fill="none"
      aria-hidden="true"
      style={{ overflow: "visible", pointerEvents: "none" }}
    >
      <defs>
        <radialGradient id={id + "body"} cx=".37" cy=".23" r=".79">
          <stop stopColor="#FFACC2" />
          <stop offset=".34" stopColor="#FF658D" />
          <stop offset=".69" stopColor="#FF316C" />
          <stop offset=".91" stopColor="#D30752" />
          <stop offset="1" stopColor="#850E43" />
        </radialGradient>
        <radialGradient id={id + "eye"} cx=".45" cy=".35" r=".65">
          <stop stopColor="#fff" />
          <stop offset=".74" stopColor="#FFF9F2" />
          <stop offset="1" stopColor="#F2BDCF" />
        </radialGradient>
        <radialGradient id={id + "iris"} cx=".53" cy=".18" r=".85">
          <stop stopColor="#693144" />
          <stop offset=".38" stopColor="#2A1429" />
          <stop offset=".8" stopColor="#110D1C" />
          <stop offset="1" stopColor="#4F1E3B" />
        </radialGradient>
        <linearGradient id={id + "gold"} x2="0" y2="1">
          <stop stopColor="#FFF0A6" />
          <stop offset="1" stopColor="#F9A000" />
        </linearGradient>
      </defs>
      <m.g
        animate={quiet ? {} : breathe}
        style={{ transformOrigin: "50% 68%" }}
      >
        <m.g
          animate={quiet ? {} : { rotate: judge ? [-3, 4, -3] : [2, -3, 2] }}
          transition={{
            duration: time.blink,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ transformOrigin: "50% 65%" }}
        >
          <path
            d="M120 192C98 184 9 135 12 75C13 27 73 3 116 47C149 4 221 17 227 75C232 130 153 185 120 192Z"
            fill={fill("body")}
            stroke="#FF789C"
            strokeWidth="2"
          />
          <path
            d="M32 58Q48 31 76 36M87 39l6 3M150 37q24-13 45 2"
            stroke="#FFE1E6"
            opacity=".68"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M98 42q-10-24 12-25l5 14q7-28 23-20l-8 29" fill="#FF7095" />
          {judge && (
            <g transform="rotate(9 124 31)">
              <path
                d="M89 39L86 8L107 23L122 0L138 23L160 8L155 40Z"
                fill={fill("gold")}
                stroke="#FFEDAC"
                strokeWidth="2"
              />
              <path d="M120 19l6 7-6 7-6-7z" fill="#AE1748" />
            </g>
          )}
          {[78, 158].map((cx, i) => (
            <g key={i}>
              <ellipse
                cx={cx}
                cy="103"
                rx="36"
                ry="40"
                fill="#9C0A48"
                opacity=".33"
              />
              <m.g
                style={{
                  transformOrigin: cx + "px 99px",
                  transformBox: "view-box",
                }}
                animate={quiet ? {} : { scaleY: [1, 1, 0.035, 1, 1] }}
                transition={{
                  duration: time.blink,
                  times: [0, 0.52, 0.54, 0.565, 1],
                  repeat: Infinity,
                }}
              >
                <ellipse cx={cx} cy="99" rx="35" ry="39" fill={fill("eye")} />
                <m.g style={{ x: lookX, y: lookY }}>
                  <ellipse
                    cx={cx + (i ? -5 : 5)}
                    cy="101"
                    rx="21"
                    ry="26"
                    fill={fill("iris")}
                  />
                  <circle cx={cx + (i ? -11 : -1)} cy="90" r="7" fill="white" />
                  <circle
                    cx={cx + (i ? 3 : 13)}
                    cy="110"
                    r="3"
                    fill="white"
                    opacity=".85"
                  />
                </m.g>
              </m.g>
              <m.path
                d={`M${cx - 15} 54q14 -11 28 -4`}
                stroke="#401426"
                strokeWidth="7"
                strokeLinecap="round"
                style={{ transformOrigin: "center" }}
                animate={
                  quiet
                    ? {}
                    : {
                        y: i ? [0, -5, 0] : [0, 2, 0],
                        rotate: i ? [5, 15, 5] : [-5, -10, -5],
                      }
                }
                transition={{ duration: time.pulse, repeat: Infinity }}
              />
              <g
                transform={`translate(${i ? 186 : 41} 135)`}
                stroke="#FFB3BC"
                strokeWidth="4"
                strokeLinecap="round"
              >
                <path d="M0 0l-3 6m10-7-3 7m10-6-3 6" />
              </g>
            </g>
          ))}
          {judge ? (
            <ellipse cx="117" cy="144" rx="8" ry="10" fill="#591732" />
          ) : (
            <g>
              <path
                d="M98 140Q117 146 139 139Q136 165 117 164Q102 162 98 140"
                fill="#45162A"
              />
              <path
                d="M107 159Q117 146 130 158Q119 170 107 159"
                fill="#FF879B"
              />
            </g>
          )}
        </m.g>
        {[0, 1].map(i => (
          <m.g
            key={i}
            animate={
              quiet ? {} : { y: i ? [0, win ? -17 : -6, 0] : [0, -3, 0] }
            }
            transition={{ duration: time.pulse, repeat: Infinity }}
          >
            <g
              transform={
                i
                  ? "translate(198 156) rotate(24)"
                  : "translate(39 154) rotate(-25)"
              }
            >
              {!!i && mood === "play" && (
                <g transform="rotate(10)">
                  <rect
                    x="-7"
                    y="-79"
                    width="15"
                    height="112"
                    rx="4"
                    fill="#FFCB46"
                  />
                  <rect x="-7" y="-70" width="15" height="10" fill="#FFF1D7" />
                  <path d="M-7 31H8L1 52Z" fill="#FFD2AE" />
                  <path d="M-2 44H4L1 52Z" fill="#23172D" />
                </g>
              )}
              <ellipse
                rx="22"
                ry="19"
                fill={fill("body")}
                stroke="#FF96B2"
                strokeWidth="2"
              />
              <path
                d="M-12 -8l4 7m4-10 3 7"
                stroke="#FFD4E0"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          </m.g>
        ))}
      </m.g>
    </svg>
  );
}
