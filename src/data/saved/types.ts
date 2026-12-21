import type { PublicListingSummary } from "../search/types";

export interface SavedListingItem {
  listingId: string;
  savedAt: string;
  listing: PublicListingSummary;
}
