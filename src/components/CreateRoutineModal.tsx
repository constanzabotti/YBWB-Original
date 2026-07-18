import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Dumbbell, Sparkles, Lock } from "lucide-react";
import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertRoutineSchema, insertRoutineExerciseSchema, type MuscleGroup, type ExercisePhase } from "@shared/schema";
import { useCreateRoutine, useStudents, useExercisesLibrary } from "@/hooks/use-fit-track";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { ROUTINE_CATEGORIES, ROUTINE_CATEGORY_META } from "@/lib/routine-categories";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABEL } from "@/lib/muscle-groups";
import { PHASE_META, PHASE_ORDER } from "@/lib/exercise-phases";
import { Search } from "lucide-react";
import { ExerciseDemo } from "@/components/ExerciseDemo";
import { AddExerciseModal } from "@/components/AddExerciseModal";
import { z } from "zod";
import { useTranslation } from "react-i18next";

const formSchema = insertRoutineSchema.extend({
  category: insertRoutineSchema.shape.category,
  exercises: z.array(insertRoutineExerciseSchema).min(1, "Add at least one exercise")
});

type FormValues = z.infer<typeof formSchema>;

function emptyExercise(overrides: Partial<FormValues["exercises"][number]> & { order: number }) {
  return {
    day: "Monday",
    exerciseName: "",
    sets: "3",
    reps: "10",
    weight: "",
    rest: "60s",
    phase: "principal" as ExercisePhase,
    muscleGroup: undefined,
    ...overrides,
  };
}

