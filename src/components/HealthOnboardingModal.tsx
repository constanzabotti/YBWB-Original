import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useProfile, useUpdateProfile } from "@/hooks/use-fit-track";
import { HeartPulse } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export function HealthOnboardingModal() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useProfile(user?.id);
  const updateProfile = useUpdateProfile();
  const { t } = useTranslation();

  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [goal, setGoal] = useState("");
  const [injuries, setInjuries] = useState("");

  const needsHealthProfile =
    !isLoading &&
    !!profile &&
    profile.role === "student" &&
    (!profile.stats?.weight || !profile.stats?.height || !profile.goals || !profile.stats?.injuries);

  if (!needsHealthProfile) return null;

  const canSubmit = weight.trim() && height.trim() && goal.trim() && injuries.trim();

  const handleSubmit = () => {
    if (!user || !canSubmit) return;
    updateProfile.mutate({
      userId: user.id,
      role: "student",
      goals: goal.trim(),
      stats: {
        ...(profile?.stats || {}),
        weight: Number(weight),
        height: Number(height),
        injuries: injuries.trim(),
      },
    });
  };

  return (
    <Dialog open>
      <DialogContent
        className="sm:max-w-md"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        hideClose
      >
        <DialogHeader>
          <div className="mx-auto w-12 h-12 rounded-full neon-gradient flex items-center justify-center mb-2">
            <HeartPulse className="w-6 h-6 text-black" />
          </div>
          <DialogTitle className="text-xl font-display text-center">{t('health.profileTitle')}</DialogTitle>
          <DialogDescription className="text-center">
            {t('health.profileDesc')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="health-weight">{t('health.weight')} *</Label>
              <Input
                id="health-weight"
                type="number"
                inputMode="decimal"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="65"
                data-testid="input-health-weight"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="health-height">{t('health.height')} *</Label>
              <Input
                id="health-height"
                type="number"
                inputMode="decimal"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="170"
                data-testid="input-health-height"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="health-goal">{t('health.goal')} *</Label>
            <Input
              id="health-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder={t('health.goalPlaceholder')}
              data-testid="input-health-goal"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="health-injuries">{t('health.injuries')} *</Label>
            <Textarea
              id="health-injuries"
              value={injuries}
              onChange={(e) => setInjuries(e.target.value)}
              placeholder={t('health.injuriesPlaceholder')}
              data-testid="input-health-injuries"
            />
          </div>

          <Button
            className="w-full neon-gradient text-black font-bold"
            size="lg"
            disabled={!canSubmit || updateProfile.isPending}
            onClick={handleSubmit}
            data-testid="button-submit-health-onboarding"
          >
            {updateProfile.isPending ? t('health.saving') : t('health.startJourney')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
