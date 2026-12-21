import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  authQueryKeys,
  getCurrentAuthState,
  type AuthSessionState,
} from "@/data/auth";
import {
  listSavedListingIds,
  savedQueryKeys,
  toggleSavedListing,
} from "@/data/saved";
import {
  countPublicListings,
  getPublicListingDetail,
  listFeaturedListings,
  searchPublicListings,
  searchQueryKeys,
  type PublicListingDetail,
  type PublicListingSummary,
  type SearchFilters,
  type SearchResultsPage,
} from "@/data/search";
import { recordListingView } from "@/data/stats";
import {
  getListingValuationEstimate,
  valuationQueryKeys,
  type ValuationEstimate,
} from "@/data/valuation";

export const DEFAULT_SEARCH_PAGE_SIZE = 12;

export function getSearchErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

/**
 * Signed-out safe: fetches featured published listings from the masked public view.
 */
export function useFeaturedListings(limit = 6) {
  return useQuery<PublicListingSummary[]>({
    queryKey: [...searchQueryKeys.featured(), limit],
    queryFn: () => listFeaturedListings(limit),
  });
}

/**
 * Signed-out safe: paginated search results for Buyer Search Results (Screen 07).
 */
export function useInfiniteSearchResults(
  filters: Omit<SearchFilters, "offset">,
  pageSize = DEFAULT_SEARCH_PAGE_SIZE,
) {
  const baseFilters: Omit<SearchFilters, "offset"> = {
    ...filters,
    limit: pageSize,
  };

  return useInfiniteQuery<
    SearchResultsPage,
    unknown,
    { pages: SearchResultsPage[]; pageParams: number[] },
    readonly unknown[],
    number
  >({
    queryKey: searchQueryKeys.results(baseFilters),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      searchPublicListings({
        ...baseFilters,
        offset: pageParam,
        limit: pageSize,
      }),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore) {
        return undefined;
      }
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      return loaded;
    },
  });
}

/**
 * Signed-out safe: live count for the `Show X homes` button in Search Filters (Screen 06).
 */
export function useSearchCount(filters: SearchFilters, enabled = true) {
  return useQuery<number>({
    queryKey: searchQueryKeys.count(filters),
    queryFn: () => countPublicListings(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * Signed-out safe: full published listing detail from the masked public view (Screen 08).
 */
export function usePublicListingDetail(id: string | undefined) {
  const trimmedId = id?.trim() ?? "";

  return useQuery<PublicListingDetail>({
    queryKey: searchQueryKeys.detail(trimmedId),
    queryFn: () => getPublicListingDetail(trimmedId),
    enabled: trimmedId.length > 0,
  });
}

/**
 * Reads the current auth session via `@/data/auth` without importing across
 * feature boundaries.
 */
export function useSearchAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

/**
 * Loads the signed-in buyer's saved listing IDs for quick heart/bookmark state.
 */
export function useSavedIds(enabled = true) {
  return useQuery<string[]>({
    queryKey: savedQueryKeys.ids(),
    queryFn: listSavedListingIds,
    enabled,
  });
}

interface ToggleSavedVariables {
  listingId: string;
  shouldSave: boolean;
}

interface ToggleSavedContext {
  previousIds?: string[];
}

/**
 * Toggles a listing's saved state with optimistic ID cache update and rollback,
 * invalidating all saved queries (ids + list) on completion.
 */
export function useToggleSaved() {
  const queryClient = useQueryClient();

  return useMutation<boolean, unknown, ToggleSavedVariables, ToggleSavedContext>({
    mutationFn: ({ listingId, shouldSave }) =>
      toggleSavedListing(listingId, shouldSave),
    onMutate: async ({ listingId, shouldSave }) => {
      await queryClient.cancelQueries({ queryKey: savedQueryKeys.ids() });
      const previousIds = queryClient.getQueryData<string[]>(
        savedQueryKeys.ids(),
      );

      if (previousIds) {
        const nextIds = shouldSave
          ? previousIds.includes(listingId)
            ? previousIds
            : [listingId, ...previousIds]
          : previousIds.filter((id) => id !== listingId);
        queryClient.setQueryData<string[]>(savedQueryKeys.ids(), nextIds);
      }

      return { previousIds };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousIds !== undefined) {
        queryClient.setQueryData(savedQueryKeys.ids(), context.previousIds);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: savedQueryKeys.all });
    },
  });
}

/**
 * Records a public listing view silently so browsing never breaks on failure.
 */
export function useRecordListingView() {
  return useMutation<void, unknown, string>({
    mutationFn: (listingId) => recordListingView(listingId),
    retry: 0,
    onError: () => {
      // View tracking is best-effort and must never interrupt browsing.
    },
  });
}

/**
 * Signed-out safe: fetches the demo per-sq-ft valuation estimate computed
 * server-side over visible-price comparables in the same city and property type.
 */
export function useListingValuation(id: string | undefined) {
  const trimmedId = id?.trim() ?? "";

  return useQuery<ValuationEstimate>({
    queryKey: valuationQueryKeys.listing(trimmedId),
    queryFn: () => getListingValuationEstimate(trimmedId),
    enabled: trimmedId.length > 0,
  });
}
