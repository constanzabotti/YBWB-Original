import { Wind, Dumbbell, Flame } from "lucide-react";
import type { ExercisePhase } from "@shared/schema";

// Sequential workout structure, in the app's methodology order:
// warm-up -> main block (by muscle group) -> final stretch.
export const PHASE_META: Record<ExercisePhase, { label: string; shortLabel: string; icon: typeof Wind }> = {
  calentamiento: { label: "Calentamiento Inicial", shortLabel: "Calentamiento", icon: Wind },
  principal: { label: "Bloque Principal", shortLabel: "Principal", icon: Dumbbell },
  estiramiento: { label: "Estiramiento Final", shortLabel: "Estiramiento", icon: Flame },
};

// Canonical order used everywhere the workout structure is rendered.
export const PHASE_ORDER: ExercisePhase[] = ["calentamiento", "principal", "estiramiento"];

export const PHASE_OPTIONS = PHASE_ORDER.map((phase) => ({
  value: phase,
  ...PHASE_META[phase],
}));
