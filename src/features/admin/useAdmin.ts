import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  adminQueryKeys,
  approveAgent,
  getAdminAgentById,
  getAdminListingById,
  getAdminOverviewTotals,
  listPendingAgents,
  listPendingListings,
  rejectAgent,
  reviewListing,
  type AdminAgentReviewItem,
  type AdminListingReviewItem,
  type AdminOverviewTotals,
} from "@/data/admin";

export type ListingReviewDecision = Parameters<typeof reviewListing>[1];

export function getAdminErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatReviewDate(isoString: string, includeYear = false): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const day = date.getDate();
  const month = SHORT_MONTHS[date.getMonth()] ?? "";
  if (!includeYear) {
    return `${day} ${month}`;
  }
  return `${day} ${month} ${date.getFullYear()}`;
}

export function useAdminOverviewTotals() {
  return useQuery<AdminOverviewTotals>({
    queryKey: adminQueryKeys.totals(),
    queryFn: getAdminOverviewTotals,
  });
}

export function usePendingAgents() {
  return useQuery<AdminAgentReviewItem[]>({
    queryKey: adminQueryKeys.pendingAgents(),
    queryFn: listPendingAgents,
  });
}

export function useAdminAgent(id: string | undefined) {
  return useQuery<AdminAgentReviewItem>({
    queryKey: adminQueryKeys.agentDetail(id ?? ""),
    queryFn: () => getAdminAgentById(id as string),
    enabled: Boolean(id),
  });
}

export function useApproveAgent() {
  const queryClient = useQueryClient();

  return useMutation<
    unknown,
    unknown,
    { agentProfileId: string; note?: string }
  >({
    mutationFn: ({ agentProfileId, note }) =>
      approveAgent(agentProfileId, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    },
  });
}

export function useRejectAgent() {
  const queryClient = useQueryClient();

  return useMutation<
    unknown,
    unknown,
    { agentProfileId: string; note?: string }
  >({
    mutationFn: ({ agentProfileId, note }) => rejectAgent(agentProfileId, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    },
  });
}

export function usePendingListings() {
  return useQuery<AdminListingReviewItem[]>({
    queryKey: adminQueryKeys.pendingListings(),
    queryFn: listPendingListings,
  });
}

export function useAdminListing(id: string | undefined) {
  return useQuery<AdminListingReviewItem>({
    queryKey: adminQueryKeys.listingDetail(id ?? ""),
    queryFn: () => getAdminListingById(id as string),
    enabled: Boolean(id),
  });
}

export function useReviewListing() {
  const queryClient = useQueryClient();

  return useMutation<
    unknown,
    unknown,
    { listingId: string; decision: ListingReviewDecision; note?: string }
  >({
    mutationFn: ({ listingId, decision, note }) =>
      reviewListing(listingId, decision, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    },
  });
}
