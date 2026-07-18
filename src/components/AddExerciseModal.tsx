import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useCreateExerciseLibraryItem } from "@/hooks/use-fit-track";
import { MUSCLE_GROUPS } from "@/lib/muscle-groups";
import { ROUTINE_CATEGORIES } from "@/lib/routine-categories";
import { PHASE_OPTIONS } from "@/lib/exercise-phases";
import type { MuscleGroup, RoutineCategory, ExercisePhase } from "@shared/schema";
import { useTranslation } from "react-i18next";

export function AddExerciseModal({
  defaultCategory,
  defaultPhase,
  defaultMuscleGroup,
  onCreated,
  trigger,
}: {
  defaultCategory?: RoutineCategory;
  defaultPhase?: ExercisePhase;
  defaultMuscleGroup?: MuscleGroup;
  onCreated?: (exerciseName: string, muscleGroup: MuscleGroup, category: RoutineCategory, phase: ExercisePhase) => void;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<RoutineCategory | undefined>(defaultCategory);
  const [phase, setPhase] = useState<ExercisePhase | undefined>(defaultPhase ?? "principal");
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | undefined>(defaultMuscleGroup);
  const [videoUrl, setVideoUrl] = useState("");
  const createExercise = useCreateExerciseLibraryItem();
  const { t } = useTranslation();

  const requiresMuscleGroup = phase === "principal";
  const canSubmit = !!name.trim() && !!category && !!phase && (!requiresMuscleGroup || !!muscleGroup);

  const handleSubmit = () => {
    if (!canSubmit || !category || !phase) return;
    createExercise.mutate(
      {
        name: name.trim(),
        muscleGroup: muscleGroup ?? "general",
        category,
        phase,
        demoType: videoUrl.trim() ? "video" : "animation",
        videoUrl: videoUrl.trim() || undefined,
      },
      {
        onSuccess: () => {
          onCreated?.(name.trim(), muscleGroup ?? "general", category, phase);
          setName("");
          setVideoUrl("");
          setOpen(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="outline" size="sm" className="gap-2" data-testid="button-open-add-exercise">
            <Plus className="w-4 h-4" /> {t('modals.addExercise.triggerLabel')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{t('modals.addExercise.title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label>{t('modals.addExercise.nameLabel')}</Label>
            <Input
              placeholder={t('modals.addExercise.namePlaceholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-new-exercise-name"
            />
          </div>
          <div className="space-y-2">
            <Label>{t('modals.addExercise.categoryLabel')}</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as RoutineCategory)}>
              <SelectTrigger data-testid="select-new-exercise-category">
                <SelectValue placeholder={t('modals.addExercise.categoryPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {ROUTINE_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('modals.addExercise.phaseLabel')}</Label>
            <Select value={phase} onValueChange={(v) => setPhase(v as ExercisePhase)}>
              <SelectTrigger data-testid="select-new-exercise-phase">
                <SelectValue placeholder={t('modals.addExercise.phasePlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {PHASE_OPTIONS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {requiresMuscleGroup && (
            <div className="space-y-2">
              <Label>{t('modals.addExercise.muscleLabel')}</Label>
              <Select value={muscleGroup} onValueChange={(v) => setMuscleGroup(v as MuscleGroup)}>
                <SelectTrigger data-testid="select-new-exercise-muscle">
                  <SelectValue placeholder={t('modals.addExercise.musclePlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {MUSCLE_GROUPS.map((g) => (
                    <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label>{t('modals.addExercise.videoLabel')}</Label>
            <Input
              placeholder="https://..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              data-testid="input-new-exercise-video"
            />
            <p className="text-xs text-muted-foreground">{t('modals.addExercise.videoHint')}</p>
          </div>
          <Button
            type="button"
            className="w-full neon-gradient text-black font-bold"
            onClick={handleSubmit}
            disabled={!canSubmit || createExercise.isPending}
            data-testid="button-save-new-exercise"
          >
            {createExercise.isPending ? t('modals.addExercise.saving') : t('modals.addExercise.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
