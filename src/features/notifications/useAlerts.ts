import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  alertsQueryKeys,
  checkSavedSearchAlerts,
  countUnreadNotifications,
  createSavedSearch,
  deleteSavedSearch,
  listMyNotifications,
  listMySavedSearches,
  markAllNotificationsRead,
  markNotificationRead,
  toggleSavedSearch,
  type AppNotification,
  type CreateSavedSearchInput,
  type SavedSearch,
} from "@/data/alerts";
import {
  authQueryKeys,
  getCurrentAuthState,
  type AuthSessionState,
} from "@/data/auth";

export function getAlertsErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

/**
 * Reads the current auth session via `@/data/auth` without importing across
 * feature boundaries.
 */
export function useAlertsAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

export function useSavedSearches(enabled = true) {
  return useQuery<SavedSearch[]>({
    queryKey: alertsQueryKeys.savedSearches(),
    queryFn: listMySavedSearches,
    enabled,
  });
}

export function useCreateSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation<SavedSearch, unknown, CreateSavedSearchInput>({
    mutationFn: (input) => createSavedSearch(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.savedSearches(),
      });
    },
  });
}

interface ToggleSavedSearchVariables {
  id: string;
  isActive: boolean;
}

interface ToggleSavedSearchContext {
  previous?: SavedSearch[];
}

export function useToggleSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation<
    SavedSearch,
    unknown,
    ToggleSavedSearchVariables,
    ToggleSavedSearchContext
  >({
    mutationFn: ({ id, isActive }) => toggleSavedSearch(id, isActive),
    onMutate: async ({ id, isActive }) => {
      await queryClient.cancelQueries({
        queryKey: alertsQueryKeys.savedSearches(),
      });
      const previous = queryClient.getQueryData<SavedSearch[]>(
        alertsQueryKeys.savedSearches(),
      );
      if (previous) {
        queryClient.setQueryData<SavedSearch[]>(
          alertsQueryKeys.savedSearches(),
          previous.map((item) =>
            item.id === id ? { ...item, isActive } : item,
          ),
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          alertsQueryKeys.savedSearches(),
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.savedSearches(),
      });
    },
  });
}

export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, string>({
    mutationFn: (id) => deleteSavedSearch(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.savedSearches(),
      });
    },
  });
}

export function useCheckSavedSearchAlerts() {
  const queryClient = useQueryClient();

  return useMutation<number, unknown, void>({
    mutationFn: () => checkSavedSearchAlerts(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.all,
      });
    },
  });
}

export function useNotifications(enabled = true) {
  return useQuery<AppNotification[]>({
    queryKey: alertsQueryKeys.notifications(),
    queryFn: listMyNotifications,
    enabled,
  });
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery<number>({
    queryKey: alertsQueryKeys.unreadCount(),
    queryFn: countUnreadNotifications,
    enabled,
  });
}

interface MarkReadContext {
  previous?: AppNotification[];
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, string, MarkReadContext>({
    mutationFn: (id) => markNotificationRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({
        queryKey: alertsQueryKeys.notifications(),
      });
      const previous = queryClient.getQueryData<AppNotification[]>(
        alertsQueryKeys.notifications(),
      );
      if (previous) {
        queryClient.setQueryData<AppNotification[]>(
          alertsQueryKeys.notifications(),
          previous.map((item) =>
            item.id === id ? { ...item, isRead: true } : item,
          ),
        );
      }
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          alertsQueryKeys.notifications(),
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.notifications(),
      });
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.unreadCount(),
      });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, void, MarkReadContext>({
    mutationFn: () => markAllNotificationsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({
        queryKey: alertsQueryKeys.notifications(),
      });
      const previous = queryClient.getQueryData<AppNotification[]>(
        alertsQueryKeys.notifications(),
      );
      if (previous) {
        queryClient.setQueryData<AppNotification[]>(
          alertsQueryKeys.notifications(),
          previous.map((item) => ({ ...item, isRead: true })),
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          alertsQueryKeys.notifications(),
          context.previous,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.notifications(),
      });
      void queryClient.invalidateQueries({
        queryKey: alertsQueryKeys.unreadCount(),
      });
    },
  });
}
