import type { MarketCity, PropertyType } from "@/shared/constants";

export interface SavedSearch {
  id: string;
  userId: string;
  label: string;
  city: MarketCity | null;
  propertyType: PropertyType | null;
  minPriceRupees: string | null;
  maxPriceRupees: string | null;
  minBedrooms: number | null;
  isActive: boolean;
  lastCheckedAt: string;
  createdAt: string;
}

export interface CreateSavedSearchInput {
  label: string;
  city?: MarketCity | null;
  propertyType?: PropertyType | null;
  minPriceRupees?: string | null;
  maxPriceRupees?: string | null;
  minBedrooms?: number | null;
  isActive?: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  savedSearchId: string | null;
  listingId: string | null;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}
