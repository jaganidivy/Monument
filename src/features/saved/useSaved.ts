import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  authQueryKeys,
  getCurrentAuthState,
  type AuthSessionState,
} from "@/data/auth";
import {
  listSavedListings,
  savedQueryKeys,
  toggleSavedListing,
  type SavedListingItem,
} from "@/data/saved";

export function getSavedErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

/**
 * Reads the current auth session via `@/data/auth` without importing across
 * feature boundaries.
 */
export function useSavedAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

/**
 * Loads the signed-in buyer's saved homes from the masked public view (Screen 25).
 */
export function useSavedListings(enabled = true) {
  return useQuery<SavedListingItem[]>({
    queryKey: savedQueryKeys.list(),
    queryFn: listSavedListings,
    enabled,
  });
}

interface RemoveSavedContext {
  previousList?: SavedListingItem[];
  previousIds?: string[];
}

/**
 * Removes a listing from saved homes with optimistic cache update and rollback.
 */
export function useRemoveSavedListing() {
  const queryClient = useQueryClient();

  return useMutation<boolean, unknown, string, RemoveSavedContext>({
    mutationFn: (listingId) => toggleSavedListing(listingId, false),
    onMutate: async (listingId) => {
      await queryClient.cancelQueries({ queryKey: savedQueryKeys.all });

      const previousList = queryClient.getQueryData<SavedListingItem[]>(
        savedQueryKeys.list(),
      );
      const previousIds = queryClient.getQueryData<string[]>(
        savedQueryKeys.ids(),
      );

      if (previousList) {
        queryClient.setQueryData<SavedListingItem[]>(
          savedQueryKeys.list(),
          previousList.filter((item) => item.listingId !== listingId),
        );
      }

      if (previousIds) {
        queryClient.setQueryData<string[]>(
          savedQueryKeys.ids(),
          previousIds.filter((id) => id !== listingId),
        );
      }

      return { previousList, previousIds };
    },
    onError: (_err, _listingId, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(savedQueryKeys.list(), context.previousList);
      }
      if (context?.previousIds !== undefined) {
        queryClient.setQueryData(savedQueryKeys.ids(), context.previousIds);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: savedQueryKeys.all });
    },
  });
}
