import React from "react";
import * as I from "lucide-react";
import { palette, pens, sharedPens } from "../../client/src/theme";
export { React, I, palette, pens, sharedPens };
export function Icon({ name, size = 20, sw = 2.25, ...props }) {
  const V = I[name];
  if (!V) throw new Error(name);
  return <V size={size} strokeWidth={sw} {...props} />;
}
export function Toy({ n, w = 44, cls = "" }) {
  return (
    <span
      className={"toy " + cls}
      style={{
        width: w,
        height: w,
        backgroundPosition:
          ((n % 4) * 100) / 3 + "% " + (Math.floor(n / 4) * 100) / 3 + "%",
      }}
    ></span>
  );
}
export function Muse({ pose = "play", cls = "" }) {
  return (
    <img
      className={"muse " + cls}
      src={"../../client/public/muse/" + pose + ".webp"}
      alt="Diva"
    />
  );
}
export function Shine({ a = 1 }) {
  return (
    <div className={"shine sh" + a}>
      <svg viewBox="0 0 200 200" fill="none" width="100%" height="100%">
        <path
          d="M22 141C-20 174 79 165 148 114S198 59 163 61"
          stroke="var(--blush)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {[
          [21, 75, 1],
          [154, 27, 0.81],
          [12, 88, 0.42],
          [181, 144, 1.1],
          [82, 180, 0.7],
          [190, 129, 0.4],
          [38, 34, 0.44],
        ].map(([x, y, z], i) => (
          <g
            key={i}
            transform={
              "translate(" +
              x +
              " " +
              y +
              ") scale(" +
              z +
              ") rotate(" +
              (i % 2 ? 18 : -10) +
              ")"
            }
          >
            <path
              className="glint"
              key={i}
              d="M-9 0Q0 -1 0 -12Q1 -1 9 0Q1 0 0 12Q0 0 -9 0"
              fill={
                "var(--" +
                [
                  "lemon",
                  "strawberry",
                  "white",
                  "lemon",
                  "strawberry",
                  "white",
                  "lemon",
                ][i] +
                ")"
              }
            />
          </g>
        ))}
        <path
          d="M39 35l-6 -10 M47 31l-1 -13 M29 41l-10 -5"
          strokeWidth="3"
          stroke="var(--lemon)"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
export function Scribble({ type = "heart", color = "ink", cls = "" }) {
  return (
    <svg
      className={"scribble " + cls}
      fill="none"
      stroke={"var(--" + color + ")"}
      strokeWidth={type === "line" ? 5 : 4}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox={type === "line" ? "0 0 182 30" : "0 0 54 52"}
    >
      <path
        d={
          {
            heart:
              "M23 45C14 29 -2 19 7 10Q15 3 24 21C33 -1 52 -1 48 16C46 28 27 38 21 46",
            line: "M4 18Q51 2 139 6Q54 13 30 24Q108 10 176 13",
            star: "M25 4L32 19L50 18L37 30L41 46L26 37L10 46L14 29L3 20L19 18Z",
            arrow: "M6 4Q55 7 34 39L27 47M22 29L26 47L44 43",
          }[type]
        }
      />
    </svg>
  );
}
export function Status() {
  return (
    <div className="os">
      <b>9:41</b>
      <svg width="69" height="14" viewBox="0 0 69 14" fill="currentColor">
        <path d="M1 10h3v3H1zm4-3h3v6H5zm4-3h3v9H9zm4-3h3v12h-3z" />
        <path d="M21 5Q29 -2 37 5L35 7Q29 1 23 7ZM24 8Q29 3 34 8L32 10Q29 7 26 10ZM27 11Q29 9 31 11L29 13Z" />
        <rect
          x="42"
          y="1.5"
          width="23.5"
          height="11"
          rx="3"
          stroke="currentColor"
          strokeOpacity=".6"
          fill="none"
        />
        <rect x="44" y="3.5" width="19.5" height="7" rx="1.8" />
        <path d="M67 5q3 2 0 4z" />
      </svg>
    </div>
  );
}
export function Screen({ name, tone = "", children, cls = "" }) {
  return (
    <section className={["screen", tone, name, cls].join(" ")} id={name}>
      <Status />
      {children}
      <i className="bar" />
    </section>
  );
}
export function Round({
  icon = "ChevronLeft",
  size = 22,
  children,
  cls = "",
  ...p
}) {
  return (
    <button className={"round " + cls} {...p}>
      {children || <Icon name={icon} size={size} />}
    </button>
  );
}
export function Head({ title, right, exit = "ChevronLeft", cls = "" }) {
  return (
    <header className={"head " + cls}>
      <Round icon={exit} />
      <b>{title}</b>
      {right || <span style={{ width: 44 }} />}
    </header>
  );
}
export function Btn({ children, icon, end, gold = false, cls = "", ...props }) {
  return (
    <button className={["btn", gold ? "gold" : "", cls].join(" ")} {...props}>
      {icon && <Icon name={icon} size={20} />} {children}
      {end && <Icon name={end} size={21} />}
    </button>
  );
}
export function Coins({ n = 47, add = false }) {
  return (
    <div className="coin">
      <Toy n={6} w={27} />
      {n}
      {add && <Icon name="Plus" size={15} sw={3} />}
    </div>
  );
}
export function Avatar({ partner = false, w = 44 }) {
  return (
    <span
      className={"avatar" + (partner ? " guest" : "")}
      style={{ height: w, width: w }}
    >
      <Toy n={partner ? 12 : 14} w={w * 0.9} />
    </span>
  );
}
export function Dock({ current = 0 }) {
  return (
    <nav className="dock">
      {["Oyna", "Anılar", "Sıralama", "Profil"].map((s, i) => (
        <button key={i} className={i === current ? "on" : ""}>
          <Icon
            name={["Gamepad2", "Images", "Trophy", "UserRound"][i]}
            size={23}
          />
          {s}
        </button>
      ))}
    </nav>
  );
}
export function Stamp({ k = "2 OYUNCU", icon = "UsersRound" }) {
  return (
    <span className="stamp small">
      <Icon name={icon} size={14} />
      {k}
    </span>
  );
}
export function Ring({ n = 94, w = 75, compact = false }) {
  return (
    <div
      className={"ring " + (compact ? "tiny" : "")}
      data-score={n}
      style={{
        width: w,
        height: w,
        "--hue":
          n >= 70 ? "var(--lemon)" : n < 40 ? "var(--berry)" : "var(--white)",
        fontSize: w * (compact ? 0.39 : 0.37),
      }}
    >
      <svg
        viewBox="0 0 110 110"
        fill="none"
        strokeWidth={compact ? 10 : 8}
        strokeLinecap="round"
      >
        <circle cx="55" cy="55" r="49" stroke="var(--line)" />
        <circle
          className="arc"
          cx="55"
          cy="55"
          r="49"
          pathLength="100"
          strokeDasharray={n + " 100"}
          stroke="var(--hue)"
          transform="rotate(-90 55 55)"
        />
      </svg>
      <b>{n}</b>
      {!compact && <span>/100</span>}
    </div>
  );
}
export function Live({ children }) {
  return (
    <span className="live">
      <i />
      {children}
    </span>
  );
}
