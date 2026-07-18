import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-fit-track";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const TUTORIAL_STORAGE_KEY = "hasSeenTutorial";

export function TutorialGuideModal() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"trainer" | "student">("student");
  const { t } = useTranslation();

  const profileRole = profile?.role;
  useEffect(() => {
    if (!profileRole) return;
    const hasSeen = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!hasSeen) {
      setTab(profileRole === "trainer" ? "trainer" : "student");
      setOpen(true);
    }
  }, [profileRole]);

  const handleClose = () => {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
    setOpen(false);
  };

  const TRAINER_STEPS = [
    { emoji: "➕", text: t('tutorial.trainerStep1') },
    { emoji: "🏋️", text: t('tutorial.trainerStep2') },
    { emoji: "👀", text: t('tutorial.trainerStep3') },
  ];

  const STUDENT_STEPS = [
    { emoji: "📝", text: t('tutorial.studentStep1') },
    { emoji: "⚡", text: t('tutorial.studentStep2') },
    { emoji: "💬", text: t('tutorial.studentStep3') },
  ];

  const steps = tab === "trainer" ? TRAINER_STEPS : STUDENT_STEPS;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent
        className="max-w-lg w-full bg-black border-primary/30 text-neutral-100 p-0 overflow-hidden"
        data-testid="modal-tutorial-guide"
      >
        <div className="p-6 pb-4">
          <DialogHeader>
            <DialogTitle className="text-3xl font-extrabold text-center neon-gradient-text mb-1">
              {t('tutorial.title')}
            </DialogTitle>
            <DialogDescription className="text-center text-neutral-400 text-base">
              {t('tutorial.subtitle')}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Role tabs */}
        <div className="grid grid-cols-2 gap-2 mx-6 p-1.5 rounded-2xl bg-neutral-900 border border-primary/20">
          <button
            onClick={() => setTab("trainer")}
            data-testid="tab-guide-trainer"
            className={cn(
              "flex items-center justify-center gap-2 py-4 rounded-xl text-base font-bold transition-all",
              tab === "trainer"
                ? "neon-gradient text-black shadow-[0_0_20px_rgba(0,245,212,0.5)]"
                : "text-neutral-400 hover:text-primary"
            )}
          >
            <span className="text-xl">🎓</span>
            <span>{t('tutorial.trainerTab')}</span>
          </button>
          <button
            onClick={() => setTab("student")}
            data-testid="tab-guide-student"
            className={cn(
              "flex items-center justify-center gap-2 py-4 rounded-xl text-base font-bold transition-all",
              tab === "student"
                ? "neon-gradient text-black shadow-[0_0_20px_rgba(0,245,212,0.5)]"
                : "text-neutral-400 hover:text-primary"
            )}
          >
            <span className="text-xl">💪</span>
            <span>{t('tutorial.studentTab')}</span>
          </button>
        </div>

        {/* Steps */}
        <div className="space-y-3 px-6 py-5">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="flex items-center gap-4 p-4 rounded-2xl glass-card border border-primary/20"
            >
              <span className="text-4xl leading-none shrink-0">{step.emoji}</span>
              <p className="text-lg font-semibold text-white leading-snug">{step.text}</p>
            </div>
          ))}
        </div>

        {/* CTA button */}
        <div className="px-6 pb-6">
          <Button
            className="w-full py-7 text-2xl font-extrabold neon-gradient text-black shadow-[0_0_30px_rgba(0,245,212,0.5)] rounded-2xl tracking-wide"
            onClick={handleClose}
            data-testid="button-tutorial-start"
          >
            {t('tutorial.cta')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
