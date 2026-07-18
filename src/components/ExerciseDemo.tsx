import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PlayCircle } from "lucide-react";
import { ExerciseFigure } from "@/components/ExerciseFigure";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { MuscleGroup } from "@shared/schema";

function isImageUrl(url: string): boolean {
  return /\.(gif|png|jpe?g|webp)(\?.*)?$/i.test(url);
}

/**
 * Lightweight, dependency-free visual demo for an exercise.
 * - Real animated GIF (or other static image) demo URLs render natively as <img>,
 *   which loops GIFs automatically with zero extra code and never needs a play button.
 * - A true video URL (mp4/webm/etc.) renders a link-out "watch" button instead.
 * - If there's no URL at all, or the image/video fails to load, we always fall back
 *   to the in-house animated SVG so the screen is never blank or broken.
 */
export function ExerciseDemo({
  muscleGroup,
  videoUrl,
  size = "sm",
}: {
  muscleGroup: MuscleGroup;
  videoUrl?: string | null;
  size?: "sm" | "lg";
}) {
  const { t } = useTranslation();
  const [mediaFailed, setMediaFailed] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const dim = size === "lg" ? "w-full h-40" : "w-14 h-14";
  const iconDim = size === "lg" ? "w-16 h-16" : "w-7 h-7";

  if (videoUrl && !mediaFailed) {
    if (isImageUrl(videoUrl)) {
      return (
        <>
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            className={`${dim} rounded-xl bg-black border border-primary/30 flex items-center justify-center shrink-0 overflow-hidden cursor-zoom-in hover:border-primary/60 transition-colors`}
            data-testid="button-exercise-demo-fullscreen"
            aria-label={t('exercises.openFullscreenDemo', { muscleGroup })}
          >
            <img
              src={videoUrl}
              alt={t('exercises.demoOf', { muscleGroup })}
              className="w-full h-full object-contain"
              loading="lazy"
              data-testid="img-exercise-demo"
              onError={() => setMediaFailed(true)}
            />
          </button>

          <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
            <DialogContent className="max-w-3xl w-[95vw] bg-black border-primary/30 p-2 sm:p-4">
              <DialogTitle className="sr-only">{t('exercises.exerciseDemo')}</DialogTitle>
              <img
                src={videoUrl}
                alt={t('exercises.demoOf', { muscleGroup })}
                className="w-full max-h-[80vh] object-contain rounded-lg"
                data-testid="img-exercise-demo-fullscreen"
              />
            </DialogContent>
          </Dialog>
        </>
      );
    }

    return (
      <a
        href={videoUrl}
        target="_blank"
        rel="noreferrer"
        className={`${dim} rounded-xl bg-black/60 border border-primary/30 flex flex-col items-center justify-center gap-1 text-primary hover:bg-black/80 transition-colors shrink-0`}
        data-testid="link-exercise-video"
      >
        <PlayCircle className={iconDim} />
        {size === "lg" && <span className="text-xs text-muted-foreground px-2 text-center truncate w-full">{t('exercises.watchDemoVideo')}</span>}
      </a>
    );
  }

  return (
    <div className={`${dim} rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 overflow-hidden`}>
      <ExerciseFigure muscleGroup={muscleGroup} size={size} />
    </div>
  );
}
