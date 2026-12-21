import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  authQueryKeys,
  getCurrentAuthState,
  resendVerificationEmail,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  submitAgentApplication,
  subscribeToAuthChanges,
  updateMyDisplayName,
  type AgentApplication,
  type AuthSessionState,
  type Profile,
  type UserRole,
} from "@/data/auth";

export type RoleHomeRoute = "/(buyer)" | "/(agent)" | "/(owner)" | "/(admin)";

export function getRoleHomeRoute(role: UserRole | null | undefined): RoleHomeRoute {
  switch (role) {
    case "agent":
      return "/(agent)";
    case "owner":
      return "/(owner)";
    case "admin":
      return "/(admin)";
    case "buyer":
    default:
      return "/(buyer)";
  }
}

export function getAuthErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

const SIGNED_OUT_STATE: AuthSessionState = {
  userId: null,
  email: null,
  isEmailVerified: false,
  profile: null,
  agentApplication: null,
};

export function useAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

/**
 * Mount once inside QueryClientProvider so Supabase auth events keep the
 * session query cache synchronized across route groups.
 */
export function useAuthSubscription() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(() => {
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.all });
    });
    return unsubscribe;
  }, [queryClient]);
}

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation<AuthSessionState, unknown, { email: string; password: string }>({
    mutationFn: ({ email, password }) => signInWithEmail(email, password),
    onSuccess: (state) => {
      queryClient.setQueryData(authQueryKeys.session(), state);
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.all });
    },
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();

  return useMutation<
    { state: AuthSessionState; needsEmailVerification: boolean },
    unknown,
    { email: string; password: string; displayName: string }
  >({
    mutationFn: (input) => signUpWithEmail(input),
    onSuccess: ({ state }) => {
      queryClient.setQueryData(authQueryKeys.session(), state);
    },
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, void>({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.setQueryData(authQueryKeys.session(), SIGNED_OUT_STATE);
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.all });
    },
  });
}

export function useResendVerification() {
  return useMutation<void, unknown, string>({
    mutationFn: (email) => resendVerificationEmail(email),
  });
}

export function useUpdateDisplayName() {
  const queryClient = useQueryClient();

  return useMutation<Profile, unknown, string>({
    mutationFn: (displayName) => updateMyDisplayName(displayName),
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData<AuthSessionState | undefined>(
        authQueryKeys.session(),
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            profile: updatedProfile,
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.session() });
    },
  });
}

export function useSubmitAgentApplication() {
  const queryClient = useQueryClient();

  return useMutation<
    AgentApplication,
    unknown,
    { agencyName: string; city: string; reraNumber?: string }
  >({
    mutationFn: (input) => submitAgentApplication(input),
    onSuccess: (application) => {
      queryClient.setQueryData<AuthSessionState | undefined>(
        authQueryKeys.session(),
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            agentApplication: application,
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.session() });
    },
  });
}
