import { memo, useEffect, useRef } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useClaimInvite } from "@/hooks/use-fit-track";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { Navigation } from "@/components/Navigation";
import { OnboardingModal } from "@/components/OnboardingModal";
import { HealthOnboardingModal } from "@/components/HealthOnboardingModal";
import { TutorialGuideModal } from "@/components/TutorialGuideModal";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import NotFound from "@/pages/not-found";

// Pages
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Routines from "@/pages/Routines";
import RoutineDetail from "@/pages/RoutineDetail";
import Guides from "@/pages/Guides";
import GuideDetail from "@/pages/GuideDetail";
import Students from "@/pages/Students";
import Chat from "@/pages/Chat";
import Payments from "@/pages/Payments";
import Wellness from "@/pages/Wellness";
import Rewards from "@/pages/Rewards";
import Profile from "@/pages/Profile";
import Templates from "@/pages/Templates";
import Blog from "@/pages/Blog";

const LoadingScreen = memo(function LoadingScreen() {
  const { t } = useTranslation();
  return (
    <div className="h-screen flex items-center justify-center bg-black animate-in fade-in duration-300">
      <div className="flex flex-col items-center gap-3">
        <div className="h-12 w-12 rounded-full border-4 border-t-emerald-400 border-r-transparent border-b-emerald-400 border-l-transparent animate-spin"></div>
        <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">{t('app.loading')}</span>
      </div>
    </div>
  );
});

// If the user arrived via a student invite link (?invite=TOKEN), claim it once they're
// logged in: links their real account to the invite (role=student), then cleans the URL
// so the student lands in their own dashboard instead of any trainer surface.
function InviteClaimHandler() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t } = useTranslation();
  const claimInvite = useClaimInvite();
  const claimedRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("invite");
    if (!token || claimedRef.current) return;
    claimedRef.current = true;

    claimInvite.mutate(token, {
      onSuccess: () => {
        toast({ title: t('onboarding.inviteActivatedTitle'), description: t('onboarding.inviteActivatedDesc') });
        window.history.replaceState({}, "", window.location.pathname);
        navigate("/dashboard");
      },
      onError: (err: Error) => {
        toast({ title: t('onboarding.inviteErrorTitle'), description: err.message, variant: "destructive" });
        window.history.replaceState({}, "", window.location.pathname);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }
  
  if (!user) {
    return <Redirect to="/" />;
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 antialiased lg:pl-[280px]">
      <Navigation />
      <OnboardingModal />
      <HealthOnboardingModal />
      <TutorialGuideModal />
      <InviteClaimHandler />
      <OfflineIndicator />
      <main className="p-4 sm:p-6 lg:p-10 pt-24 lg:pt-10 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 easy-out">
        <Component />
      </main>
    </div>
  );
}

function Router() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;

  return (
    <Switch>
      <Route path="/">
        {user ? <Redirect to={`/dashboard${window.location.search}`} /> : <Landing />}
      </Route>

      <Route path="/login">
        {user ? <Redirect to="/dashboard" /> : <Login />}
      </Route>
      
      <Route path="/dashboard">
        <ProtectedRoute component={Dashboard} />
      </Route>
      
      <Route path="/routines">
        <ProtectedRoute component={Routines} />
      </Route>

      <Route path="/routines/:id">
        <ProtectedRoute component={RoutineDetail} />
      </Route>

      <Route path="/guides">
        <ProtectedRoute component={Guides} />
      </Route>

      <Route path="/guides/:slug">
        <ProtectedRoute component={GuideDetail} />
      </Route>

      <Route path="/blog">
        <ProtectedRoute component={Blog} />
      </Route>

      <Route path="/students">
        <ProtectedRoute component={Students} />
      </Route>

      <Route path="/chat">
        <ProtectedRoute component={Chat} />
      </Route>

      <Route path="/payments">
        <ProtectedRoute component={Payments} />
      </Route>

      <Route path="/wellness">
        <ProtectedRoute component={Wellness} />
      </Route>

      <Route path="/rewards">
        <ProtectedRoute component={Rewards} />
      </Route>

      <Route path="/profile">
        <ProtectedRoute component={Profile} />
      </Route>

      <Route path="/templates">
        <ProtectedRoute component={Templates} />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
