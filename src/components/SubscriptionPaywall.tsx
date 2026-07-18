import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile, useSubscriptionInfo, useNotifyPayment } from "@/hooks/use-fit-track";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, ExternalLink, CheckCircle2, Hourglass, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

// Gates its children behind an active subscription. Trainers always pass through. Students
// without an active subscription see the "Abbonati Ora" / "Ho già pagato" Paywall instead.
export function SubscriptionPaywall({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile(user?.id);
  const { data: subInfo, isLoading: subLoading } = useSubscriptionInfo();
  const notifyPayment = useNotifyPayment();
  const { t } = useTranslation();
  const [justNotified, setJustNotified] = useState(false);

  if (profileLoading || subLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Trainers are never gated.
  if (profile?.role !== "student") {
    return <>{children}</>;
  }

  if (subInfo?.hasSubscription) {
    return <>{children}</>;
  }

  const paymentPending = !!subInfo?.paymentPending || justNotified;
  const paymentLink = subInfo?.paymentLink || null;

  const handleSubscribe = () => {
    if (!paymentLink) return;
    window.open(paymentLink, "_blank", "noopener,noreferrer");
  };

  const handleAlreadyPaid = () => {
    setJustNotified(true);
    notifyPayment.mutate();
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh] py-10">
      <Card className="glass-card neon-border max-w-md w-full overflow-hidden">
        <div className="h-16 neon-gradient opacity-80 flex items-center justify-center">
          <Lock className="w-7 h-7 text-black" />
        </div>
        <CardContent className="pt-6 text-center space-y-5">
          <div>
            <h2 className="text-xl font-display font-bold neon-gradient-text">{t('paywall.title')}</h2>
            <p className="text-sm text-muted-foreground mt-2">{t('paywall.description')}</p>
          </div>

          {paymentPending ? (
            <div className="rounded-xl bg-primary/10 border border-primary/30 p-4 space-y-2" data-testid="paywall-pending-state">
              <Hourglass className="w-6 h-6 text-primary mx-auto animate-pulse" />
              <p className="text-sm font-medium">{t('paywall.pendingTitle')}</p>
              <p className="text-xs text-muted-foreground">{t('paywall.pendingDesc')}</p>
            </div>
          ) : (
            <>
              <Button
                className="w-full neon-gradient text-black font-bold gap-2 btn-interactive"
                onClick={handleSubscribe}
                disabled={!paymentLink}
                data-testid="button-subscribe-now"
              >
                <Sparkles className="w-4 h-4" /> {t('paywall.subscribeCta')} <ExternalLink className="w-4 h-4" />
              </Button>
              {!paymentLink && (
                <p className="text-xs text-muted-foreground">{t('paywall.noLinkConfigured')}</p>
              )}
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={handleAlreadyPaid}
                disabled={notifyPayment.isPending}
                data-testid="button-already-paid"
              >
                <CheckCircle2 className="w-4 h-4" />
                {notifyPayment.isPending ? t('app.loading') : t('paywall.alreadyPaidCta')}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
