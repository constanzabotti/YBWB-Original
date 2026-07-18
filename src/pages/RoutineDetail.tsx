import { useRoutine, useExercisesLibrary } from "@/hooks/use-fit-track";
import { ExerciseDemo } from "@/components/ExerciseDemo";
import { useAuth } from "@/hooks/use-auth";
import { useRoute } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, RotateCcw, Weight, Sparkles, Trophy, Play, Pause, TimerReset } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import type { ExerciseCompletion, ExercisePhase } from "@shared/schema";
import { enqueueSyncItem } from "@/lib/sync-queue";
import { ROUTINE_CATEGORY_META } from "@/lib/routine-categories";
import { PHASE_META, PHASE_ORDER } from "@/lib/exercise-phases";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABEL } from "@/lib/muscle-groups";
import { SubscriptionPaywall } from "@/components/SubscriptionPaywall";

function CelebrationOverlay({ show, onComplete }: { show: boolean; onComplete: () => void }) {
  useEffect(() => {
    if (show) {
      const timer = setTimeout(onComplete, 1500);
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="animate-celebration">
        <div className="w-32 h-32 rounded-full neon-gradient flex items-center justify-center">
          <Sparkles className="w-16 h-16 text-black" />
        </div>
      </div>
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="absolute w-3 h-3 rounded-full animate-confetti"
            style={{
              left: `${10 + (i * 7)}%`,
              top: '-20px',
              backgroundColor: i % 2 === 0 ? '#00F5D4' : '#00D2C4',
              animationDelay: `${i * 0.1}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function WorkoutTimer({ onFirstStart }: { onFirstStart?: () => void }) {
  const { t } = useTranslation();
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [running]);

  const handleToggle = () => {
    if (!running && !hasStartedRef.current) {
      hasStartedRef.current = true;
      onFirstStart?.();
    }
    setRunning((r) => !r);
  };

  const handleReset = () => {
    setRunning(false);
    setSeconds(0);
  };

  return (
    <div className="flex items-center gap-3 p-4 rounded-xl bg-black/40 border border-primary/20">
      <Clock className="w-5 h-5 text-primary shrink-0" />
      <span className="font-mono text-2xl font-bold text-primary tabular-nums" data-testid="text-workout-timer">
        {formatDuration(seconds)}
      </span>
      <div className="flex-1" />
      <Button
        type="button"
        size="sm"
        className={running ? "bg-muted text-foreground hover:bg-muted/80" : "neon-gradient text-black font-semibold"}
        onClick={handleToggle}
        data-testid="button-toggle-timer"
      >
        {running ? <Pause className="w-4 h-4 mr-1" /> : <Play className="w-4 h-4 mr-1" />}
        {running ? t('routines.timerPause') : seconds > 0 ? t('routines.timerResume') : t('routines.timerStart')}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={handleReset} data-testid="button-reset-timer">
        <TimerReset className="w-4 h-4" />
      </Button>
    </div>
  );
}

export default function RoutineDetail() {
  return (
    <SubscriptionPaywall>
      <RoutineDetailContent />
    </SubscriptionPaywall>
  );
}

function RoutineDetailContent() {
  const [, params] = useRoute("/routines/:id");
  const routineId = Number(params?.id);
  const { data: routine, isLoading } = useRoutine(routineId);
  const { data: exercisesLibrary } = useExercisesLibrary();
  const { user } = useAuth();
  const { t } = useTranslation();

  // routine_exercises stores just a plain exercise name (no FK), so match by
  // normalized name against the library to find its real demo GIF/animation.
  const demoByName = useMemo(() => {
    const map = new Map<string, { videoUrl: string | null; muscleGroup: string }>();
    for (const item of exercisesLibrary ?? []) {
      const key = item.name.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, { videoUrl: item.videoUrl, muscleGroup: item.muscleGroup });
      }
    }
    return map;
  }, [exercisesLibrary]);
  const { toast } = useToast();
  const [showCelebration, setShowCelebration] = useState(false);
  const [justCompleted, setJustCompleted] = useState<number | null>(null);
  const [workoutStarted, setWorkoutStarted] = useState(false);

  // Stable callback — avoids re-triggering CelebrationOverlay's useEffect every render
  const onCelebrationComplete = useCallback(() => setShowCelebration(false), []);

  const { data: completions } = useQuery<ExerciseCompletion[]>({
    queryKey: ['/api/exercises/completions', routineId],
    queryFn: async () => {
      const res = await fetch(`/api/exercises/completions/${routineId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!routineId,
  });

  const completeMutation = useMutation({
    mutationFn: async (exerciseId: number) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        enqueueSyncItem({ method: "POST", url: "/api/exercises/complete", body: { routineId, exerciseId }, label: "exercise-complete" });
        return null;
      }
      return apiRequest("POST", "/api/exercises/complete", { routineId, exerciseId });
    },
    onSuccess: (_, exerciseId) => {
      setJustCompleted(exerciseId);
      setShowCelebration(true);
      queryClient.invalidateQueries({ queryKey: ['/api/exercises/completions', routineId] });
      toast({
        title: t('routines.exerciseCompleteTitle'),
        description: t('routines.exerciseCompleteDesc'),
      });
    },
  });

  const completeWorkoutMutation = useMutation({
    mutationFn: async () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        enqueueSyncItem({ method: "POST", url: "/api/workouts/complete", body: { routineId }, label: "workout-complete" });
        return null;
      }
      return apiRequest("POST", "/api/workouts/complete", { routineId });
    },
    onSuccess: () => {
      setShowCelebration(true);
      toast({
        title: t('routines.workoutCompleteTitle'),
        description: t('routines.workoutCompleteDesc'),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/points'] });
      // Keep the trainer's "Students Control Center" in sync as soon as a workout is completed.
      queryClient.invalidateQueries({ queryKey: ['/api/trainer/students-overview'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trainer/students/:studentId/detail'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trainer/alerts'] });
    },
  });

  const isExerciseCompleted = (exerciseId: number) => {
    return completions?.some(c => c.exerciseId === exerciseId);
  };

  const allExercisesCompleted = routine?.exercises.every(ex => isExerciseCompleted(ex.id));
  const completedCount = completions?.length || 0;
  const totalExercises = routine?.exercises.length || 0;
  const progressPercent = totalExercises > 0 ? (completedCount / totalExercises) * 100 : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!routine) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">{t('routines.notFound')}</p>
      </div>
    );
  }

  const groupedExercises = routine.exercises.reduce((acc, ex) => {
    if (!acc[ex.day]) acc[ex.day] = [];
    acc[ex.day].push(ex);
    return acc;
  }, {} as Record<string, typeof routine.exercises>);

  // Within each day, enforce the obligatory sequence: Calentamiento -> Bloque Principal (por músculo) -> Estiramiento
  const muscleIndex = (m: string | null) => MUSCLE_GROUPS.findIndex((g) => g.value === m);
  Object.keys(groupedExercises).forEach(day => {
    groupedExercises[day].sort((a, b) => {
      const phaseDiff = PHASE_ORDER.indexOf((a.phase ?? "principal") as ExercisePhase) - PHASE_ORDER.indexOf((b.phase ?? "principal") as ExercisePhase);
      if (phaseDiff !== 0) return phaseDiff;
      const muscleDiff = muscleIndex(a.muscleGroup) - muscleIndex(b.muscleGroup);
      if (muscleDiff !== 0) return muscleDiff;
      return a.order - b.order;
    });
  });

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <CelebrationOverlay show={showCelebration} onComplete={onCelebrationComplete} />
      
      <div className="glass-card rounded-3xl p-8">
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge className="neon-gradient text-black">{t('routines.activePlan')}</Badge>
              {routine.category && ROUTINE_CATEGORY_META[routine.category] && (
                <Badge className="gap-1.5 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/15">
                  {(() => {
                    const Icon = ROUTINE_CATEGORY_META[routine.category].icon;
                    return <Icon className="w-3 h-3" />;
                  })()}
                  {ROUTINE_CATEGORY_META[routine.category].label}
                </Badge>
              )}
            </div>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">{routine.title}</h1>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">{t('routines.progress')}</p>
            <p className="text-2xl font-bold text-primary">{completedCount}/{totalExercises}</p>
          </div>
        </div>

        <div className="mt-6">
          <div className={`h-3 bg-muted rounded-full overflow-hidden ${progressPercent >= 80 ? 'progress-urgent' : ''}`}>
            <div 
              className="h-full neon-gradient transition-all duration-700 ease-out" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="mt-6">
          <WorkoutTimer onFirstStart={() => setWorkoutStarted(true)} />
        </div>

        {allExercisesCompleted && (
          <Button 
            className="w-full mt-6 neon-gradient text-black font-bold text-lg py-6 btn-interactive"
            onClick={() => completeWorkoutMutation.mutate()}
            disabled={completeWorkoutMutation.isPending}
            data-testid="button-complete-workout"
          >
            <Trophy className="w-5 h-5 mr-2" />
            {completeWorkoutMutation.isPending ? t('routines.completing') : t('routines.finishWorkoutCta')}
          </Button>
        )}
      </div>

      <div className="space-y-6">
        {Object.entries(groupedExercises).map(([day, exercises]) => (
          <div key={day} className="animate-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-2xl font-display font-bold mb-4 sticky top-0 bg-background/95 backdrop-blur py-2 z-10">
              <span className="neon-gradient-text">{day}</span>
            </h2>
            <div className="grid gap-4">
              {exercises.map((ex, i) => {
                const completed = isExerciseCompleted(ex.id);
                const wasJustCompleted = justCompleted === ex.id;
                const phase = (ex.phase ?? "principal") as ExercisePhase;
                const prev = exercises[i - 1];
                const prevPhase = prev ? ((prev.phase ?? "principal") as ExercisePhase) : null;
                const showPhaseHeader = phase !== prevPhase;
                const showMuscleHeader = phase === "principal" && ex.muscleGroup && (showPhaseHeader || prev?.muscleGroup !== ex.muscleGroup);
                const PhaseIcon = PHASE_META[phase].icon;

                return (
                  <div key={`wrap-${ex.id}`}>
                    {showPhaseHeader && (
                      <h3 className="flex items-center gap-2 text-sm font-bold text-primary mt-6 mb-2 first:mt-0">
                        <PhaseIcon className="w-4 h-4" /> {PHASE_META[phase].label}
                      </h3>
                    )}
                    {showMuscleHeader && (
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 pl-1">
                        {MUSCLE_GROUP_LABEL[ex.muscleGroup as keyof typeof MUSCLE_GROUP_LABEL]}
                      </p>
                    )}
                  <Card 
                    key={ex.id} 
                    className={`overflow-hidden transition-all duration-500 ${
                      completed 
                        ? 'border-l-4 border-l-primary bg-primary/5 neon-border' 
                        : 'border-l-4 border-l-muted glass-card card-hover-lift'
                    } ${wasJustCompleted ? 'animate-neon-flash' : ''}`}
                  >
                    <div className="p-6">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex-1 flex items-start gap-4">
                          <ExerciseDemo
                            muscleGroup={(demoByName.get(ex.exerciseName.trim().toLowerCase())?.muscleGroup ?? ex.muscleGroup ?? "general") as any}
                            videoUrl={demoByName.get(ex.exerciseName.trim().toLowerCase())?.videoUrl}
                          />
                          <div>
                            <div className="flex items-center gap-3">
                              <h3 className={`font-bold text-lg ${completed ? 'text-primary' : ''}`}>
                                {ex.exerciseName}
                              </h3>
                              {completed && (
                                <CheckCircle2 className="w-5 h-5 text-primary animate-checkmark" />
                              )}
                            </div>
                            {ex.notes && <p className="text-sm text-muted-foreground italic mt-1">"{ex.notes}"</p>}
                          </div>
                        </div>
                        
                        <div className="flex flex-wrap items-center gap-3 md:gap-4">
                          <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg">
                            <RotateCcw className="w-4 h-4 text-muted-foreground" />
                            <span className="font-mono font-semibold">{ex.sets}</span>
                            <span className="text-xs text-muted-foreground uppercase">{t('routines.sets')}</span>
                          </div>
                          <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg">
                            <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                            <span className="font-mono font-semibold">{ex.reps}</span>
                            <span className="text-xs text-muted-foreground uppercase">{t('routines.reps')}</span>
                          </div>
                          {ex.weight && (
                            <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg">
                              <Weight className="w-4 h-4 text-muted-foreground" />
                              <span className="font-mono font-semibold">{ex.weight}</span>
                            </div>
                          )}
                          {ex.rest && (
                            <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              <span className="font-mono font-semibold">{ex.rest}</span>
                            </div>
                          )}
                          
                          {!completed && (
                            <Button 
                              size="sm"
                              className="neon-gradient text-black font-semibold btn-interactive"
                              onClick={() => completeMutation.mutate(ex.id)}
                              disabled={completeMutation.isPending}
                              data-testid={`button-complete-exercise-${ex.id}`}
                            >
                              <Sparkles className="w-4 h-4 mr-1" />
                              {t('routines.complete')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                  </div>
                );
              })}
            </div>
            <Separator className="my-8" />
          </div>
        ))}
      </div>

      <footer className="text-center text-xs text-muted-foreground pt-4 border-t border-border/30">
        &copy; {t('app.copyright')}
      </footer>
    </div>
  );
}
