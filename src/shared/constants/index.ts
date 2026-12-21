export const MARKET_CITIES = [
  "Mumbai",
  "Delhi NCR",
  "Bengaluru",
  "Goa",
] as const;

export type MarketCity = (typeof MARKET_CITIES)[number];

export const PROPERTY_TYPES = [
  "Penthouse",
  "Villa",
  "Apartment",
  "Estate",
  "Bungalow",
  "Heritage Home",
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];

/** Minimum and maximum photos required per listing (project.md §4, §10). */
export const LISTING_MIN_PHOTOS = 2;
export const LISTING_MAX_PHOTOS = 8;

/** Duplicate lead detection window in days (architecture.md C8). */
export const LEAD_DUPLICATE_WINDOW_DAYS = 7;

/**
 * Baseline luxury threshold in INR rupees (₹5 Cr).
 * Matches Postgres `bigint` rupees column (invariant I12).
 */
export const LUXURY_THRESHOLD_RUPEES = 50_000_000n;
export const LUXURY_THRESHOLD_RUPEES_NUMBER = 50_000_000;

/**
 * Phase 3 slot: OpenFreeMap vector tile style URL (free, no API key).
 * Populate when Phase 3 map view is built (project.md §8).
 */
export const MAP_STYLE_URL: string | null = null;
