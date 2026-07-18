import { useOnlineStatus } from "@/hooks/use-online-status";
import { WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * Subtle, elegant "Offline Mode" pill. Only ever visible when the device has actually
 * lost connectivity — invisible the rest of the time so it never distracts.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { t } = useTranslation();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 rounded-full border border-primary/20 bg-black/80 backdrop-blur px-4 py-1.5 text-xs font-medium text-neutral-400 shadow-lg"
      data-testid="indicator-offline"
    >
      <WifiOff className="w-3.5 h-3.5 text-primary/70" />
      {t('offline.mode')}
    </div>
  );
}
