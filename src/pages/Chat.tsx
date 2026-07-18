import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-fit-track";
import { api, buildUrl } from "@shared/routes";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, User as UserIcon, Loader2, MessageSquare, ArrowLeft } from "lucide-react";
import { type Message, type User } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useSearch } from "wouter";
import { useTranslation } from "react-i18next";

export default function ChatPage() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const preselectedId = searchParams.get("contact");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(preselectedId);
  const [messageText, setMessageText] = useState("");
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t, i18n } = useTranslation();

  const { data: students, isLoading: loadingStudents } = useQuery<User[]>({
    queryKey: [api.users.listStudents.path],
    enabled: profile?.role === "trainer",
  });

  // Students only ever have one trainer to talk to — there's no "other students" contact
  // list for them. We still fetch via the trainers list (in case of multi-trainer setups),
  // but auto-select the trainer immediately so the student lands straight in the
  // conversation instead of picking from a list with a single entry.
  const { data: trainers, isLoading: loadingTrainers } = useQuery<User[]>({
    queryKey: ["/api/users/trainers"],
    enabled: profile?.role === "student",
  });

  const isStudent = profile?.role === "student";
  const myTrainer = trainers?.[0];

  useEffect(() => {
    if (isStudent && myTrainer && !selectedUserId) {
      setSelectedUserId(myTrainer.id);
    }
  }, [isStudent, myTrainer, selectedUserId]);

  const activeOtherUserId = selectedUserId;

  const { data: messages, isLoading: loadingMessages } = useQuery<Message[]>({
    queryKey: [buildUrl(api.messages.list.path, { otherUserId: activeOtherUserId || "" })],
    enabled: !!activeOtherUserId,
    refetchInterval: 3000, // Poll every 3 seconds
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!activeOtherUserId || !user) return;
      return apiRequest("POST", api.messages.send.path, {
        senderId: user.id,
        receiverId: activeOtherUserId,
        content,
      });
    },
    onSuccess: () => {
      setMessageText("");
      queryClient.invalidateQueries({ queryKey: [buildUrl(api.messages.list.path, { otherUserId: activeOtherUserId || "" })] });
    },
    onError: (error: any) => {
      toast({
        title: t('app.error'),
        description: error.message || t('chat.sendError', { defaultValue: 'Could not send the message' }),
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(messageText);
  };

  const contacts = profile?.role === "trainer" ? students : trainers;
  const isLoadingContacts = profile?.role === "trainer" ? loadingStudents : loadingTrainers;

  const selectedContact = contacts?.find((c) => c.id === selectedUserId);

  const getInitials = (u: User) => {
    const f = u.firstName?.[0] ?? "";
    const l = u.lastName?.[0] ?? "";
    return (f + l).toUpperCase() || "?";
  };

  const getRoleLabel = (u: User) =>
    (u as any).role === "trainer" ? t('roles.trainer') : t('roles.student');

  // Students talk to exactly one person (their trainer) — a contact list would just be a
  // single, pointless entry. Trainers still get the full multi-student contact list.
  const showContactSidebar = !isStudent;

  // On phones there's only room for one pane at a time, WhatsApp-style: show the contact
  // list OR the open conversation, never both squeezed side by side (that's what was
  // clipping avatars into slivers). From `md` up there's room for a real two-pane layout —
  // a narrower, readable contact rail plus a much wider chat area.
  const showListPane = showContactSidebar && !selectedUserId; // mobile: list only when nothing's open
  const showChatPane = !showContactSidebar || !!selectedUserId; // mobile: chat only once something's open

  return (
    <div className="flex h-full overflow-hidden" style={{ background: "#0a0a0a" }}>
      {/* ── Sidebar (trainer view only) ── */}
      {showContactSidebar && (
        <div
          className={`${showListPane ? "flex" : "hidden"} md:flex flex-col border-r border-white/10 w-full md:w-[220px] md:min-w-[220px] lg:w-[260px] lg:min-w-[260px]`}
          style={{ background: "#111111" }}
        >
          {/* Sidebar header */}
          <div className="px-4 md:px-4 py-4 border-b border-white/10">
            <h2 className="font-display font-bold text-xl neon-gradient-text">{t('chat.title')}</h2>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-2 space-y-1">
              {isLoadingContacts ? (
                <div className="flex justify-center p-6">
                  <Loader2 className="animate-spin text-emerald-400 h-6 w-6" />
                </div>
              ) : contacts && contacts.length > 0 ? (
                contacts.map((contact) => {
                  const isActive = selectedUserId === contact.id;
                  return (
                    <button
                      key={contact.id}
                      onClick={() => setSelectedUserId(contact.id)}
                      className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all text-left ${
                        isActive
                          ? "bg-emerald-500/20 border border-emerald-500/40"
                          : "hover:bg-white/5 border border-transparent"
                      }`}
                    >
                      <Avatar className="h-11 w-11 shrink-0 border-2 border-white/10">
                        <AvatarImage src={contact.profileImageUrl || undefined} />
                        <AvatarFallback className="bg-emerald-900/60 text-emerald-300 font-bold text-sm">
                          {getInitials(contact)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="overflow-hidden flex-1 min-w-0">
                        <div
                          className={`font-semibold truncate text-sm ${
                            isActive ? "text-emerald-300" : "text-white/90"
                          }`}
                        >
                          {contact.firstName} {contact.lastName}
                        </div>
                        <div className="text-xs truncate text-white/40 mt-0.5">
                          {getRoleLabel(contact)}
                        </div>
                      </div>
                      {isActive && (
                        <span className="shrink-0 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </button>
                  );
                })
              ) : (
                <p className="text-center text-white/40 text-sm py-8 px-4">
                  {t('chat.noContacts')}
                </p>
              )}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* ── Main chat area — wide, gets almost all the space ── */}
      <div className={`${showChatPane ? "flex" : "hidden"} md:flex flex-1 flex-col min-w-0`} style={{ background: "#0d0d0d" }}>
        {activeOtherUserId && selectedContact ? (
          <>
            {/* Chat header */}
            <div
              className="flex items-center gap-3 px-4 md:px-6 py-4 border-b border-white/10 shrink-0"
              style={{ background: "#111111" }}
            >
              {/* Back to contact list — mobile only, since there's no room for both panes */}
              {showContactSidebar && (
                <button
                  onClick={() => setSelectedUserId(null)}
                  className="md:hidden shrink-0 h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 text-white/70"
                  data-testid="button-chat-back"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <Avatar className="h-12 w-12 border-2 border-emerald-500/40">
                <AvatarImage src={selectedContact.profileImageUrl || undefined} />
                <AvatarFallback className="bg-emerald-900/60 text-emerald-300 font-bold text-base">
                  {getInitials(selectedContact)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-white/95 leading-tight truncate text-lg">
                  {selectedContact.firstName} {selectedContact.lastName}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="text-sm text-emerald-400 font-medium">{t('chat.online')}</span>
                </div>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 px-6 py-6" viewportRef={scrollRef}>
              {loadingMessages ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="animate-spin text-emerald-400 h-6 w-6" />
                </div>
              ) : (
                <div className="space-y-3.5 flex flex-col">
                  {messages && messages.length > 0 ? (
                    messages.map((msg) => {
                      const isMe = msg.senderId === user?.id;
                      const time = new Date(msg.createdAt!).toLocaleTimeString(i18n.language, {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          {/* Avatar for other person */}
                          {!isMe && (
                            <Avatar className="h-9 w-9 mr-2.5 mt-auto mb-1 shrink-0 border border-white/10">
                              <AvatarImage src={selectedContact.profileImageUrl || undefined} />
                              <AvatarFallback className="bg-emerald-900/60 text-emerald-300 text-sm font-bold">
                                {getInitials(selectedContact)}
                              </AvatarFallback>
                            </Avatar>
                          )}

                          <div
                            className={`
                              relative max-w-[72%] px-5 py-3.5 shadow-lg
                              ${isMe
                                ? "rounded-3xl rounded-tr-md text-white"
                                : "rounded-3xl rounded-tl-md text-white/90 border border-emerald-500/20"
                              }
                            `}
                            style={
                              isMe
                                ? {
                                    background:
                                      "linear-gradient(135deg, #065f46 0%, #0f766e 100%)",
                                  }
                                : { background: "#1e1e1e" }
                            }
                          >
                            <p className="text-base leading-relaxed whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>
                            <span
                              className={`text-xs block mt-1.5 ${
                                isMe ? "text-emerald-200/70 text-right" : "text-white/40 text-right"
                              }`}
                            >
                              {time}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex flex-col items-center justify-center py-16 text-white/30 text-sm">
                      <MessageSquare className="h-10 w-10 mb-3 opacity-30" />
                      <p>{t('chat.noMessagesYet')}</p>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            {/* Input bar */}
            <div
              className="px-5 py-4 border-t border-white/10 shrink-0"
              style={{ background: "#111111" }}
            >
              <form onSubmit={handleSend} className="flex items-center gap-3">
                <Input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={t('chat.typeMessage')}
                  className="flex-1 rounded-full border border-white/15 bg-white/5 text-white text-base placeholder:text-white/30 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500/50 px-6 py-3 h-14"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={sendMessageMutation.isPending || !messageText.trim()}
                  className="shrink-0 h-14 w-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/25 disabled:opacity-40 transition-all"
                >
                  {sendMessageMutation.isPending ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <Send className="h-6 w-6" />
                  )}
                </Button>
              </form>
            </div>
          </>
        ) : isStudent && loadingTrainers ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="animate-spin text-emerald-400 h-7 w-7" />
          </div>
        ) : isStudent && !myTrainer ? (
          /* Student with no trainer assigned yet */
          <div className="flex-1 flex flex-col items-center justify-center text-white/30 p-8 text-center">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
              style={{ background: "#1a1a1a", border: "1px solid rgba(16,185,129,0.2)" }}
            >
              <MessageSquare className="w-9 h-9 text-emerald-500/50" />
            </div>
            <h3 className="text-xl font-display font-bold text-white/80 mb-2">
              {t('chat.noTrainerTitle')}
            </h3>
            <p className="max-w-xs text-sm leading-relaxed">
              {t('chat.noTrainerDesc')}
            </p>
          </div>
        ) : (
          /* Empty state — only reachable for trainers before picking a student */
          <div className="flex-1 flex flex-col items-center justify-center text-white/30 p-8 text-center">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
              style={{ background: "#1a1a1a", border: "1px solid rgba(16,185,129,0.2)" }}
            >
              <MessageSquare className="w-9 h-9 text-emerald-500/50" />
            </div>
            <h3 className="text-xl font-display font-bold text-white/80 mb-2">
              {t('chat.yourConversations')}
            </h3>
            <p className="max-w-xs text-sm leading-relaxed">
              {t('chat.selectStudentPrompt')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
