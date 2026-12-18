import { useId } from "react";

type Mood = "play" | "wait" | "judge" | "low" | "win" | "draw";

/** The orbit, pen stroke and glints move independently from the plush artwork. */
export default function Muse({
  mood = "play",
  className = "",
}: {
  mood?: Mood;
  className?: string;
}) {
  const pose = mood === "draw" || mood === "wait" ? "play" : mood;
  const uid = useId().replace(/:/g, "");
  return (
    <span aria-hidden className={`mochi mo-${pose} ${className}`}>
      <svg viewBox="0 0 240 232" fill="none">
        <defs>
          <path id={uid} d="M0 -15Q0 0 12 0Q0 0 0 15Q0 0 -12 0Q0 0 0 -15Z" />
        </defs>
        <path
          className="orbit-path"
          pathLength={1}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          d="M70 190C-33 203 -7 144 90 96S253 49 221 81Q208 94 197 90Q189 85 204 75"
        />
        <use href={"#" + uid} x="28" y="69" fill="var(--strawberry)" />
        <use href={"#" + uid} x="208" y="167" fill="currentColor" />
      </svg>
      <img src={`/muse/${pose}.webp`} alt="" draggable={false} />
      <i />
      <i />
    </span>
  );
}
