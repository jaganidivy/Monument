import type { MarketCity } from "@/shared/constants";

export interface BuyerInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCity: MarketCity | null;
  listingLocality: string | null;
  agencyName: string | null;
  listingCoverThumbPath: string | null;
  listingCoverThumbUrl: string | null;
  listingThumbUrl: string | null;
  message: string;
  buyerEmailVerified: boolean;
  isDuplicate: boolean;
  createdAt: string;
}

export interface SubmitInquiryInput {
  listingId: string;
  message: string;
}

export interface SubmitInquiryResult {
  inquiryId: string;
  isDuplicate: boolean;
  isEmailVerified: boolean;
}
