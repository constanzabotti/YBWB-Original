import { Zap, Move3d, Flame } from "lucide-react";
import type { RoutineCategory } from "@shared/schema";

export const ROUTINE_CATEGORY_META: Record<RoutineCategory, { label: string; icon: typeof Zap }> = {
  cross_training: { label: "Cross-Training", icon: Zap },
  functional_postural: { label: "Functional & Postural", icon: Move3d },
  body_recomposition: { label: "Body Recomposition", icon: Flame },
};

export const ROUTINE_CATEGORIES = Object.entries(ROUTINE_CATEGORY_META).map(([value, meta]) => ({
  value: value as RoutineCategory,
  ...meta,
}));
