import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { cn } from "@/lib/utils";

// Renders nothing once the app is already installed (running standalone), and
// nothing on browsers that neither support beforeinstallprompt nor are iOS Safari
// (e.g. an in-app browser) -- there is nothing useful we could offer there.
export function InstallAppButton({ className, variant = "default" }: { className?: string; variant?: "default" | "sidebar" }) {
  const { t } = useTranslation();
  const { canPromptInstall, isIOS, isInstalled, promptInstall } = useInstallPrompt();
  const [showIOSSteps, setShowIOSSteps] = useState(false);

  if (isInstalled || (!canPromptInstall && !isIOS)) return null;

  const handleClick = () => {
    if (canPromptInstall) {
      promptInstall();
    } else if (isIOS) {
      setShowIOSSteps(true);
    }
  };

  return (
    <>
      <Button
        onClick={handleClick}
        variant={variant === "sidebar" ? "outline" : "default"}
        className={cn(
          variant === "sidebar"
            ? "w-full justify-start gap-2 text-muted-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30"
            : "gap-2 neon-gradient text-black font-semibold shadow-lg shadow-primary/25",
          className
        )}
        data-testid="button-install-app"
      >
        <Download className="w-4 h-4" />
        {t("install.cta")}
      </Button>

      <Dialog open={showIOSSteps} onOpenChange={setShowIOSSteps}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-install-ios">
          <DialogHeader>
            <DialogTitle>{t("install.iosTitle")}</DialogTitle>
            <DialogDescription>{t("install.iosSubtitle")}</DialogDescription>
          </DialogHeader>
          <ol className="space-y-4 mt-2">
            <li className="flex items-start gap-3">
              <span className="flex-none w-7 h-7 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">1</span>
              <p className="text-sm text-foreground pt-0.5">
                {t("install.iosStep1")} <Share className="w-4 h-4 inline-block mx-1 -mt-0.5 text-primary" />
              </p>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex-none w-7 h-7 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">2</span>
              <p className="text-sm text-foreground pt-0.5">
                {t("install.iosStep2")} <SquarePlus className="w-4 h-4 inline-block mx-1 -mt-0.5 text-primary" />
              </p>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex-none w-7 h-7 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">3</span>
              <p className="text-sm text-foreground pt-0.5">{t("install.iosStep3")}</p>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground italic mt-2">{t("install.iosSafariNote")}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
