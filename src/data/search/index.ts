import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import { LISTING_PHOTOS_BUCKET } from "../listings";
import type {
  PublicListingDetail,
  PublicListingPhoto,
  PublicListingSummary,
  SearchFilters,
  SearchResultsPage,
  SearchSort,
} from "./types";

export type {
  PublicListingDetail,
  PublicListingPhoto,
  PublicListingSummary,
  SearchFilters,
  SearchResultsPage,
  SearchSort,
} from "./types";

export const searchQueryKeys = {
  all: ["search"] as const,
  featured: () => ["search", "featured"] as const,
  results: (filters: SearchFilters) => ["search", "results", filters] as const,
  count: (filters: SearchFilters) => ["search", "count", filters] as const,
  detail: (id: string) => ["search", "detail", id] as const,
};

type PublicListingRow = Database["public"]["Views"]["listings_public"]["Row"];
type PublicListingPhotoRow =
  Database["public"]["Views"]["listing_photos_public"]["Row"];

type PublicListingSummaryRow = Pick<
  PublicListingRow,
  | "id"
  | "title"
  | "city"
  | "locality"
  | "property_type"
  | "price_rupees"
  | "price_hidden"
  | "area_sqft"
  | "bedrooms"
  | "bathrooms"
  | "cover_thumb_path"
  | "cover_photo_path"
  | "photo_count"
  | "agency_name"
  | "created_at"
>;

type PublicListingDetailRow = Omit<PublicListingRow, "agent_id">;

const DEFAULT_FEATURED_LIMIT = 6;
const DEFAULT_SEARCH_LIMIT = 20;
const MAX_SEARCH_LIMIT = 100;

const SUMMARY_SELECT =
  "id, title, city, locality, property_type, price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, cover_thumb_path, cover_photo_path, photo_count, agency_name, created_at";

const DETAIL_SELECT =
  "id, title, city, locality, property_type, price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, cover_thumb_path, cover_photo_path, photo_count, agency_name, created_at, description, features, agent_display_name, agency_rera_number, latitude, longitude, updated_at";

const PHOTO_SELECT =
  "id, listing_id, storage_path, thumb_path, position, created_at";

function resolvePublicPhotoUrl(storagePath: string | null): string | null {
  if (!storagePath) {
    return null;
  }
  const supabase = getSupabaseClient();
  return supabase.storage.from(LISTING_PHOTOS_BUCKET).getPublicUrl(storagePath)
    .data.publicUrl;
}

function mapListingPrice(
  priceRupees: number | string | null,
  priceHidden: boolean
): string | null {
  // Defense-in-depth mirror of listings_public view masking (I11).
  if (priceHidden || priceRupees === null || priceRupees === undefined) {
    return null;
  }
  return String(priceRupees);
}

function mapPublicListingSummary(
  row: PublicListingSummaryRow
): PublicListingSummary {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    locality: row.locality,
    propertyType: row.property_type,
    priceRupees: mapListingPrice(row.price_rupees, row.price_hidden),
    priceHidden: row.price_hidden,
    areaSqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    coverThumbUrl: resolvePublicPhotoUrl(row.cover_thumb_path),
    coverPhotoUrl: resolvePublicPhotoUrl(row.cover_photo_path),
    photoCount: row.photo_count,
    agencyName: row.agency_name ?? null,
    createdAt: row.created_at,
  };
}

function mapPublicListingPhoto(
  row: PublicListingPhotoRow
): PublicListingPhoto {
  return {
    id: row.id,
    publicUrl: resolvePublicPhotoUrl(row.storage_path) ?? "",
    thumbUrl: resolvePublicPhotoUrl(row.thumb_path) ?? "",
    position: row.position,
  };
}

function normalizePriceBound(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new DataError(
      "invalid_input",
      "Enter a valid whole-rupee price filter."
    );
  }
  return trimmed;
}

function sanitizeLocalityPattern(
  raw: string | null | undefined
): string | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw
    .trim()
    .replace(/[,()*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length === 0) {
    return null;
  }
  const escaped = cleaned.replace(/[\\%_]/g, "\\$&");
  return `%${escaped}%`;
}

function normalizeLimit(raw: number | undefined, fallback: number): number {
  if (raw === undefined || !Number.isFinite(raw)) {
    return fallback;
  }
  const floored = Math.floor(raw);
  if (floored < 1) {
    return fallback;
  }
  return Math.min(floored, MAX_SEARCH_LIMIT);
}

