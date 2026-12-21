import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  archiveListing,
  deleteListingPhoto,
  getMyListingById,
  listMyListings,
  listingsQueryKeys,
  reorderListingPhotos,
  saveListingDraft,
  submitListingForReview,
  uploadListingPhoto,
  type AgentListing,
  type ListingPhoto,
  type LocalPhotoUpload,
  type UpsertListingInput,
} from "@/data/listings";

export function getListingErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

export function useMyListings() {
  return useQuery<AgentListing[]>({
    queryKey: listingsQueryKeys.mine(),
    queryFn: listMyListings,
  });
}

export function useMyListing(id: string | undefined) {
  return useQuery<AgentListing | null>({
    queryKey: listingsQueryKeys.detail(id ?? ""),
    queryFn: () => getMyListingById(id ?? ""),
    enabled: Boolean(id),
  });
}

export function useSaveListingDraft() {
  const queryClient = useQueryClient();

  return useMutation<AgentListing, unknown, UpsertListingInput>({
    mutationFn: (input) => saveListingDraft(input),
    onSuccess: (listing) => {
      queryClient.setQueryData(listingsQueryKeys.detail(listing.id), listing);
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}

export function useSubmitListingForReview() {
  const queryClient = useQueryClient();

  return useMutation<AgentListing, unknown, string>({
    mutationFn: (listingId) => submitListingForReview(listingId),
    onSuccess: (listing) => {
      queryClient.setQueryData(listingsQueryKeys.detail(listing.id), listing);
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}

export function useArchiveListing() {
  const queryClient = useQueryClient();

  return useMutation<AgentListing, unknown, string>({
    mutationFn: (listingId) => archiveListing(listingId),
    onSuccess: (listing) => {
      queryClient.setQueryData(listingsQueryKeys.detail(listing.id), listing);
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}

export function useUploadListingPhoto() {
  const queryClient = useQueryClient();

  return useMutation<
    ListingPhoto,
    unknown,
    { listingId: string; photo: LocalPhotoUpload }
  >({
    mutationFn: ({ listingId, photo }) => uploadListingPhoto(listingId, photo),
    onSuccess: (uploaded, { listingId }) => {
      queryClient.setQueryData<AgentListing | null | undefined>(
        listingsQueryKeys.detail(listingId),
        (prev) => {
          if (!prev) {
            return prev;
          }
          const nextPhotos = [...prev.photos, uploaded].sort(
            (a, b) => a.position - b.position
          );
          return { ...prev, photos: nextPhotos };
        }
      );
      void queryClient.invalidateQueries({
        queryKey: listingsQueryKeys.detail(listingId),
      });
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}

export function useDeleteListingPhoto() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, { listingId: string; photoId: string }>({
    mutationFn: ({ photoId }) => deleteListingPhoto(photoId),
    onSuccess: (_, { listingId, photoId }) => {
      queryClient.setQueryData<AgentListing | null | undefined>(
        listingsQueryKeys.detail(listingId),
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            photos: prev.photos.filter((photo) => photo.id !== photoId),
          };
        }
      );
      void queryClient.invalidateQueries({
        queryKey: listingsQueryKeys.detail(listingId),
      });
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}

export function useReorderListingPhotos() {
  const queryClient = useQueryClient();

  return useMutation<
    ListingPhoto[],
    unknown,
    { listingId: string; orderedPhotoIds: string[] }
  >({
    mutationFn: ({ listingId, orderedPhotoIds }) =>
      reorderListingPhotos(listingId, orderedPhotoIds),
    onSuccess: (reordered, { listingId }) => {
      queryClient.setQueryData<AgentListing | null | undefined>(
        listingsQueryKeys.detail(listingId),
        (prev) => {
          if (!prev) {
            return prev;
          }
          return { ...prev, photos: reordered };
        }
      );
      void queryClient.invalidateQueries({
        queryKey: listingsQueryKeys.detail(listingId),
      });
      void queryClient.invalidateQueries({ queryKey: listingsQueryKeys.mine() });
    },
  });
}
