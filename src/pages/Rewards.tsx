import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-fit-track";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Gift, Trophy, BookOpen, Dumbbell, Star, ArrowLeft, Sparkles, Flame } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import type { StudentPoints, PointTransaction } from "@shared/schema";
import { useTranslation } from "react-i18next";
import { SubscriptionPaywall } from "@/components/SubscriptionPaywall";

function ProgressRing({ progress, size = 120, strokeWidth = 8, children }: { progress: number; size?: number; strokeWidth?: number; children?: React.ReactNode }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="progress-ring" width={size} height={size}>
        <circle className="stroke-muted" fill="transparent" strokeWidth={strokeWidth} r={radius} cx={size / 2} cy={size / 2} />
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
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export default function Rewards() {
  return (
    <SubscriptionPaywall>
      <RewardsContent />
    </SubscriptionPaywall>
  );
}

function RewardsContent() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const { t } = useTranslation();

  const { data: points, isLoading } = useQuery<StudentPoints>({
    queryKey: ['/api/points'],
  });

  const { data: transactions } = useQuery<PointTransaction[]>({
    queryKey: ['/api/points/transactions'],
  });

  const totalPoints = points?.totalPoints || 0;
  const rewardsText = profile?.rewardsText?.trim();
  const hasCustomRewards = !!rewardsText;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/dashboard">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold neon-gradient-text">{t('rewards.yourProgress')}</h1>
          <p className="text-muted-foreground text-sm">{t('rewards.subtitle')}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="glass-card overflow-hidden">
          <CardContent className="py-8 flex flex-col items-center">
            <ProgressRing progress={100} size={180} strokeWidth={12}>
              <div className="text-center">
                <p className="text-4xl font-bold neon-gradient-text animate-streak">{totalPoints}</p>
                <p className="text-xs text-muted-foreground uppercase">{t('rewards.pts')}</p>
              </div>
            </ProgressRing>
          </CardContent>
        </Card>

        <Card className="glass-card overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-wider text-muted-foreground">
              <Flame className="w-4 h-4 text-primary" /> {t('rewards.stats')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-primary" />
                <span className="text-sm">{t('rewards.workoutsCompleted')}</span>
              </div>
              <span className="font-bold text-primary">{points?.workoutsCompleted || 0}</span>
            </div>
            <div className="flex justify-between items-center p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-primary" />
                <span className="text-sm">{t('rewards.checkinsCompleted')}</span>
              </div>
              <span className="font-bold text-primary">{points?.checkinsCompleted || 0}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {hasCustomRewards && (
        <Card className="glass-card overflow-hidden neon-border" data-testid="card-custom-rewards">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-primary animate-float" />
              {t('rewards.customRewardsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl bg-primary/10 border border-primary/30 p-5">
              <p className="whitespace-pre-line text-sm leading-relaxed" data-testid="text-rewards-content">
                {rewardsText}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="glass-card overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-wider text-muted-foreground">
            <Sparkles className="w-4 h-4 text-primary" /> {t('rewards.earnPoints')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-4 rounded-lg bg-muted/30">
              <div className="w-10 h-10 rounded-lg neon-gradient flex items-center justify-center">
                <Dumbbell className="w-5 h-5 text-black" />
              </div>
              <div>
                <p className="font-medium">{t('rewards.completeWorkout')}</p>
                <p className="text-sm text-primary font-bold">{t('rewards.workoutPointsValue')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg bg-muted/30">
              <div className="w-10 h-10 rounded-lg neon-gradient flex items-center justify-center">
                <Star className="w-5 h-5 text-black" />
              </div>
              <div>
                <p className="font-medium">{t('rewards.dailyCheckin')}</p>
                <p className="text-sm text-primary font-bold">{t('rewards.checkinPointsValue')}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {transactions && transactions.length > 0 && (
        <Card className="glass-card overflow-hidden">
          <CardHeader>
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">{t('rewards.history')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {transactions.slice(0, 20).map((tx: any) => (
                <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/20">
                  <div>
                    <p className="text-sm">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(tx.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span className={`font-bold ${tx.points > 0 ? 'text-primary' : 'text-destructive'}`}>
                    {tx.points > 0 ? '+' : ''}{tx.points}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <footer className="text-center text-xs text-muted-foreground pt-4 border-t border-border/30">
        {t('app.copyright')}
      </footer>
    </div>
  );
}
