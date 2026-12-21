import type { MarketCity, PropertyType } from "@/shared/constants";

export type ListingStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "rejected"
  | "archived";

export interface ListingPhoto {
  id: string;
  listingId: string;
  agentId: string;
  storagePath: string;
  thumbPath: string;
  publicUrl: string;
  thumbUrl: string;
  position: number;
  createdAt: string;
}

export interface AgentListing {
  id: string;
  agentId: string;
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

export interface UpsertListingInput {
  id?: string;
  title: string;
  description?: string;
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  priceRupees: string | null;
  priceHidden: boolean;
  areaSqft: number;
  bedrooms: number;
  bathrooms: number;
  latitude?: number | null;
  longitude?: number | null;
  features?: string[];
}

export interface LocalPhotoUpload {
  uri: string;
  thumbUri?: string;
  position?: number;
}
