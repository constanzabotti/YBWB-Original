import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { withOfflineCache } from "@/lib/offline-cache";
import { enqueueSyncItem } from "@/lib/sync-queue";
import type { 
  Profile, 
  Routine, 
  RoutineExercise, 
  Guide, 
  CreateRoutineRequest,
  ExerciseLibraryItem,
  InsertExerciseLibrary,
  BlogPost,
  InsertBlogPost,
  StudentOverview,
  StudentDetail,
  StudentInvite,
  InsertStudentInvite,
  Payment,
} from "@shared/schema";

// --- Profiles ---

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: [api.profiles.get.path, userId],
    queryFn: async () => {
      if (!userId) return null;
      return withOfflineCache(`profile:${userId}`, async () => {
        const url = buildUrl(api.profiles.get.path, { userId });
        const res = await fetch(url, { credentials: "include" });
        if (res.status === 404) return null;
        if (!res.ok) throw new Error("Failed to fetch profile");
        return api.profiles.get.responses[200].parse(await res.json());
      });
    },
    enabled: !!userId,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      userId: string;
      role: "trainer" | "student";
      bio?: string;
      goals?: string;
      stats?: { height?: number; weight?: number; age?: number; activityLevel?: string; injuries?: string };
    }) => {
      const res = await fetch(api.profiles.update.path, {
        method: api.profiles.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update profile");
      }
      return api.profiles.update.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.profiles.get.path, data.userId] });
      toast({ title: "Profile Updated", description: "Your profile has been saved successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

// --- Routines ---

export function useRoutines(filters: { role: "trainer" | "student"; userId: string; enabled?: boolean }) {
  const { role, userId, enabled } = filters;
  const isEnabled = enabled !== false && !!userId;
  return useQuery({
    // Use primitive values as queryKey parts so React Query can compare them by
    // value. Passing the whole `filters` object caused a new object reference on
    // every render, which React Query treated as a new key and triggered
    // continuous re-fetches → infinite render loop.
    queryKey: [api.routines.list.path, role, userId],
    queryFn: async () => {
      return withOfflineCache(`routines:${role}:${userId}`, async () => {
        const url = `${api.routines.list.path}?role=${role}&userId=${userId}`;
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to fetch routines");
        return api.routines.list.responses[200].parse(await res.json());
      });
    },
    enabled: isEnabled,
  });
}

export function useRoutine(id: number) {
  return useQuery({
    queryKey: [api.routines.get.path, id],
    queryFn: async () => {
      return withOfflineCache(`routine:${id}`, async () => {
        const url = buildUrl(api.routines.get.path, { id });
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to fetch routine");
        return api.routines.get.responses[200].parse(await res.json());
      });
    },
  });
}

export function useCreateRoutine() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateRoutineRequest) => {
      const res = await fetch(api.routines.create.path, {
        method: api.routines.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create routine");
      }
      return api.routines.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.routines.list.path] });
      toast({ title: "Routine Created", description: "Your new routine has been assigned." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteRoutine() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.routines.delete.path, { id });
      const res = await fetch(url, { 
        method: api.routines.delete.method, 
        credentials: "include" 
      });
      if (!res.ok) throw new Error("Failed to delete routine");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.routines.list.path] });
      toast({ title: "Routine Deleted", description: "The routine has been removed." });
    },
  });
}

// --- Guides ---

