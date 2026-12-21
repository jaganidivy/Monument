import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  authQueryKeys,
  getCurrentAuthState,
  type AuthSessionState,
} from "@/data/auth";
import {
  listMyOwnerRequests,
  ownerRequestsQueryKeys,
  submitOwnerRequest,
  type OwnerRequest,
  type SubmitOwnerRequestInput,
  type SubmitOwnerRequestResult,
} from "@/data/owner-requests";

export function getOwnerRequestErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

/**
 * Reads the current auth session, email verification, and role state via
 * `@/data/auth` without importing across feature boundaries.
 */
export function useOwnerAuthState() {
  return useQuery<AuthSessionState>({
    queryKey: authQueryKeys.session(),
    queryFn: getCurrentAuthState,
    retry: 0,
  });
}

/**
 * Loads submitted property requests for the signed-in owner (Screen 18).
 */
export function useMyOwnerRequests(enabled = true) {
  return useQuery<OwnerRequest[]>({
    queryKey: ownerRequestsQueryKeys.mine(),
    queryFn: listMyOwnerRequests,
    enabled,
  });
}

/**
 * Submits a private owner property request routed as a Vendor Lead to
 * matching-city approved agencies (Screen 17).
 */
export function useSubmitOwnerRequest() {
  const queryClient = useQueryClient();

  return useMutation<
    SubmitOwnerRequestResult,
    unknown,
    SubmitOwnerRequestInput
  >({
    mutationFn: (input) => submitOwnerRequest(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ownerRequestsQueryKeys.all,
      });
    },
  });
}
