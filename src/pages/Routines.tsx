import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile, useRoutines, useDeleteRoutine, useStudents } from "@/hooks/use-fit-track";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Dumbbell, Calendar, Trash2, ArrowRight, UserPlus, Copy } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { CreateRoutineModal } from "@/components/CreateRoutineModal";
import { ROUTINE_CATEGORY_META } from "@/lib/routine-categories";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import type { Routine } from "@shared/schema";
import { SubscriptionPaywall } from "@/components/SubscriptionPaywall";

export default function Routines() {
  return (
    <SubscriptionPaywall>
      <RoutinesContent />
    </SubscriptionPaywall>
  );
}

function RoutinesContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { data: profile } = useProfile(user?.id);
  const { data: routines, isLoading } = useRoutines({
    role: profile?.role || 'student',
    userId: user?.id || '',
  });
  const { data: students } = useStudents();

  const effectiveRoutines = routines;
  const deleteRoutine = useDeleteRoutine();

  const [assignTarget, setAssignTarget] = useState<Routine | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);

  const assignMutation = useMutation({
    mutationFn: async ({ routineId, studentIds }: { routineId: number; studentIds: string[] }) => {
      return apiRequest("POST", `/api/routines/${routineId}/assign`, { studentIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/routines'] });
      toast({
        title: t('routines.assignSuccessTitle'),
        description: t('routines.assignSuccessDesc', { title: assignTarget?.title, count: selectedStudents.length }),
      });
      setAssignTarget(null);
      setSelectedStudents([]);
    },
    onError: () => {
      toast({ title: t('app.error'), description: t('routines.assignErrorDesc'), variant: "destructive" });
    },
  });

  const toggleStudent = (id: string) => {
    setSelectedStudents((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  if (isLoading || !profile) return <div className="p-8 text-center">{t('routines.loading')}</div>;

  const isTrainer = profile?.role === "trainer";
  // Students who don't already have this exact routine assigned to them — no point
  // offering to duplicate it onto someone who already has it.
  const availableStudents = (students || []).filter(
    (s) => !effectiveRoutines?.some((r) => r.studentId === s.id && r.title === assignTarget?.title)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">{t('routines.title')}</h1>
          <p className="text-muted-foreground">{t('routines.subtitle')}</p>
        </div>
        {isTrainer && <CreateRoutineModal />}
      </div>

      {effectiveRoutines?.length === 0 ? (
        <div className="text-center py-20 bg-muted/30 rounded-3xl border-2 border-dashed border-muted">
          <Dumbbell className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-bold">{t('routines.noRoutines')}</h3>
          <p className="text-muted-foreground mb-4">
            {isTrainer ? t('routines.noRoutinesTrainerHint') : t('routines.noRoutinesStudentHint')}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {effectiveRoutines?.map((routine) => (
            <Card key={routine.id} className="group hover:shadow-xl transition-all duration-300 border-border/50 bg-card">
              <CardHeader>
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    {routine.exercises.length} {t('routines.exercises')}
                  </Badge>
                  {isTrainer && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        onClick={() => {
                          setAssignTarget(routine);
                          setSelectedStudents([]);
                        }}
                        data-testid={`button-assign-routine-${routine.id}`}
                        title={t('routines.assignToStudents')}
                      >
                        <UserPlus className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteRoutine.mutate(routine.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
                <CardTitle className="font-display text-xl">{routine.title}</CardTitle>
                {routine.category && ROUTINE_CATEGORY_META[routine.category] && (
                  <Badge className="mt-1 w-fit gap-1.5 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/15">
                    {(() => {
                      const Icon = ROUTINE_CATEGORY_META[routine.category].icon;
                      return <Icon className="w-3 h-3" />;
                    })()}
                    {ROUTINE_CATEGORY_META[routine.category].label}
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                  <Calendar className="w-3 h-3" />
                  {t('routines.createdOn', { date: format(new Date(routine.createdAt || new Date()), 'd MMM yyyy') })}
                </div>
                
                <Link href={`/routines/${routine.id}`}>
                  <Button className="w-full group-hover:bg-primary/90">
                    {t('routines.viewPlan')} <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!assignTarget} onOpenChange={(o) => !o && setAssignTarget(null)}>
        <DialogContent className="glass-card">
          <DialogHeader>
            <DialogTitle className="font-display">
              {t('routines.assignDialogTitle')} <span className="neon-gradient-text">{assignTarget?.title}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              {t('routines.assignDialogDesc')}
            </p>

            {availableStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {t('routines.allStudentsHaveIt')}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {availableStudents.map((student) => (
                  <div
                    key={student.id}
                    className={`flex items-center gap-3 p-3 rounded-lg transition-colors cursor-pointer ${
                      selectedStudents.includes(student.id || '') ? 'neon-border bg-primary/10' : 'bg-muted/30 hover:bg-muted/50'
                    }`}
                    onClick={() => toggleStudent(student.id || '')}
                    data-testid={`checkbox-assign-student-${student.id}`}
                  >
                    <Checkbox checked={selectedStudents.includes(student.id || '')} onCheckedChange={() => toggleStudent(student.id || '')} />
                    <div className="flex-1">
                      <p className="font-medium">{student.firstName} {student.lastName}</p>
                      <p className="text-xs text-muted-foreground">{student.email}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedStudents.length > 0 && (
              <p className="text-sm text-primary mt-4">
                {t('routines.studentsSelectedCount', { count: selectedStudents.length })}
              </p>
            )}

            <Button
              className="w-full mt-4 neon-gradient text-black font-semibold btn-interactive"
              onClick={() => assignTarget && assignMutation.mutate({ routineId: assignTarget.id, studentIds: selectedStudents })}
              disabled={assignMutation.isPending || selectedStudents.length === 0}
              data-testid="button-confirm-assign-routine"
            >
              <Copy className="w-4 h-4 mr-2" />
              {assignMutation.isPending ? t('routines.assigning') : t('routines.assignCta', { count: selectedStudents.length })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