export function useGuides() {
  return useQuery({
    queryKey: [api.guides.list.path],
    queryFn: async () => {
      const res = await fetch(api.guides.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch guides");
      return api.guides.list.responses[200].parse(await res.json());
    },
  });
}

export function useGuide(slug: string) {
  return useQuery({
    queryKey: [api.guides.get.path, slug],
    queryFn: async () => {
      const url = buildUrl(api.guides.get.path, { slug });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch guide");
      return api.guides.get.responses[200].parse(await res.json());
    },
  });
}

// --- Users (Students) ---

export function useStudents() {
  return useQuery({
    queryKey: [api.users.listStudents.path],
    queryFn: async () => {
      const res = await fetch(api.users.listStudents.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch students");
      return api.users.listStudents.responses[200].parse(await res.json());
    },
  });
}

// --- Trainer: Students Control Center ---
// Both hooks poll on a short interval so the trainer's panel reflects a student's
// workout/wellness activity soon after it happens, without needing a manual refresh.

export function useStudentsOverview() {
  return useQuery<StudentOverview[]>({
    queryKey: [api.trainer.studentsOverview.path],
    queryFn: async () => {
      const res = await fetch(api.trainer.studentsOverview.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch students overview");
      return res.json();
    },
    refetchInterval: 15000,
  });
}

export function useStudentDetail(studentId: string | undefined) {
  return useQuery<StudentDetail>({
    queryKey: [api.trainer.studentDetail.path, studentId],
    queryFn: async () => {
      const url = buildUrl(api.trainer.studentDetail.path, { studentId: studentId! });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch student detail");
      return res.json();
    },
    enabled: !!studentId,
    refetchInterval: 15000,
  });
}

// --- Subscription / Paywall (hybrid manual payment link flow) ---

export function useSubscriptionInfo() {
  return useQuery<{ paymentLink: string | null; hasSubscription: boolean; paymentPending: boolean }>({
    queryKey: [api.subscription.info.path],
    queryFn: async () => {
      const res = await fetch(api.subscription.info.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch subscription info");
      return res.json();
    },
    refetchInterval: 15000,
  });
}

export function useSetTrainerPaymentLink() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (paymentLink: string | null) => {
      const res = await fetch(api.subscription.setPaymentLink.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ paymentLink }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al guardar el link de pago" }));
        throw new Error(err.message || "Error al guardar el link de pago");
      }
      return res.json() as Promise<Profile>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.profiles.get.path, data.userId] });
      toast({ title: "Link de pago guardado" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useNotifyPayment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.subscription.notifyPayment.path, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al notificar el pago" }));
        throw new Error(err.message || "Error al notificar el pago");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.subscription.info.path] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useActivateStudentSubscription() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ studentId, amount, method, months }: { studentId: string; amount: number; method: string; months: number }) => {
      const url = buildUrl(api.subscription.activateStudent.path, { studentId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount, method, months }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al activar la suscripción" }));
        throw new Error(err.message || "Error al activar la suscripción");
      }
      return res.json() as Promise<{ profile: Profile; payment: Payment }>;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.trainer.studentsOverview.path] });
      queryClient.invalidateQueries({ queryKey: [api.subscription.paymentHistory.path, variables.studentId] });
      toast({ title: "Suscripción activada" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useDeactivateStudentSubscription() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (studentId: string) => {
      const url = buildUrl(api.subscription.deactivateStudent.path, { studentId });
      const res = await fetch(url, { method: "POST", credentials: "include" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al desactivar la suscripción" }));
        throw new Error(err.message || "Error al desactivar la suscripción");
      }
      return res.json() as Promise<Profile>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.trainer.studentsOverview.path] });
      toast({ title: "Suscripción desactivada" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useStudentPaymentHistory(studentId: string | null) {
  return useQuery<Payment[]>({
    queryKey: [api.subscription.paymentHistory.path, studentId],
    queryFn: async () => {
      const url = buildUrl(api.subscription.paymentHistory.path, { studentId: studentId as string });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch payment history");
      return res.json();
    },
    enabled: !!studentId,
  });
}

// --- Student Invites (shareable "Crear Nuevo Alumno" links) ---

export function useStudentInvites() {
  return useQuery<StudentInvite[]>({
    queryKey: [api.trainer.listInvites.path],
    queryFn: async () => {
      const res = await fetch(api.trainer.listInvites.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch invites");
      return res.json();
    },
    refetchInterval: 15000,
  });
}

export function useCreateStudentInvite() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertStudentInvite) => {
      const res = await fetch(api.trainer.createInvite.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al crear alumno" }));
        throw new Error(err.message || "Error al crear alumno");
      }
      return res.json() as Promise<{ invite: StudentInvite; shareUrl: string }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.trainer.listInvites.path] });
    },
    onError: (err: Error) => {
      toast({ title: "No se pudo crear el alumno", description: err.message, variant: "destructive" });
    },
  });
}

