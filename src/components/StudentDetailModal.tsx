import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useStudentDetail, useSetStudentRewards, useAdjustStudentPoints } from "@/hooks/use-fit-track";
import { getWellnessAlert } from "@shared/schema";
import { Trophy, Moon, Brain, Zap, CheckCircle2, Circle, AlertTriangle, BarChart3, HeartPulse, Gift, Target, Save, Plus, Minus } from "lucide-react";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export function StudentDetailModal({
  studentId,
  onOpenChange,
}: {
  studentId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: detail, isLoading } = useStudentDetail(studentId || undefined);
  const setRewards = useSetStudentRewards();
  const adjustPoints = useAdjustStudentPoints();
  const [rewardsDraft, setRewardsDraft] = useState("");
  const [pointsAmount, setPointsAmount] = useState("");
  const [pointsReason, setPointsReason] = useState("");
  const { t } = useTranslation();

  useEffect(() => {
    setRewardsDraft(detail?.profile.rewardsText || "");
  }, [detail?.profile.rewardsText, studentId]);

  const rewardsDirty = rewardsDraft !== (detail?.profile.rewardsText || "");

  const applyPointsAdjustment = (delta: number) => {
    if (!studentId || delta === 0) return;
    adjustPoints.mutate(
      { studentId, points: delta, description: pointsReason.trim() || undefined },
      { onSuccess: () => { setPointsAmount(""); setPointsReason(""); } },
    );
  };

  const handleCustomAdjustment = (sign: 1 | -1) => {
    const parsed = parseInt(pointsAmount, 10);
    if (!parsed || parsed <= 0) return;
    applyPointsAdjustment(sign * parsed);
  };

  return (
    <Dialog open={!!studentId} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto glass-card">
        {isLoading || !detail ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-center gap-4">
                <Avatar className="w-14 h-14 border-2 border-primary/40">
                  <AvatarImage src={detail.profile.profileImageUrl || undefined} />
                  <AvatarFallback className="text-lg font-bold neon-gradient-text bg-muted">
                    {detail.profile.firstName?.charAt(0) || detail.profile.email?.charAt(0) || "?"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <DialogTitle className="text-xl font-display">
                    {detail.profile.firstName || t('roles.student')} {detail.profile.lastName || ""}
                  </DialogTitle>
                  <DialogDescription>{detail.profile.email}</DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {/* Health profile */}
            <div className="rounded-xl bg-muted/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground uppercase tracking-wider">
                <HeartPulse className="w-4 h-4 text-primary" /> {t('studentDetail.healthProfile')}
              </div>
              {!detail.profile.stats?.weight && !detail.profile.stats?.height && !detail.profile.goals && !detail.profile.stats?.injuries ? (
                <p className="text-sm text-muted-foreground" data-testid="text-no-health-profile">
                  {t('studentDetail.noHealthProfile')}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">{t('studentDetail.weight')}</p>
                    <p className="font-semibold" data-testid="text-detail-weight">{detail.profile.stats?.weight ? `${detail.profile.stats.weight} kg` : "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('studentDetail.height')}</p>
                    <p className="font-semibold" data-testid="text-detail-height">{detail.profile.stats?.height ? `${detail.profile.stats.height} cm` : "—"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><Target className="w-3 h-3" /> {t('studentDetail.goal')}</p>
                    <p className="font-semibold" data-testid="text-detail-goal">{detail.profile.goals || "—"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">{t('studentDetail.injuries')}</p>
                    <p className="font-semibold" data-testid="text-detail-injuries">{detail.profile.stats?.injuries || "—"}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Trainer-authored rewards */}
            <div className="rounded-xl bg-muted/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground uppercase tracking-wider">
                <Gift className="w-4 h-4 text-primary" /> {t('studentDetail.rewardsSection')}
              </div>
              <Textarea
                value={rewardsDraft}
                onChange={(e) => setRewardsDraft(e.target.value)}
                placeholder={t('studentDetail.rewardsPlaceholder')}
                className="min-h-24"
                data-testid="textarea-student-rewards"
              />
              <Button
                size="sm"
                className="neon-gradient text-black font-bold"
                disabled={!rewardsDirty || setRewards.isPending}
                onClick={() => studentId && setRewards.mutate({ studentId, rewardsText: rewardsDraft.trim() || null })}
                data-testid="button-save-student-rewards"
              >
                <Save className="w-4 h-4 mr-1.5" /> {setRewards.isPending ? t('app.loading') : t('studentDetail.saveRewards')}
              </Button>
            </div>

            {/* Manual points adjustment */}
            <div className="rounded-xl bg-muted/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground uppercase tracking-wider">
                <Trophy className="w-4 h-4 text-primary" /> {t('studentDetail.pointsSection')}
              </div>
              <div className="flex flex-wrap gap-2">
                {[10, 25, 50, 100].map((amount) => (
                  <Button
                    key={`add-${amount}`}
                    size="sm"
                    variant="outline"
                    className="text-primary border-primary/40 hover:bg-primary/10"
                    disabled={adjustPoints.isPending}
                    onClick={() => applyPointsAdjustment(amount)}
                    data-testid={`button-add-points-${amount}`}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> {amount}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive border-destructive/40 hover:bg-destructive/10"
                  disabled={adjustPoints.isPending || detail.points.totalPoints <= 0}
                  onClick={() => applyPointsAdjustment(-10)}
                  data-testid="button-remove-points-10"
                >
                  <Minus className="w-3.5 h-3.5 mr-1" /> 10
                </Button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="number"
                  min={1}
                  placeholder={t('studentDetail.pointsCustomPlaceholder')}
                  value={pointsAmount}
                  onChange={(e) => setPointsAmount(e.target.value)}
                  className="sm:w-28"
                  data-testid="input-points-custom"
                />
                <Input
                  placeholder={t('studentDetail.pointsReasonPlaceholder')}
                  value={pointsReason}
                  onChange={(e) => setPointsReason(e.target.value)}
                  className="flex-1"
                  data-testid="input-points-reason"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="neon-gradient text-black font-bold"
                    disabled={!pointsAmount || adjustPoints.isPending}
                    onClick={() => handleCustomAdjustment(1)}
                    data-testid="button-apply-add-points"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/40 hover:bg-destructive/10"
                    disabled={!pointsAmount || adjustPoints.isPending}
                    onClick={() => handleCustomAdjustment(-1)}
                    data-testid="button-apply-remove-points"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* XP / Level summary */}
            <div className="rounded-xl bg-muted/30 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold">
                  <Trophy className="w-4 h-4 text-primary" />
                  {t('studentDetail.adherence')} {detail.level}
                </div>
                <span className="text-sm text-primary font-semibold" data-testid="text-detail-total-points">
                  {detail.points.totalPoints} XP
                </span>
              </div>
              <Progress value={detail.progressPercent} className="h-3" />
              <p className="text-xs text-muted-foreground">
                {detail.progressPercent}% · {detail.points.workoutsCompleted} {t('rewards.workoutsCompleted')} · {detail.points.checkinsCompleted} {t('rewards.checkinsCompleted')}
              </p>
            </div>

            {/* Weekly points chart */}
            <div className="rounded-xl bg-muted/30 p-4">
              <div className="flex items-center gap-2 mb-3 text-sm font-bold text-muted-foreground uppercase tracking-wider">
                <BarChart3 className="w-4 h-4 text-primary" /> {t('rewards.history')}
              </div>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={detail.weeklyPoints}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="weekLabel" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ background: "#0d0d0d", border: "1px solid hsl(var(--primary) / 0.4)", borderRadius: 8 }}
                      labelStyle={{ color: "#fff" }}
                    />
                    <Bar dataKey="points" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Routines */}
            <div className="rounded-xl bg-muted/30 p-4">
              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">
                {t('studentDetail.routines')}
              </h4>
              {detail.routines.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('studentDetail.noRoutines')}</p>
              ) : (
                <div className="space-y-2">
                  {detail.routines.map((routine) => (
                    <div
                      key={routine.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-background/40"
                      data-testid={`routine-status-${routine.id}`}
                    >
                      <div className="flex items-center gap-2">
                        {routine.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-sm">{routine.title}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={routine.completed ? "text-primary border-primary/50" : "text-muted-foreground"}
                      >
                        {routine.completed ? t('payments.paid') : t('students.pending')}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Wellness history */}
            <div className="rounded-xl bg-muted/30 p-4">
              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">
                {t('studentDetail.wellnessHistory')}
              </h4>
              {detail.wellnessHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('studentDetail.noWellnessHistory')}</p>
              ) : (
                <div className="space-y-2">
                  {detail.wellnessHistory.slice(0, 10).map((checkin) => {
                    const alert = getWellnessAlert(checkin);
                    return (
                      <div
                        key={checkin.id}
                        className={`flex items-center justify-between p-2.5 rounded-lg bg-background/40 ${alert ? "ring-1 ring-primary/60" : ""}`}
                      >
                        <span className="text-xs text-muted-foreground w-24 shrink-0">
                          {new Date(checkin.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                        </span>
                        <div className="flex items-center gap-3 text-sm">
                          <span className="flex items-center gap-1" title={t('studentDetail.sleepQuality')}>
                            <Moon className="w-3.5 h-3.5" /> {checkin.sleepQuality}
                          </span>
                          <span className="flex items-center gap-1" title={t('studentDetail.fatigue')}>
                            <Brain className="w-3.5 h-3.5" /> {checkin.stressLevel}
                          </span>
                          <span className="flex items-center gap-1" title={t('studentDetail.energy')}>
                            <Zap className="w-3.5 h-3.5" /> {checkin.energyLevel}
                          </span>
                        </div>
                        {alert ? (
                          <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                            <AlertTriangle className="w-3.5 h-3.5" /> {t('studentDetail.alert')}
                          </span>
                        ) : (
                          <Badge variant="outline" className="text-[10px] uppercase text-muted-foreground">
                            {checkin.recommendedIntensity}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
