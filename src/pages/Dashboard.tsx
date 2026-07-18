import { useAuth } from "@/hooks/use-auth";
import { useProfile, useRoutines } from "@/hooks/use-fit-track";
import { CreateRoutineModal } from "@/components/CreateRoutineModal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dumbbell, Users, ArrowRight, BookOpen, Moon, Brain, Zap, Trophy, Gift, TrendingUp, CheckCircle2, Crown, AlertTriangle, Clock, MessageCircle } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { StudentAlert } from "@shared/schema";
import { WHITE_LABEL_CONFIG } from "@/config/theme";
import { useTranslation } from "react-i18next";

function ProgressRing({ progress, size = 120, strokeWidth = 8, children }: { progress: number; size?: number; strokeWidth?: number; children?: React.ReactNode }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="progress-ring" width={size} height={size}>
        <circle
          className="stroke-muted"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className="stroke-primary"
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          r={radius}
          cx={size / 2}
          cy={size / 2}
          style={{ filter: 'drop-shadow(0 0 6px rgba(0, 245, 212, 0.5))' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}

function WellnessIndicator({ label, icon: Icon, value, max = 5 }: { label: string; icon: React.ElementType; value: number; max?: number }) {
  const percentage = (value / max) * 100;
  return (
    <div className="flex flex-col items-center gap-2">
      <ProgressRing progress={percentage} size={60} strokeWidth={4}>
        <Icon className="w-5 h-5 text-primary" />
      </ProgressRing>
      <span className="text-xs text-muted-foreground uppercase tracking-wide">{label}</span>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const { t } = useTranslation();
  const [showFlash, setShowFlash] = useState(false);

  const { data: points } = useQuery<{ totalPoints: number; workoutsCompleted: number; checkinsCompleted: number }>({
    queryKey: ['/api/points'],
    enabled: !!profile && profile.role === 'student',
  });

  const { data: todayCheckin } = useQuery<Record<string, unknown>>({
    queryKey: ['/api/wellness/today'],
    enabled: !!profile && profile.role === 'student',
  });

  const { data: leaderboard } = useQuery<{ rank: number; points: number; studentId: string }[]>({
    queryKey: ['/api/leaderboard'],
    enabled: !!profile && profile.role === 'student',
  });

  const { data: alerts } = useQuery<StudentAlert[]>({
    queryKey: ['/api/trainer/alerts'],
    enabled: !!profile && profile.role === 'trainer',
  });

  const { data: routines } = useRoutines({
    role: profile?.role || 'student',
    userId: user?.id || '',
  });

  const effectiveProfile = profile;
  const effectivePoints = points;
  const effectiveRoutines = routines;

  const REWARDS = [
    { points: 100, name: t('rewards.tier1.title'), icon: BookOpen },
    { points: 300, name: t('rewards.tier2.title'), icon: Dumbbell },
    { points: 680, name: t('rewards.tier3.title'), icon: Trophy },
  ];

  const nextReward = REWARDS.find(r => (effectivePoints?.totalPoints || 0) < r.points);
  const progressToNextReward = nextReward
    ? Math.min(((effectivePoints?.totalPoints || 0) / nextReward.points) * 100, 100)
    : 100;

  const isTrainer: boolean = effectiveProfile?.role === 'trainer';
  const trainerAlerts: StudentAlert[] = Array.isArray(alerts) ? (alerts as StudentAlert[]) : [];
  const showAlerts: boolean = isTrainer && trainerAlerts.length > 0;

  if (!effectiveProfile) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold neon-gradient-text">
            {isTrainer ? t('dashboard.welcomeTrainer') : t('dashboard.welcome')}, {user?.firstName || user?.email?.split('@')[0]}!
          </h1>
          <p className="text-muted-foreground text-sm">
            {isTrainer ? t('dashboard.myStudents') : t('dashboard.todaySession')}
          </p>
        </div>
        {isTrainer && <CreateRoutineModal />}
      </div>

      {/* Trainer: Critical Alerts */}
      {showAlerts ? (
        <Card className="glass-card border-destructive/50 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-destructive text-sm uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" /> {t('alerts.critical')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {trainerAlerts.map((alert) => (
                <div key={alert.studentId} className="flex items-center justify-between p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-destructive/20 flex items-center justify-center">
                      {alert.alertType === 'high_stress' ? <Brain className="w-4 h-4 text-destructive" /> : <Clock className="w-4 h-4 text-destructive" />}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{alert.studentName}</p>
                      <p className="text-xs text-muted-foreground">
                        {alert.alertType === 'high_stress'
                          ? `${t('alerts.highStress')} ${alert.stressLevel}/5`
                          : t('alerts.inactive')}
                      </p>
                    </div>
                  </div>
                  <Link href={`/chat?contact=${alert.studentId}`}>
                    <Button size="sm" variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/10" data-testid={`button-motivate-${alert.studentId}`}>
                      <MessageCircle className="w-3 h-3 mr-1" /> {t('alerts.motivate')}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Student: Progress Overview */}
      {!isTrainer && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass-card overflow-hidden col-span-2 md:col-span-1">
            <CardContent className="pt-6 pb-4 flex flex-col items-center">
              <ProgressRing progress={progressToNextReward} size={80} strokeWidth={6}>
                <Trophy className="w-6 h-6 text-primary" />
              </ProgressRing>
              <p className="text-xs text-muted-foreground uppercase mt-2">{t('dashboard.totalPoints')}</p>
              <p className="text-xl font-bold text-primary animate-streak">{effectivePoints?.totalPoints || 0}</p>
            </CardContent>
          </Card>

          <Card className="glass-card overflow-hidden">
            <CardContent className="pt-6 pb-4 text-center">
              <TrendingUp className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-2xl font-bold">{effectivePoints?.workoutsCompleted || 0}</p>
              <p className="text-xs text-muted-foreground">{t('rewards.workoutsCompleted')}</p>
            </CardContent>
          </Card>

          <Card className="glass-card overflow-hidden">
            <CardContent className="pt-6 pb-4 text-center">
              <Crown className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-2xl font-bold">{(leaderboard?.[0]?.rank) || '—'}</p>
              <p className="text-xs text-muted-foreground">{t('leaderboard.title')}</p>
            </CardContent>
          </Card>

          <Card className="glass-card overflow-hidden">
            <CardContent className="pt-6 pb-4 text-center">
              <CheckCircle2 className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-2xl font-bold">{effectivePoints?.checkinsCompleted || 0}</p>
              <p className="text-xs text-muted-foreground">{t('rewards.checkinsCompleted')}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Student: Wellness Snapshot */}
      {!isTrainer && todayCheckin && (
        <Card className="glass-card overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" /> {t('wellness.title')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-around">
              <WellnessIndicator label={t('wellness.sleep')} icon={Moon} value={(todayCheckin as any).sleepQuality} />
              <WellnessIndicator label={t('wellness.stress')} icon={Brain} value={(todayCheckin as any).stressLevel} />
              <WellnessIndicator label={t('wellness.energy')} icon={Zap} value={(todayCheckin as any).energyLevel} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cards grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Routines */}
        <Card className="glass-card overflow-hidden group card-hover-lift">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 font-display text-lg">
              <Dumbbell className="w-5 h-5 text-primary" /> {isTrainer ? t('dashboard.manageRoutines') : t('dashboard.myRoutines')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              {effectiveRoutines?.length || 0} {t('routines.exercises')}
            </p>
            <Link href="/routines">
              <Button className="w-full justify-between neon-gradient text-black font-semibold" data-testid="link-routines">
                {t('dashboard.viewAllRoutines')} <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Students (trainer) or Earn reward (student) */}
        {isTrainer ? (
          <Card className="glass-card overflow-hidden group card-hover-lift">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <Users className="w-5 h-5 text-primary" /> {t('dashboard.myStudents')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">{t('dashboard.manageStudents')}</p>
              <Link href="/students">
                <Button className="w-full justify-between neon-gradient text-black font-semibold" data-testid="link-students">
                  {t('dashboard.manageStudents')} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card className="glass-card overflow-hidden col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Gift className="w-4 h-4 text-primary" /> {t('dashboard.earnYourReward')}
              </CardTitle>
            </CardHeader>
            <CardContent className="py-4">
              <div className="flex items-center justify-center mb-4">
                <div className="relative">
                  <Gift className="w-16 h-16 text-primary animate-float" style={{ filter: 'drop-shadow(0 0 10px rgba(0, 245, 212, 0.4))' }} />
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full animate-pulse" />
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t('rewards.pts')}:</span>
                  <span className="font-bold text-primary animate-streak">{effectivePoints?.totalPoints || 0} pts</span>
                </div>
                {nextReward && (
                  <>
                    <div className={`h-2 bg-muted rounded-full overflow-hidden ${(nextReward.points - (effectivePoints?.totalPoints || 0)) <= 50 ? 'progress-urgent' : ''}`}>
                      <div
                        className="h-full neon-gradient transition-all duration-500"
                        style={{ width: `${progressToNextReward}%` }}
                      />
                    </div>
                    <p className={`text-xs text-center ${(nextReward.points - (effectivePoints?.totalPoints || 0)) <= 50 ? 'text-primary font-bold animate-neon-pulse' : 'text-muted-foreground'}`}>
                      {(nextReward.points - (effectivePoints?.totalPoints || 0)) <= 50 ? `${t('dashboard.almostThere')} ` : ''}{nextReward.points - (effectivePoints?.totalPoints || 0)} {t('dashboard.ptsFor')} {nextReward.name}
                    </p>
                  </>
                )}
              </div>
              <div className="mt-4 space-y-2">
                {REWARDS.map((reward) => {
                  const unlocked = (effectivePoints?.totalPoints || 0) >= reward.points;
                  return (
                    <div key={reward.points} className={`flex items-center gap-2 p-2 rounded-lg ${unlocked ? 'bg-primary/10 neon-border' : 'bg-muted/30'}`}>
                      <reward.icon className={`w-4 h-4 ${unlocked ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span className={`text-xs flex-1 ${unlocked ? 'text-primary' : 'text-muted-foreground'}`}>{reward.name}</span>
                      <span className="text-xs text-muted-foreground">{reward.points} pts</span>
                      {unlocked && <CheckCircle2 className="w-4 h-4 text-primary animate-checkmark" />}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Guides */}
        {!isTrainer && (
          <Card className="glass-card overflow-hidden group card-hover-lift">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <BookOpen className="w-5 h-5 text-primary" /> {t('dashboard.educationalGuides')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                {t('dashboard.exploreMore')}
              </p>
              <Link href="/guides">
                <Button className="w-full justify-between neon-gradient text-black font-semibold" data-testid="link-guides">
                  {t('dashboard.exploreGuides')} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        <Card className="glass-card overflow-hidden group card-hover-lift">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 font-display text-lg">
              <Trophy className="w-5 h-5 text-primary" /> {isTrainer ? t('dashboard.paymentsRewards') : t('dashboard.rewardsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              {isTrainer ? t('dashboard.manageSubscriptions') : t('dashboard.redeemPoints')}
            </p>
            <Link href={isTrainer ? "/payments" : "/rewards"}>
              <Button className="w-full justify-between neon-gradient text-black font-semibold" data-testid="link-rewards">
                {isTrainer ? t('dashboard.viewPayments') : t('dashboard.viewRewards')} <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="neon-border rounded-2xl p-6 text-center bg-primary/5">
        <blockquote className="font-display text-xl md:text-2xl font-bold">
          <span className="neon-gradient-text">"{WHITE_LABEL_CONFIG.brandName.toUpperCase()}"</span>
        </blockquote>
        <p className="text-muted-foreground mt-2 text-sm">{t('dashboard.motivationQuote')}</p>
      </div>

      <footer className="text-center text-xs text-muted-foreground pt-4 border-t border-border/30">
        {t('app.copyright')}
      </footer>
    </div>
  );
}
