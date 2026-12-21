import {
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import { formatPrice } from "@/shared/format";
import type { SearchFilters, SearchSort } from "@/data/search";

const CRORE_ZEROS = 7; // 1 Cr = 10,000,000 rupees

export const SORT_OPTIONS: {
  value: SearchSort;
  label: string;
  helper?: string;
}[] = [
  { value: "newest", label: "Newest" },
  {
    value: "price_asc",
    label: "Price: Low to High",
    helper: "Price on request shown last",
  },
  {
    value: "price_desc",
    label: "Price: High to Low",
    helper: "Price on request shown last",
  },
  { value: "area_desc", label: "Largest area" },
];

export const VALID_SORTS = new Set<SearchSort>([
  "newest",
  "price_asc",
  "price_desc",
  "area_desc",
]);

export const PRICE_PRESETS: {
  key: string;
  label: string;
  minCrores: string;
  maxCrores: string;
}[] = [
  { key: "any", label: "Any", minCrores: "", maxCrores: "" },
  { key: "5-15", label: "₹5–15 Cr", minCrores: "5", maxCrores: "15" },
  { key: "15-30", label: "₹15–30 Cr", minCrores: "15", maxCrores: "30" },
  { key: "30-50", label: "₹30–50 Cr", minCrores: "30", maxCrores: "50" },
  { key: "50+", label: "₹50 Cr+", minCrores: "50", maxCrores: "" },
];

export const BEDROOM_OPTIONS: (number | null)[] = [null, 2, 3, 4, 5];
export const BATHROOM_OPTIONS: (number | null)[] = [null, 2, 3, 4];

const CITY_SET = new Set<string>(MARKET_CITIES);
const PROPERTY_TYPE_SET = new Set<string>(PROPERTY_TYPES);

function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function parseRupeeString(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  try {
    const val = BigInt(trimmed);
    return val > 0n ? val.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Converts a decimal crore string (e.g. "12.5") into a whole-rupee string
 * ("125000000") using exact string math to avoid floating-point drift.
 */
export function parseCroresToRupees(input: string): string | null {
  const trimmed = input.trim().replace(/,/g, "");
  if (!trimmed) {
    return null;
  }
  if (!/^\d+(?:\.\d{1,7})?$/.test(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ""] = trimmed.split(".");
  const paddedFrac = fracPart.padEnd(CRORE_ZEROS, "0");
  const combined = `${wholePart}${paddedFrac}`.replace(/^0+/, "");
  if (!combined) {
    return null;
  }
  return combined;
}

export function isValidCroresInput(input: string): boolean {
  const trimmed = input.trim().replace(/,/g, "");
  if (!trimmed) {
    return true;
  }
  return /^\d+(?:\.\d{1,7})?$/.test(trimmed) && parseCroresToRupees(trimmed) !== null;
}

/**
 * Converts a whole-rupee string back into a clean crore input string
 * (e.g. "125000000" -> "12.5", "50000000" -> "5").
 */
export function formatRupeesToCroresInput(
  rupees: string | null | undefined,
): string {
  if (!rupees) {
    return "";
  }
  const trimmed = rupees.trim();
  if (!/^\d+$/.test(trimmed)) {
    return "";
  }
  if (trimmed.length <= CRORE_ZEROS) {
    const frac = trimmed.padStart(CRORE_ZEROS, "0").replace(/0+$/, "");
    return frac ? `0.${frac}` : "";
  }
  const whole = trimmed.slice(0, -CRORE_ZEROS);
  const frac = trimmed.slice(-CRORE_ZEROS).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

export function parseRouteParamsToFilters(
  params: Record<string, string | string[] | undefined>,
): SearchFilters {
  const rawCity = firstParam(params.city)?.trim();
  const city: MarketCity | null =
    rawCity && CITY_SET.has(rawCity) ? (rawCity as MarketCity) : null;

  const rawLocality = firstParam(params.locality)?.trim();
  const localityQuery = rawLocality && rawLocality.length > 0 ? rawLocality : null;

  const rawTypes = firstParam(params.types);
  const propertyTypes: PropertyType[] = rawTypes
    ? rawTypes
        .split(",")
        .map((item) => item.trim())
        .filter((item): item is PropertyType => PROPERTY_TYPE_SET.has(item))
    : [];

  const minPriceRupees = parseRupeeString(firstParam(params.minPrice));
  const maxPriceRupees = parseRupeeString(firstParam(params.maxPrice));
  const minBedrooms = parsePositiveInt(firstParam(params.minBeds));
  const minBathrooms = parsePositiveInt(firstParam(params.minBaths));
  const minAreaSqft = parsePositiveInt(firstParam(params.minArea));

  const rawSort = firstParam(params.sort)?.trim() as SearchSort | undefined;
  const sort: SearchSort = rawSort && VALID_SORTS.has(rawSort) ? rawSort : "newest";

  return {
    city,
    localityQuery,
    propertyTypes: propertyTypes.length > 0 ? propertyTypes : undefined,
    minPriceRupees,
    maxPriceRupees,
    minBedrooms,
    minBathrooms,
    minAreaSqft,
    sort,
  };
}

export function serializeFiltersToRouteParams(
  filters: SearchFilters,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.city) {
    out.city = filters.city;
  }
  if (filters.localityQuery && filters.localityQuery.trim().length > 0) {
    out.locality = filters.localityQuery.trim();
  }
  if (filters.propertyTypes && filters.propertyTypes.length > 0) {
    out.types = filters.propertyTypes.join(",");
  }
  if (filters.minPriceRupees) {
    out.minPrice = filters.minPriceRupees;
  }
  if (filters.maxPriceRupees) {
    out.maxPrice = filters.maxPriceRupees;
  }
  if (filters.minBedrooms && filters.minBedrooms > 0) {
    out.minBeds = String(filters.minBedrooms);
  }
  if (filters.minBathrooms && filters.minBathrooms > 0) {
    out.minBaths = String(filters.minBathrooms);
  }
  if (filters.minAreaSqft && filters.minAreaSqft > 0) {
    out.minArea = String(filters.minAreaSqft);
  }
  if (filters.sort && filters.sort !== "newest") {
    out.sort = filters.sort;
  }
  return out;
}

export function formatPriceFilterLabel(
  minPriceRupees?: string | null,
  maxPriceRupees?: string | null,
): string | null {
  if (!minPriceRupees && !maxPriceRupees) {
    return null;
  }
  if (minPriceRupees && maxPriceRupees) {
    return `${formatPrice(minPriceRupees)} – ${formatPrice(maxPriceRupees)}`;
  }
  if (minPriceRupees) {
    return `${formatPrice(minPriceRupees)}+`;
  }
  return `Up to ${formatPrice(maxPriceRupees)}`;
}

export function countActiveFilters(filters: SearchFilters): number {
  let count = 0;
  if (filters.city) {
    count += 1;
  }
  if (filters.localityQuery && filters.localityQuery.trim().length > 0) {
    count += 1;
  }
  if (filters.propertyTypes && filters.propertyTypes.length > 0) {
    count += filters.propertyTypes.length;
  }
  if (filters.minPriceRupees || filters.maxPriceRupees) {
    count += 1;
  }
  if (filters.minBedrooms && filters.minBedrooms > 0) {
    count += 1;
  }
  if (filters.minBathrooms && filters.minBathrooms > 0) {
    count += 1;
  }
  if (filters.minAreaSqft && filters.minAreaSqft > 0) {
    count += 1;
  }
  return count;
}

export function getSortLabel(sort: SearchSort | undefined): string {
  const found = SORT_OPTIONS.find((opt) => opt.value === (sort ?? "newest"));
  return found ? found.label : "Newest";
}