export function useSetStudentRewards() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ studentId, rewardsText }: { studentId: string; rewardsText: string | null }) => {
      const url = buildUrl(api.trainer.setStudentRewards.path, { studentId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rewardsText }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Errore nel salvataggio dei premi" }));
        throw new Error(err.message || "Errore nel salvataggio dei premi");
      }
      return res.json();
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: [api.trainer.studentDetail.path, vars.studentId] });
      toast({ title: "Premi salvati" });
    },
    onError: (err: Error) => {
      toast({ title: "Errore", description: err.message, variant: "destructive" });
    },
  });
}

export function useAdjustStudentPoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ studentId, points, description }: { studentId: string; points: number; description?: string }) => {
      const url = buildUrl(api.trainer.adjustPoints.path, { studentId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ points, description }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "No se pudo ajustar los puntos" }));
        throw new Error(err.message || "No se pudo ajustar los puntos");
      }
      return res.json();
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: [api.trainer.studentDetail.path, vars.studentId] });
      queryClient.invalidateQueries({ queryKey: [api.trainer.studentsOverview.path] });
      toast({ title: vars.points > 0 ? "Puntos agregados" : "Puntos ajustados" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useClaimInvite() {
  return useMutation({
    mutationFn: async (params: string | { token: string; username?: string; password?: string }) => {
      const { token, username, password } = typeof params === "string" ? { token: params, username: undefined, password: undefined } : params;
      const url = buildUrl(api.invites.claim.path, { token });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Error al aceptar la invitación" }));
        throw new Error(err.message || "Error al aceptar la invitación");
      }
      return res.json();
    },
  });
}

export function useChangePassword() {
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: { currentPassword?: string; newPassword: string }) => {
      const res = await fetch(api.auth.changePassword.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "No se pudo actualizar la contraseña" }));
        throw new Error(err.message || "No se pudo actualizar la contraseña");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Contraseña actualizada" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

// --- Exercise Library ---

export function useExercisesLibrary() {
  return useQuery<ExerciseLibraryItem[]>({
    queryKey: [api.exercisesLibrary.list.path],
    queryFn: async () => {
      try {
        const res = await fetch(api.exercisesLibrary.list.path, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to fetch exercise library");
        const data = await res.json();
        // Defensive: never let a malformed/non-array response crash consumers that .map() this list.
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error("Failed to load exercise library, falling back to empty list:", error);
        return [];
      }
    },
  });
}

export function useCreateExerciseLibraryItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertExerciseLibrary) => {
      const res = await fetch(api.exercisesLibrary.create.path, {
        method: api.exercisesLibrary.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create exercise");
      }
      return res.json() as Promise<ExerciseLibraryItem>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.exercisesLibrary.list.path] });
      toast({ title: "Ejercicio agregado", description: "El ejercicio ya está disponible en la biblioteca." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

// --- Blog ---

export type BlogPostWithMeta = BlogPost & { likeCount: number; saveCount: number; likedByMe: boolean; savedByMe: boolean };

export function useBlogPosts() {
  return useQuery<BlogPostWithMeta[]>({
    queryKey: [api.blog.list.path],
    queryFn: async () => {
      const res = await fetch(api.blog.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch blog posts");
      return res.json();
    },
  });
}

export function useCreateBlogPost() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: Pick<InsertBlogPost, "title" | "content">) => {
      const res = await fetch(api.blog.create.path, {
        method: api.blog.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to publish post");
      }
      return res.json() as Promise<BlogPost>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.blog.list.path] });
      toast({ title: "Publicado", description: "Tu artículo ya está visible en el feed." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useToggleBlogLike() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: number) => {
      const url = buildUrl(api.blog.toggleLike.path, { id: postId });
      const res = await fetch(url, { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error("Failed to like post");
      return res.json() as Promise<{ liked: boolean; likeCount: number }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.blog.list.path] });
    },
  });
}

export function useToggleBlogSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: number) => {
      const url = buildUrl(api.blog.toggleSave.path, { id: postId });
      const res = await fetch(url, { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error("Failed to save post");
      return res.json() as Promise<{ saved: boolean; saveCount: number }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.blog.list.path] });
    },
  });
}
