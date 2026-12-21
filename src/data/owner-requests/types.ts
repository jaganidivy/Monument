import type { MarketCity, PropertyType } from "@/shared/constants";

export interface OwnerRequest {
  id: string;
  ownerId: string;
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  estimatedPriceRupees: string | null;
  areaSqft: number;
  bedrooms: number;
  bathrooms: number;
  description: string;
  ownerEmailVerified: boolean;
  matchedAgentsCount: number;
  createdAt: string;
}

export interface SubmitOwnerRequestInput {
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  estimatedPriceRupees?: string | null;
  areaSqft: number;
  bedrooms: number;
  bathrooms: number;
  description: string;
}

export interface SubmitOwnerRequestResult {
  requestId: string;
  matchedAgentsCount: number;
  ownerEmailVerified: boolean;
}
