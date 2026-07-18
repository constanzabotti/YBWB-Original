import type { MuscleGroup } from "@shared/schema";

/**
 * Structured, dependency-free animated stick-figure SVG representing an exercise
 * movement, keyed by muscle group. Used as the guaranteed visual fallback whenever
 * no real demo video is available, so the screen never renders blank or broken.
 */
type Movement = "squat" | "press" | "curl" | "swing" | "crunch" | "jump";

const MUSCLE_GROUP_MOVEMENT: Record<MuscleGroup, Movement> = {
  pierna: "squat",
  pecho: "press",
  hombro: "press",
  espalda: "swing",
  biceps: "curl",
  triceps: "curl",
  core: "crunch",
  general: "jump",
};

export function ExerciseFigure({ muscleGroup, size = "sm" }: { muscleGroup: MuscleGroup; size?: "sm" | "lg" }) {
  const movement = MUSCLE_GROUP_MOVEMENT[muscleGroup] ?? "jump";
  const dim = size === "lg" ? 140 : 56;

  return (
    <svg
      viewBox="0 0 100 100"
      width={dim}
      height={dim}
      className="text-primary"
      data-testid="svg-exercise-figure"
      data-movement={movement}
    >
      <circle cx="50" cy="50" r="46" className="fill-primary/10 stroke-primary/20" strokeWidth="1.5" />
      {/* head */}
      <circle cx="50" cy="28" r="8" fill="currentColor" className={movement === "crunch" ? "figure-head-crunch" : movement === "squat" ? "figure-head-squat" : "figure-head-bob"} />
      {/* torso */}
      <line x1="50" y1="36" x2="50" y2="62" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className={movement === "crunch" ? "figure-torso-crunch" : movement === "squat" ? "figure-torso-squat" : ""} />
      {/* arms */}
      <g className={
        movement === "press" ? "figure-arms-press" :
        movement === "curl" ? "figure-arms-curl" :
        movement === "swing" ? "figure-arms-swing" : "figure-arms-idle"
      } style={{ transformOrigin: "50px 40px" }}>
        <line x1="50" y1="40" x2="30" y2="55" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="50" y1="40" x2="70" y2="55" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      {/* legs */}
      <g className={movement === "squat" ? "figure-legs-squat" : movement === "jump" ? "figure-legs-jump" : ""} style={{ transformOrigin: "50px 62px" }}>
        <line x1="50" y1="62" x2="36" y2="86" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <line x1="50" y1="62" x2="64" y2="86" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