export function CreateRoutineModal() {
  const [open, setOpen] = useState(false);
  const [pickerPhase, setPickerPhase] = useState<ExercisePhase>("calentamiento");
  const [pickerMuscle, setPickerMuscle] = useState<MuscleGroup | undefined>(undefined);
  const [pickerSearch, setPickerSearch] = useState("");
  const { user } = useAuth();
  const createRoutine = useCreateRoutine();
  const { data: students } = useStudents();
  const { data: exerciseLibrary } = useExercisesLibrary();
  const { t } = useTranslation();

  const { register, control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      trainerId: user?.id || "",
      category: undefined,
      exercises: []
    }
  });

  const selectedCategory = watch("category");

  const { fields, append, remove } = useFieldArray({
    control,
    name: "exercises"
  });

  const handleSelectCategory = (value: FormValues["category"]) => {
    if (value !== selectedCategory) {
      setValue("category", value);
      if (fields.length > 0) {
        for (let i = fields.length - 1; i >= 0; i--) remove(i);
      }
      setPickerPhase("calentamiento");
      setPickerMuscle(undefined);
    }
  };

  const libraryForCategory = (exerciseLibrary || []).filter((ex) => ex.category === selectedCategory);

  const exercisesByPhase = PHASE_ORDER.reduce((acc, phase) => {
    acc[phase] = fields
      .map((f, index) => ({ ...f, index }))
      .filter((f) => (f.phase ?? "principal") === phase);
    return acc;
  }, {} as Record<ExercisePhase, (typeof fields[number] & { index: number })[]>);

  const onSubmit = (data: FormValues) => {
    const muscleIndex = (m: MuscleGroup | undefined | null) => MUSCLE_GROUPS.findIndex((g) => g.value === m);
    const sorted = [...data.exercises].sort((a, b) => {
      const phaseDiff = PHASE_ORDER.indexOf((a.phase ?? "principal") as ExercisePhase) - PHASE_ORDER.indexOf((b.phase ?? "principal") as ExercisePhase);
      if (phaseDiff !== 0) return phaseDiff;
      return muscleIndex(a.muscleGroup) - muscleIndex(b.muscleGroup);
    }).map((ex, i) => ({ ...ex, order: i + 1 }));

    createRoutine.mutate({ ...data, exercises: sorted }, {
      onSuccess: () => {
        setOpen(false);
        reset();
      }
    });
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
          <Plus className="w-4 h-4" /> {t('modals.createRoutine.open')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t('modals.createRoutine.title')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 mt-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('modals.createRoutine.titleLabel')}</Label>
              <Input placeholder={t('modals.createRoutine.titlePlaceholder')} {...register("title")} />
              {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>{t('modals.createRoutine.studentLabel')}</Label>
              <Select onValueChange={(val) => setValue("studentId", val)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('modals.createRoutine.studentLabel')} />
                </SelectTrigger>
                <SelectContent>
                  {students?.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName ? `${s.firstName} ${s.lastName || ''}` : s.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-black text-[11px] font-bold">1</span>
              {t('modals.createRoutine.disciplineLabel')}
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROUTINE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategory === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => handleSelectCategory(cat.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-4 rounded-xl border-2 text-center transition-all duration-200",
                      isSelected
                        ? "border-primary bg-primary/10 shadow-lg shadow-primary/20 text-primary"
                        : "border-border bg-muted/30 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    )}
                    data-testid={`button-category-${cat.value}`}
                  >
                    <Icon className={cn("w-6 h-6", isSelected && "text-primary")} />
                    <span className="text-sm font-semibold leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
            {errors.category && <p className="text-xs text-destructive">{t('modals.createRoutine.disciplineHint')}</p>}
          </div>

          {!selectedCategory ? (
            <div className="p-6 rounded-xl border border-dashed border-border text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
              <Lock className="w-5 h-5" />
              {t('modals.createRoutine.disciplineHint')}
            </div>
          ) : (
          <div className="space-y-4">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-black text-[11px] font-bold">2</span>
              <Dumbbell className="w-5 h-5 text-primary" /> {t('routines.title')}
              <span className="text-xs font-normal text-muted-foreground ml-1">({ROUTINE_CATEGORY_META[selectedCategory].label})</span>
            </h3>

            <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" /> {t('routines.exercises')} ({libraryForCategory.length})
                </p>
                <AddExerciseModal
                  defaultCategory={selectedCategory}
                  defaultPhase={pickerPhase}
                  defaultMuscleGroup={pickerMuscle}
                  onCreated={(exerciseName, muscleGroup, category, phase) => {
                    setPickerPhase(phase);
                    if (phase === "principal") setPickerMuscle(muscleGroup);
                    append(emptyExercise({
                      exerciseName,
                      phase,
                      muscleGroup: phase === "principal" ? muscleGroup : undefined,
                      order: fields.length + 1,
                    }));
                  }}
                />
              </div>

              <div className="flex gap-2">
                {PHASE_ORDER.map((phase) => {
                  const meta = PHASE_META[phase];
                  const Icon = meta.icon;
                  const count = exercisesByPhase[phase].length;
                  return (
                    <button
                      key={phase}
                      type="button"
                      onClick={() => setPickerPhase(phase)}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-bold transition-all",
                        pickerPhase === phase
                          ? "bg-primary text-black"
                          : "bg-muted/50 text-muted-foreground hover:bg-muted"
                      )}
                      data-testid={`button-phase-${phase}`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {meta.shortLabel}
                      {count > 0 && <span className="ml-1 px-1.5 rounded-full bg-black/20 text-[10px]">{count}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="h-9 pl-9"
                  placeholder={t('modals.createRoutine.searchPlaceholder')}
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  data-testid="input-search-exercise"
                />
              </div>

              {pickerPhase === "principal" && (
                <div className="flex flex-wrap gap-2">
                  {MUSCLE_GROUPS.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setPickerMuscle(pickerMuscle === g.value ? undefined : g.value)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
                        pickerMuscle === g.value
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/40"
                      )}
                      data-testid={`button-muscle-${g.value}`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              )}

              {(() => {
                const search = pickerSearch.trim().toLowerCase();
                const filtered = libraryForCategory.filter((ex) => {
                  if (ex.phase !== pickerPhase) return false;
                  if (pickerPhase === "principal" && pickerMuscle && ex.muscleGroup !== pickerMuscle) return false;
                  if (search && !ex.name.toLowerCase().includes(search)) return false;
                  return true;
                });
                const shown = search || pickerMuscle ? filtered : filtered.slice(0, 24);
                return (
                  <div className="max-h-72 overflow-y-auto pr-1">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                      {shown.map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() =>
                            append(emptyExercise({
                              exerciseName: ex.name,
                              phase: ex.phase,
                              muscleGroup: ex.phase === "principal" ? ex.muscleGroup : undefined,
                              order: fields.length + 1,
                            }))
                          }
                          className="flex items-center gap-3 p-2 rounded-xl bg-muted/40 hover:bg-primary/10 border border-transparent hover:border-primary/30 transition-all text-left"
                          data-testid={`button-library-exercise-${ex.id}`}
                        >
                          <ExerciseDemo muscleGroup={ex.muscleGroup as MuscleGroup} videoUrl={ex.videoUrl} />
                          <div className="min-w-0">
                            <span className="text-sm font-medium leading-tight block truncate">{ex.name}</span>
                            {ex.phase === "principal" && (
                              <span className="text-[10px] text-primary/80 font-semibold uppercase tracking-wide">
                                {MUSCLE_GROUP_LABEL[ex.muscleGroup]}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                    {filtered.length === 0 && (
                      <p className="text-xs text-muted-foreground py-2">{t('modals.createRoutine.noExercises')}</p>
                    )}
                    {!search && !pickerMuscle && filtered.length > shown.length && (
                      <p className="text-xs text-muted-foreground pt-2">{t('modals.addExercise.triggerLabel')}</p>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="space-y-6">
              {PHASE_ORDER.map((phase) => {
                if (exercisesByPhase[phase].length === 0) return null;
                const meta = PHASE_META[phase];
                const Icon = meta.icon;

                if (phase !== "principal") {
                  return (
                    <div key={phase} className="space-y-3">
                      <h4 className="text-sm font-bold flex items-center gap-2 text-primary">
                        <Icon className="w-4 h-4" /> {meta.label}
                      </h4>
                      {exercisesByPhase[phase].map((field) => (
                        <ExerciseEntryCard key={field.id} index={field.index} register={register} remove={remove} t={t} />
                      ))}
                    </div>
                  );
                }

                const byMuscle = MUSCLE_GROUPS.reduce((acc, g) => {
                  const items = exercisesByPhase.principal.filter((f) => (f.muscleGroup ?? "general") === g.value);
                  if (items.length > 0) acc.push({ group: g, items });
                  return acc;
                }, [] as { group: typeof MUSCLE_GROUPS[number]; items: typeof exercisesByPhase.principal }[]);

                return (
                  <div key={phase} className="space-y-4">
                    <h4 className="text-sm font-bold flex items-center gap-2 text-primary">
                      <Icon className="w-4 h-4" /> {meta.label}
                    </h4>
                    {byMuscle.map(({ group, items }) => (
                      <div key={group.value} className="space-y-3 pl-3 border-l-2 border-primary/20">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
                        {items.map((field) => (
                          <ExerciseEntryCard key={field.id} index={field.index} register={register} remove={remove} t={t} />
                        ))}
                      </div>
                    ))}
                  </div>
                );
              })}

              {fields.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">
                  {t('modals.createRoutine.noExercisesSelected')}
                </p>
              )}
              {errors.exercises && typeof errors.exercises.message === "string" && (
                <p className="text-xs text-destructive text-center">{errors.exercises.message}</p>
              )}
            </div>
          </div>
          )}

          <Button type="submit" className="w-full py-6 font-bold text-lg" disabled={createRoutine.isPending || !selectedCategory}>
            {createRoutine.isPending ? t('modals.createRoutine.creating') : t('modals.createRoutine.create')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ExerciseEntryCard({
  index,
  register,
  remove,
  t,
}: {
  index: number;
  register: ReturnType<typeof useForm<FormValues>>["register"];
  remove: (index: number) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="p-4 bg-muted/50 rounded-xl border border-border relative group animate-in slide-in-from-bottom-2 duration-300">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => remove(index)}
      >
        <Trash2 className="w-4 h-4" />
      </Button>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 pr-8">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.day')}</Label>
          <Input className="h-9" placeholder={t('modals.createRoutine.day')} {...register(`exercises.${index}.day`)} />
        </div>
        <div className="space-y-1 col-span-2 md:col-span-3">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.exercise')}</Label>
          <Input className="h-9" placeholder={t('modals.createRoutine.exampleExercise')} {...register(`exercises.${index}.exerciseName`)} />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.sets')}</Label>
          <Input className="h-9" {...register(`exercises.${index}.sets`)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.reps')}</Label>
          <Input className="h-9" {...register(`exercises.${index}.reps`)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.weight')}</Label>
          <Input className="h-9" placeholder="kg/lbs" {...register(`exercises.${index}.weight`)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('modals.createRoutine.rest')}</Label>
          <Input className="h-9" placeholder="sec" {...register(`exercises.${index}.rest`)} />
        </div>
      </div>
    </div>
  );
}
