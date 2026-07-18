import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { code: "en", flag: "🇺🇸" },
  { code: "es", flag: "🇪🇸" },
  { code: "it", flag: "🇮🇹" },
  { code: "fr", flag: "🇫🇷" },
] as const;

// Lets a user pick their own language instead of relying on the browser's
// (or auto-translate's) guess. Choice is persisted by i18next-browser-languagedetector
// (localStorage), so it sticks across sessions and works offline.
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = LANGUAGES.find((l) => l.code === i18n.language) ?? LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
          data-testid="button-language-switcher"
        >
          <Globe className="w-4 h-4" />
          <span>{current.flag} {t(`language.${current.code}`)}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {LANGUAGES.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => i18n.changeLanguage(lang.code)}
            className={cn("gap-2 cursor-pointer", i18n.language === lang.code && "bg-primary/10 text-primary")}
            data-testid={`option-language-${lang.code}`}
          >
            <span>{lang.flag}</span>
            <span>{t(`language.${lang.code}`)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
