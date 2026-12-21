import type { MarketCity } from "@/shared/constants";

export type LeadKind = "inquiry" | "vendor";

export type LeadBillingStatus =
  | "charged"
  | "unpaid"
  | "unverified"
  | "duplicate";

export type LeadStatus = "new" | "contacted" | "archived";

export interface LeadRecord {
  id: string;
  kind: LeadKind;
  inquiryId: string | null;
  ownerRequestId: string | null;
  agentId: string;
  agentDisplayName: string | null;
  agencyName: string | null;
  listingId: string | null;
  senderId: string;
  senderDisplayName: string | null;
  city: MarketCity | null;
  locality: string | null;
  listingTitle: string | null;
  message: string;
  isEmailVerified: boolean;
  isDuplicate: boolean;
  isBillable: boolean;
  billingStatus: LeadBillingStatus;
  creditsCharged: number;
  status: LeadStatus;
  createdAt: string;
}
