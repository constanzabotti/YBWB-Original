import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { Dumbbell, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { WHITE_LABEL_CONFIG } from "@/config/theme";

export default function Login() {
  const [, navigate] = useLocation();
  const { login, isLoggingIn, activate, isActivating } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [mode, setMode] = useState<"login" | "activate">("login");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [email, setEmail] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login({ username, password });
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: t('login.error'), description: err.message, variant: "destructive" });
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await activate({ email, username: newUsername, password: newPassword });
      toast({ title: t('login.activateSuccess') });
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: t('login.error'), description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center px-4 py-12 text-neutral-100">
      <Link href="/" className="absolute top-6 left-6">
        <Button variant="ghost" size="icon" data-testid="button-back-landing">
          <ArrowLeft className="w-5 h-5" />
        </Button>
      </Link>

      <div className="flex items-center gap-3 mb-8">
        {WHITE_LABEL_CONFIG.isWhiteLabelActive ? (
          <img src={WHITE_LABEL_CONFIG.logoUrl} alt={WHITE_LABEL_CONFIG.brandName} className="w-10 h-10 rounded-full object-cover border-2 border-primary bg-black" />
        ) : (
          <div className="neon-gradient p-2 rounded-xl neon-glow">
            <Dumbbell className="w-6 h-6 text-black" />
          </div>
        )}
        <span className="font-display font-bold text-xl tracking-tight neon-gradient-text">{WHITE_LABEL_CONFIG.brandName}</span>
      </div>

      <div className="w-full max-w-sm bg-neutral-950/60 border border-neutral-900 rounded-2xl p-6 sm:p-8">
        <div className="flex mb-6 rounded-xl bg-neutral-900/60 p-1">
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${mode === "login" ? "neon-gradient text-black" : "text-neutral-400"}`}
            onClick={() => setMode("login")}
            data-testid="tab-login"
          >
            {t('login.signInTab')}
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${mode === "activate" ? "neon-gradient text-black" : "text-neutral-400"}`}
            onClick={() => setMode("activate")}
            data-testid="tab-activate"
          >
            {t('login.activateTab')}
          </button>
        </div>

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">{t('login.username')}</Label>
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required data-testid="input-login-username" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t('login.password')}</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required data-testid="input-login-password" />
            </div>
            <Button type="submit" className="w-full neon-gradient text-black font-extrabold" disabled={isLoggingIn} data-testid="button-submit-login">
              {isLoggingIn ? t('login.loading') : t('login.signInCta')}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleActivate} className="space-y-4">
            <p className="text-xs text-neutral-500 leading-relaxed">{t('login.activateDesc')}</p>
            <div className="space-y-2">
              <Label htmlFor="email">{t('login.email')}</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="input-activate-email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-username">{t('login.chooseUsername')}</Label>
              <Input id="new-username" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required data-testid="input-activate-username" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">{t('login.choosePassword')}</Label>
              <Input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required data-testid="input-activate-password" />
            </div>
            <Button type="submit" className="w-full neon-gradient text-black font-extrabold" disabled={isActivating} data-testid="button-submit-activate">
              {isActivating ? t('login.loading') : t('login.activateCta')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
