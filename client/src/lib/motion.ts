import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

export const springs = {
  snappy: { type: "spring", stiffness: 500, damping: 32 },
  smooth: { type: "spring", stiffness: 300, damping: 30 },
  bouncy: { type: "spring", stiffness: 400, damping: 18 },
} as const;
export const time = {
  fast: 0.15,
  base: 0.25,
  slow: 0.4,
  step: 0.06,
  reveal: 0.95,
  celebration: 1.2,
  idle: 3.6,
  tip: 4.8,
  pulse: 2,
  blink: 4.5,
};
export const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: time.fast },
};
export const screenEnter = (dir: number) => ({
  x: dir * 22,
  y: 7,
  scale: 0.975,
  opacity: 0,
});
export const screenExit = (dir: number) => ({
  x: -dir * 18,
  scale: 0.985,
  opacity: 0,
  transition: { duration: time.fast, ease: "easeIn" as const },
});
export const listStagger = {
  hidden: {},
  show: { transition: { staggerChildren: time.step } },
};
export const popIn = {
  initial: { scale: 0.78, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  transition: springs.bouncy,
};
export const shake = {
  x: [0, -5, 4, -3, 2, 0],
  rotate: [0, -4, 3, -2, 1, 0],
  transition: { duration: time.slow },
};
export const breathe = {
  y: [0, -4, 0],
  scale: [1, 1.035, 1],
  transition: {
    duration: time.idle,
    repeat: Infinity,
    ease: "easeInOut" as const,
  },
};
export const scoreReveal = (p: number) =>
  p >= 1 ? 1 : p <= 0 ? 0 : 1 - (1 + 8 * p) * Math.exp(-8 * p);
export const ringColor = (value: number) =>
  value < 40 ? "var(--berry)" : value < 70 ? "var(--white)" : "var(--lemon)";
export const routeMotion = (quiet: boolean) =>
  quiet
    ? fade
    : {
        variants: { enter: screenEnter, leave: screenExit },
        initial: "enter",
        animate: { x: 0, y: 0, scale: 1, opacity: 1 },
        exit: "leave",
        transition: { duration: time.slow, ease: [0.18, 1, 0.32, 1] as const },
      };
export function useReducedMotion() {
  const [quiet, set] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => set(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  return quiet;
}
type Kind = "light" | "medium" | "success" | "warning";
export function haptic(kind: Kind) {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("Haptics"))
    return;
  void import("@capacitor/haptics")
    .then(({ Haptics, ImpactStyle, NotificationType }) => {
      if (kind === "light" || kind === "medium")
        return Haptics.impact({
          style: kind === "light" ? ImpactStyle.Light : ImpactStyle.Medium,
        });
      return Haptics.notification({
        type:
          kind === "success"
            ? NotificationType.Success
            : NotificationType.Warning,
      });
    })
    .catch(() => {});
}
export function bindFeedback() {
  const press = (e: Event) => {
    const target =
      e.target instanceof Element
        ? e.target.closest("button:not(:disabled),[role=button]")
        : null;
    if (target && target.getAttribute("aria-disabled") !== "true")
      haptic("light");
  };
  document.addEventListener("click", press, true);
  const style = document.documentElement.style;
  for (const [k, v] of Object.entries(time))
    style.setProperty("--cc-" + k, v + "s");
  return () => document.removeEventListener("click", press, true);
}
const seen = new Set<string>();
export function useFirstView(key: string) {
  const [first] = useState(() => !seen.has(key));
  useEffect(() => {
    seen.add(key);
  }, [key]);
  return first;
}
