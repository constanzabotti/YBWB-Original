import { useState } from "react";
import { useStudentsOverview, useStudentInvites, useCreateStudentInvite, useActivateStudentSubscription, useDeactivateStudentSubscription, useStudentPaymentHistory } from "@/hooks/use-fit-track";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageCircle, Trophy, Zap, AlertTriangle, Moon, Brain, Flame, UserPlus, Link2, Copy, Hourglass, ShieldCheck, ShieldOff, History, CreditCard } from "lucide-react";
import { Link } from "wouter";
import { StudentDetailModal } from "@/components/StudentDetailModal";
import { ROUTINE_CATEGORIES } from "@/lib/routine-categories";
import { useToast } from "@/hooks/use-toast";
import type { RoutineCategory, PaymentMethod } from "@shared/schema";
import { paymentMethods } from "@shared/schema";
import { useTranslation } from "react-i18next";

function ActivateSubscriptionDialog({ studentId, studentName }: { studentId: string; studentName: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("transfer");
  const [months, setMonths] = useState("1");
  const activate = useActivateStudentSubscription();
  const { t } = useTranslation();

  const reset = () => {
    setAmount("");
    setMethod("transfer");
    setMonths("1");
  };

  const handleActivate = () => {
    const amountNum = parseFloat(amount);
    const monthsNum = parseInt(months, 10);
    if (!amountNum || amountNum <= 0 || !monthsNum || monthsNum <= 0) return;
    activate.mutate(
      { studentId, amount: amountNum, method, months: monthsNum },
      { onSuccess: () => { setOpen(false); reset(); } }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button
          className="gap-1.5 font-semibold neon-gradient text-black"
          onClick={(e) => e.stopPropagation()}
          data-testid={`button-activate-subscription-${studentId}`}
        >
          <ShieldCheck className="w-4 h-4" /> {t('students.activateSubscription')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{t('students.activateDialogTitle', { name: studentName })}</DialogTitle>
          <DialogDescription>{t('students.activateDialogDesc')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="activate-amount">{t('students.amountLabel')}</Label>
            <Input
              id="activate-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              data-testid="input-activate-amount"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('students.methodLabel')}</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
              <SelectTrigger data-testid="select-activate-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {paymentMethods.map((m) => (
                  <SelectItem key={m} value={m}>{t(`students.paymentMethods.${m}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activate-months">{t('students.monthsLabel')}</Label>
            <Input
              id="activate-months"
              type="number"
              min="1"
              max="24"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              data-testid="input-activate-months"
            />
          </div>
          <Button
            onClick={handleActivate}
            disabled={activate.isPending || !amount || !months}
            className="w-full neon-gradient text-black font-semibold"
            data-testid="button-confirm-activate-subscription"
          >
            {activate.isPending ? t('students.activating') : t('students.confirmActivate')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PaymentHistoryDialog({ studentId, studentName }: { studentId: string; studentName: string }) {
  const [open, setOpen] = useState(false);
  const { data: history, isLoading } = useStudentPaymentHistory(open ? studentId : null);
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          onClick={(e) => e.stopPropagation()}
          data-testid={`button-payment-history-${studentId}`}
        >
          <History className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{t('students.historyDialogTitle', { name: studentName })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 py-2 max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : !history || history.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('students.noHistory')}</p>
          ) : (
            history.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30" data-testid={`payment-row-${p.id}`}>
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">${(p.amount / 100).toFixed(2)} · {p.paymentMethod ? t(`students.paymentMethods.${p.paymentMethod}`) : t('students.paymentMethods.other')}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.periodMonths} {p.periodMonths === 1 ? t('students.month') : t('students.months')} · {p.paidAt ? new Date(p.paidAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewStudentDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<RoutineCategory | "">("");
  const [notes, setNotes] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const createInvite = useCreateStudentInvite();
  const { toast } = useToast();
  const { t } = useTranslation();

  const reset = () => {
    setName("");
    setCategory("");
    setNotes("");
    setShareUrl(null);
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    createInvite.mutate(
      { name: name.trim(), category: category || null, notes: notes.trim() || null } as any,
      {
        onSuccess: (data) => setShareUrl(data.shareUrl),
      }
    );
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    toast({ title: t('students.linkCopied'), description: t('students.linkCopiedDesc') });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button className="neon-gradient text-black font-semibold gap-2 btn-interactive" data-testid="button-new-student">
          <UserPlus className="w-4 h-4" /> {t('students.newStudent')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('students.createNewStudent')}</DialogTitle>
          <DialogDescription>
            {t('students.createStudentDesc')}
          </DialogDescription>
        </DialogHeader>

        {shareUrl ? (
          <div className="space-y-4 py-2">
            <div className="rounded-xl bg-primary/10 border border-primary/30 p-4 text-center space-y-2">
              <Link2 className="w-6 h-6 text-primary mx-auto" />
              <p className="text-sm text-muted-foreground">{t('students.shareLink', { name })}</p>
              <p className="text-xs break-all bg-background/50 rounded-lg p-2" data-testid="text-share-url">{shareUrl}</p>
            </div>
            <Button onClick={copyLink} className="w-full gap-2 neon-gradient text-black font-semibold" data-testid="button-copy-share-link">
              <Copy className="w-4 h-4" /> {t('students.copyLink')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="student-name">{t('students.studentName')}</Label>
              <Input id="student-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('students.namePlaceholder')} data-testid="input-student-name" />
            </div>
            <div className="space-y-1.5">
              <Label>{t('students.trainingType')}</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as RoutineCategory)}>
                <SelectTrigger data-testid="select-student-category">
                  <SelectValue placeholder={t('students.trainingType')} />
                </SelectTrigger>
                <SelectContent>
                  {ROUTINE_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-notes">{t('students.notes')}</Label>
              <Textarea id="student-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('students.notesPlaceholder')} data-testid="input-student-notes" />
            </div>
            <Button
              onClick={handleCreate}
              disabled={!name.trim() || createInvite.isPending}
              className="w-full neon-gradient text-black font-semibold"
              data-testid="button-generate-invite"
            >
              {createInvite.isPending ? t('students.generating') : t('students.generateLink')}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PendingInvites() {
  const { data: invites } = useStudentInvites();
  const { toast } = useToast();
  const { t } = useTranslation();
  const pending = invites?.filter((i) => i.status === "pending") || [];

  if (pending.length === 0) return null;

  const copyLink = async (token: string) => {
    const url = `${window.location.origin}/?invite=${token}`;
    await navigator.clipboard.writeText(url);
    toast({ title: t('students.linkCopied') });
  };

  return (
    <Card className="glass-card border-primary/20">
      <CardContent className="py-4">
        <div className="flex items-center gap-2 mb-3">
          <Hourglass className="w-4 h-4 text-primary" />
          <h3 className="font-bold text-sm">{t('students.invites')}</h3>
        </div>
        <div className="space-y-2">
          {pending.map((invite) => (
            <div key={invite.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30" data-testid={`invite-row-${invite.id}`}>
              <div>
                <p className="font-medium text-sm">{invite.name}</p>
                <p className="text-xs text-muted-foreground">{t('students.invitePending')}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-muted-foreground">{t('students.pending')}</Badge>
                <Button size="sm" variant="outline" onClick={() => copyLink(invite.token)} className="gap-1" data-testid={`button-copy-invite-${invite.id}`}>
                  <Copy className="w-3.5 h-3.5" /> {t('students.copyLink')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Students() {
  const { data: students, isLoading } = useStudentsOverview();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const deactivateSubscription = useDeactivateStudentSubscription();
  const { t } = useTranslation();

  const alertStudents = students?.filter((s) => s.alert) || [];

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">
            <span className="neon-gradient-text">{t('students.title')}</span>
          </h1>
          <p className="text-muted-foreground">{t('students.subtitle')}</p>
        </div>
        <NewStudentDialog />
      </div>

      <PendingInvites />

      {alertStudents.length > 0 && (
        <Card className="glass-card border-primary/50 alert-critical">
          <CardContent className="py-4">
            <div className="flex items-center gap-3 mb-3">
              <AlertTriangle className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-primary">{t('alerts.critical')}</h3>
            </div>
            <div className="space-y-2">
              {alertStudents.map((student) => (
                <div
                  key={student.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-primary/10 cursor-pointer"
                  onClick={() => setSelectedStudentId(student.id)}
                  data-testid={`alert-row-${student.id}`}
                >
                  <div className="flex items-center gap-3">
                    <Flame className="w-4 h-4 text-primary" />
                    <div>
                      <p className="font-medium text-sm">
                        {student.firstName || t('roles.student')} {student.lastName || ""}
                      </p>
                      <p className="text-xs text-muted-foreground">{student.alert?.message}</p>
                    </div>
                  </div>
                  <Link href={`/chat?contact=${student.id}`} onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" className="neon-gradient text-black btn-interactive" data-testid={`button-alert-message-${student.id}`}>
                      <MessageCircle className="w-4 h-4 mr-1" /> {t('alerts.motivate')}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          students?.map((student) => {
            const hasAlert = !!student.alert;
            return (
              <Card
                key={student.id}
                onClick={() => setSelectedStudentId(student.id)}
                className={`glass-card card-hover-lift overflow-hidden cursor-pointer transition-all ${
                  hasAlert ? "ring-2 ring-primary shadow-[0_0_20px_rgba(0,245,212,0.35)]" : ""
                }`}
                data-testid={`card-student-${student.id}`}
              >
                <div className="h-16 neon-gradient opacity-80" />
                <CardContent className="-mt-10 pt-0 text-center">
                  <div className="relative inline-block">
                    <Avatar className="w-20 h-20 border-4 border-background mx-auto mb-3">
                      <AvatarImage src={student.profileImageUrl || undefined} />
                      <AvatarFallback className="text-xl bg-muted font-bold neon-gradient-text">
                        {student.firstName?.charAt(0) || student.email?.charAt(0) || "?"}
                      </AvatarFallback>
                    </Avatar>
                    {hasAlert && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center animate-pulse">
                        <AlertTriangle className="w-3 h-3 text-black" />
                      </div>
                    )}
                  </div>

                  <h3 className="font-display font-bold text-lg mb-1">
                    {student.firstName || t('roles.student')} {student.lastName || ""}
                  </h3>

                  {/* Subscription status */}
                  <div className="flex items-center justify-center mb-2">
                    {student.subscriptionActive ? (
                      <Badge className="bg-primary/15 text-primary border-primary/40 gap-1" data-testid={`badge-subscription-active-${student.id}`}>
                        <ShieldCheck className="w-3 h-3" />
                        {t('students.subscriptionActive')}
                        {student.subscriptionEndDate ? ` · ${t('students.until')} ${new Date(student.subscriptionEndDate).toLocaleDateString()}` : ""}
                      </Badge>
                    ) : student.subscriptionPaymentPending ? (
                      <Badge variant="outline" className="border-primary/60 text-primary gap-1 animate-pulse" data-testid={`badge-subscription-pending-${student.id}`}>
                        <Hourglass className="w-3 h-3" /> {t('students.subscriptionPending')}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground gap-1" data-testid={`badge-subscription-inactive-${student.id}`}>
                        <ShieldOff className="w-3 h-3" /> {t('students.subscriptionInactive')}
                      </Badge>
                    )}
                  </div>

                  {/* XP / Level progress */}
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <Trophy className="w-4 h-4 text-primary" />
                    <span className="text-primary font-bold text-sm">{t('students.level')} {student.level}</span>
                    <span className="text-muted-foreground text-xs">· {student.totalPoints} XP</span>
                  </div>
                  <Progress value={student.progressPercent} className="h-1.5 mb-4" data-testid={`progress-xp-${student.id}`} />

                  {/* Wellness snapshot */}
                  <div className="flex items-center justify-center gap-4 mb-4 text-xs">
                    <span
                      className={`flex items-center gap-1 ${
                        student.latestCheckin && student.latestCheckin.stressLevel >= 4 ? "text-primary font-bold" : "text-muted-foreground"
                      }`}
                      title={t('students.fatigue')}
                    >
                      <Brain className="w-3.5 h-3.5" /> {student.latestCheckin?.stressLevel ?? "–"}
                    </span>
                    <span
                      className={`flex items-center gap-1 ${
                        student.latestCheckin && student.latestCheckin.sleepQuality <= 2 ? "text-primary font-bold" : "text-muted-foreground"
                      }`}
                      title={t('students.sleepQuality')}
                    >
                      <Moon className="w-3.5 h-3.5" /> {student.latestCheckin?.sleepQuality ?? "–"}
                    </span>
                    <span
                      className={`flex items-center gap-1 ${
                        student.adherencePercent < 40 ? "text-primary font-bold" : "text-muted-foreground"
                      }`}
                      title={t('students.adherence')}
                    >
                      <Zap className="w-3.5 h-3.5" /> {student.adherencePercent}%
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <Link href={`/chat?contact=${student.id}`} onClick={(e) => e.stopPropagation()} className="flex-1">
                      <Button className="w-full neon-gradient text-black font-semibold btn-interactive gap-2" data-testid={`button-message-${student.id}`}>
                        <MessageCircle className="w-4 h-4" /> {t('students.sendMessage')}
                      </Button>
                    </Link>
                    {student.subscriptionActive ? (
                      <Button
                        variant="outline"
                        className="gap-1.5"
                        onClick={(e) => { e.stopPropagation(); deactivateSubscription.mutate(student.id); }}
                        disabled={deactivateSubscription.isPending}
                        data-testid={`button-deactivate-subscription-${student.id}`}
                      >
                        <ShieldOff className="w-4 h-4" />
                      </Button>
                    ) : (
                      <ActivateSubscriptionDialog
                        studentId={student.id}
                        studentName={`${student.firstName || t('roles.student')} ${student.lastName || ""}`.trim()}
                      />
                    )}
                    <PaymentHistoryDialog
                      studentId={student.id}
                      studentName={`${student.firstName || t('roles.student')} ${student.lastName || ""}`.trim()}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <StudentDetailModal studentId={selectedStudentId} onOpenChange={(open) => !open && setSelectedStudentId(null)} />
    </div>
  );
}
