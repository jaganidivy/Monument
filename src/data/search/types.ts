import type { MarketCity, PropertyType } from "@/shared/constants";

export type SearchSort = "newest" | "price_asc" | "price_desc" | "area_desc";

export interface SearchFilters {
  city?: MarketCity | null;
  localityQuery?: string | null;
  propertyTypes?: PropertyType[];
  minPriceRupees?: string | null; // bigint serialized as string (I12)
  maxPriceRupees?: string | null; // bigint serialized as string (I12)
  minBedrooms?: number | null;
  minBathrooms?: number | null;
  minAreaSqft?: number | null;
  sort?: SearchSort;
  limit?: number;
  offset?: number;
}

export interface PublicListingSummary {
  id: string;
  title: string;
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  priceRupees: string | null; // null when priceHidden is true (I11)
  priceHidden: boolean;
  areaSqft: number;
  bedrooms: number;
  bathrooms: number;
  coverThumbUrl: string | null;
  coverPhotoUrl: string | null;
  photoCount: number;
  agencyName: string | null;
  createdAt: string;
}

export interface PublicListingPhoto {
  id: string;
  publicUrl: string;
  thumbUrl: string;
  position: number;
}

export interface PublicListingDetail extends PublicListingSummary {
  description: string;
  features: string[];
  agentDisplayName: string | null;
  agencyReraNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  photos: PublicListingPhoto[];
  updatedAt: string;
}

export interface SearchResultsPage {
  items: PublicListingSummary[];
  totalCount: number;
  hasMore: boolean;
}
