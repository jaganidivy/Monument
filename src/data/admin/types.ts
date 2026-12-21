import type { MarketCity, PropertyType } from "@/shared/constants";

import type { AgentStatus } from "../auth/types";
import type { ListingPhoto, ListingStatus } from "../listings/types";

export interface AdminOverviewTotals {
  pendingAgents: number;
  pendingListings: number;
  publishedListings: number;
  approvedAgents: number;
  totalLeads: number;
}

export interface AdminAgentReviewItem {
  id: string;
  userId: string;
  agencyId: string;
  agencyName: string;
  city: MarketCity;
  reraNumber: string | null;
  agentDisplayName: string | null;
  agentEmail: string | null;
  status: AgentStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminListingReviewItem {
  id: string;
  agentId: string;
  agentDisplayName: string | null;
  agencyName: string | null;
  agencyReraNumber: string | null;
  title: string;
  description: string;
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  priceRupees: string | null;
  priceHidden: boolean;
  areaSqft: number;
  bedrooms: number;
  bathrooms: number;
  latitude: number | null;
  longitude: number | null;
  features: string[];
  status: ListingStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  photos: ListingPhoto[];
}
