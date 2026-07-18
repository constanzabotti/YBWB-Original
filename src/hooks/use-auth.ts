import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";
import { api } from "@shared/routes";

async function fetchUser(): Promise<User | null> {
  const response = await fetch("/api/auth/user", {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

async function postJson(path: string, body?: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Algo salió mal" }));
    throw new Error(err.message || "Algo salió mal");
  }
  return res.json();
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const loginMutation = useMutation({
    mutationFn: (creds: { username: string; password: string }) => postJson(api.auth.login.path, creds),
    onSuccess: (dbUser) => {
      queryClient.setQueryData(["/api/auth/user"], dbUser);
    },
  });

  const activateMutation = useMutation({
    mutationFn: (data: { email: string; username: string; password: string }) => postJson(api.auth.activate.path, data),
    onSuccess: (dbUser) => {
      queryClient.setQueryData(["/api/auth/user"], dbUser);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => postJson(api.auth.logout.path),
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
      queryClient.clear();
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error as Error | null,
    activate: activateMutation.mutateAsync,
    isActivating: activateMutation.isPending,
    activateError: activateMutation.error as Error | null,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
