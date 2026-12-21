import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  authQueryKeys,
  getCurrentAuthState,
  type AuthSessionState,
} from "@/data/auth";
import {
  inquiriesQueryKeys,
  listMyInquiries,
  submitInquiry,
  type BuyerInquiry,
  type SubmitInquiryResult,
} from "@/data/inquiries";
import {
  getPublicListingDetail,
  searchQueryKeys,
  type PublicListingDetail,
} from "@/data/search";

export function getInquiryErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

/**
 * Reads the current auth session and email verification state via `@/data/auth`
 * without importing across feature boundaries.
 */
export function useInquiryAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

/**
 * Loads the public listing summary for the Send Inquiry header card (Screen 09).
 */
export function useInquiryListingSummary(listingId: string | undefined) {
  const trimmedId = listingId?.trim() ?? "";

  return useQuery<PublicListingDetail>({
    queryKey: searchQueryKeys.detail(trimmedId),
    queryFn: () => getPublicListingDetail(trimmedId),
    enabled: trimmedId.length > 0,
  });
}

/**
 * Loads inquiries sent by the signed-in buyer (Screen 10).
 */
export function useMyInquiries(enabled = true) {
  return useQuery<BuyerInquiry[]>({
    queryKey: inquiriesQueryKeys.mine(),
    queryFn: listMyInquiries,
    enabled,
  });
}

/**
 * Submits a buyer inquiry and invalidates the buyer's inquiry history.
 */
export function useSubmitInquiry() {
  const queryClient = useQueryClient();

  return useMutation<
    SubmitInquiryResult,
    unknown,
    { listingId: string; message: string }
  >({
    mutationFn: (input) => submitInquiry(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inquiriesQueryKeys.all });
    },
  });
}