function normalizeOffset(raw: number | undefined): number {
  if (raw === undefined || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.max(0, Math.floor(raw));
}

interface FilterableQuery<T> {
  eq(column: string, value: unknown): T;
  not(column: string, operator: string, value: unknown): T;
  in(column: string, values: readonly unknown[]): T;
  ilike(column: string, pattern: string): T;
  gte(column: string, value: unknown): T;
  lte(column: string, value: unknown): T;
}

function applySearchFilters<T extends FilterableQuery<T>>(
  query: T,
  filters: SearchFilters
): T {
  let next = query;

  if (filters.city) {
    next = next.eq("city", filters.city);
  }

  const localityPattern = sanitizeLocalityPattern(filters.localityQuery);
  if (localityPattern) {
    next = next.ilike("locality", localityPattern);
  }

  if (filters.propertyTypes && filters.propertyTypes.length > 0) {
    next = next.in("property_type", filters.propertyTypes);
  }

  const minPrice = normalizePriceBound(filters.minPriceRupees);
  const maxPrice = normalizePriceBound(filters.maxPriceRupees);

  // Invariant I11: exclude hidden-price rows before range bounds to prevent binary-search leaks.
  if (minPrice !== null || maxPrice !== null) {
    next = next.eq("price_hidden", false).not("price_rupees", "is", null);
    if (minPrice !== null) {
      next = next.gte("price_rupees", minPrice);
    }
    if (maxPrice !== null) {
      next = next.lte("price_rupees", maxPrice);
    }
  }

  if (
    filters.minBedrooms !== null &&
    filters.minBedrooms !== undefined &&
    Number.isFinite(filters.minBedrooms) &&
    filters.minBedrooms >= 0
  ) {
    next = next.gte("bedrooms", Math.floor(filters.minBedrooms));
  }

  if (
    filters.minBathrooms !== null &&
    filters.minBathrooms !== undefined &&
    Number.isFinite(filters.minBathrooms) &&
    filters.minBathrooms >= 0
  ) {
    next = next.gte("bathrooms", Math.floor(filters.minBathrooms));
  }

  if (
    filters.minAreaSqft !== null &&
    filters.minAreaSqft !== undefined &&
    Number.isFinite(filters.minAreaSqft) &&
    filters.minAreaSqft > 0
  ) {
    next = next.gte("area_sqft", Math.floor(filters.minAreaSqft));
  }

  return next;
}

interface OrderableQuery<T> {
  order(
    column: string,
    options?: { ascending?: boolean; nullsFirst?: boolean }
  ): T;
}

function applySearchSort<T extends OrderableQuery<T>>(
  query: T,
  sort: SearchSort = "newest"
): T {
  switch (sort) {
    case "price_asc":
      return query
        .order("price_rupees", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
    case "price_desc":
      return query
        .order("price_rupees", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
    case "area_desc":
      return query
        .order("area_sqft", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
    case "newest":
    default:
      return query
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
  }
}

export async function listFeaturedListings(
  limit: number = DEFAULT_FEATURED_LIMIT
): Promise<PublicListingSummary[]> {
  try {
    const safeLimit = normalizeLimit(limit, DEFAULT_FEATURED_LIMIT);
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("listings_public")
      .select(SUMMARY_SELECT)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(safeLimit);

    if (error) {
      throw error;
    }

    return ((data ?? []) as unknown as PublicListingSummaryRow[]).map(
      mapPublicListingSummary
    );
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function searchPublicListings(
  filters: SearchFilters
): Promise<SearchResultsPage> {
  try {
    const limit = normalizeLimit(filters.limit, DEFAULT_SEARCH_LIMIT);
    const offset = normalizeOffset(filters.offset);
    const supabase = getSupabaseClient();

    const baseQuery = supabase
      .from("listings_public")
      .select(SUMMARY_SELECT, { count: "exact" });

    const filteredQuery = applySearchFilters(baseQuery, filters);
    const sortedQuery = applySearchSort(filteredQuery, filters.sort);

    const { data, count, error } = await sortedQuery.range(
      offset,
      offset + limit - 1
    );

    if (error) {
      throw error;
    }

    const items = ((data ?? []) as unknown as PublicListingSummaryRow[]).map(
      mapPublicListingSummary
    );
    const totalCount = count ?? items.length;

    return {
      items,
      totalCount,
      hasMore: offset + items.length < totalCount,
    };
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function countPublicListings(
  filters: SearchFilters
): Promise<number> {
  try {
    const supabase = getSupabaseClient();

    const baseQuery = supabase
      .from("listings_public")
      .select("id", { count: "exact", head: true });

    const filteredQuery = applySearchFilters(baseQuery, filters);
    const { count, error } = await filteredQuery;

    if (error) {
      throw error;
    }

    return count ?? 0;
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function getPublicListingDetail(
  id: string
): Promise<PublicListingDetail> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();

    const [listingResult, photosResult] = await Promise.all([
      supabase
        .from("listings_public")
        .select(DETAIL_SELECT)
        .eq("id", trimmedId)
        .single(),
      supabase
        .from("listing_photos_public")
        .select(PHOTO_SELECT)
        .eq("listing_id", trimmedId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    ]);

    if (listingResult.error) {
      throw listingResult.error;
    }
    if (photosResult.error) {
      throw photosResult.error;
    }

    const row = listingResult.data as unknown as PublicListingDetailRow;
    const summary = mapPublicListingSummary(row);
    const photos = (
      (photosResult.data ?? []) as unknown as PublicListingPhotoRow[]
    ).map(mapPublicListingPhoto);

    return {
      ...summary,
      description: row.description,
      features: row.features ?? [],
      agentDisplayName: row.agent_display_name ?? null,
      agencyReraNumber: row.agency_rera_number ?? null,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      photos,
      updatedAt: row.updated_at,
    };
  } catch (err) {
    throw normalizeError(err);
  }
}
