import type { MuscleGroup } from "@shared/schema";

export const MUSCLE_GROUPS: { value: MuscleGroup; label: string; animation: string }[] = [
  { value: "hombro", label: "Hombro", animation: "animate-exercise-swing" },
  { value: "pecho", label: "Pecho", animation: "animate-exercise-press" },
  { value: "espalda", label: "Espalda", animation: "animate-exercise-swing" },
  { value: "pierna", label: "Pierna", animation: "animate-exercise-squat" },
  { value: "core", label: "Core", animation: "animate-exercise-crunch" },
  { value: "biceps", label: "Bíceps", animation: "animate-exercise-curl" },
  { value: "triceps", label: "Tríceps", animation: "animate-exercise-curl" },
  { value: "general", label: "General", animation: "animate-float" },
];

export const MUSCLE_GROUP_LABEL: Record<MuscleGroup, string> = MUSCLE_GROUPS.reduce(
  (acc, g) => ({ ...acc, [g.value]: g.label }),
  {} as Record<MuscleGroup, string>
);

export const MUSCLE_GROUP_ANIMATION: Record<MuscleGroup, string> = MUSCLE_GROUPS.reduce(
  (acc, g) => ({ ...acc, [g.value]: g.animation }),
  {} as Record<MuscleGroup, string>
);
