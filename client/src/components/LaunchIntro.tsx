import Muse from "./game/Muse";
import { useEffect, useState } from "react";

const TOTAL_MS = 2300;
const REDUCED_MS = 700;

function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

const SEEN_KEY = "cc_intro_seen";

function alreadySeen() {
  try {
    return Boolean(localStorage.getItem(SEEN_KEY));
  } catch {
    /* storage blocked: show it this time */
  }
  return false;
}

export default function LaunchIntro() {
  const [reduced] = useState(reducedMotion);
  const [seen] = useState(alreadySeen);
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (seen) return;
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* in-memory session */
    }
    const leave = window.setTimeout(
      () => setLeaving(true),
      (reduced ? REDUCED_MS : TOTAL_MS) - 350
    );
    const end = window.setTimeout(
      () => setDone(true),
      reduced ? REDUCED_MS : TOTAL_MS
    );
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(end);
    };
  }, [reduced, seen]);

  if (seen || done) return null;

  const skip = () => {
    setLeaving(true);
    window.setTimeout(() => setDone(true), 300);
  };

  return (
    <div
      className={`cci ${reduced ? "cci-reduced" : ""} ${leaving ? "cci-leave" : ""}`}
      onPointerDown={skip}
      role="presentation"
      aria-hidden
    >
      <div className="mo-intro">
        <Muse mood="play" className="mo-brand" />
        <div className="font-display">
          Couple <span>Chaos</span>
        </div>
      </div>
    </div>
  );
}
