import type { MarketCity, PropertyType } from "@/shared/constants";

export interface ValuationEstimate {
  listingId: string;
  city: MarketCity;
  propertyType: PropertyType;
  scope: "city_and_type";
  sampleCount: number;
  minSampleSize: number;
  insufficientSample: boolean;
  /** Rounded average price per sq ft in whole rupees (string for I12 bigint safety), or null when insufficient sample. */
  avgPricePerSqft: string | null;
  /** Demo estimate in whole rupees (string for I12 bigint safety), or null when insufficient sample. */
  estimatedRupees: string | null;
  isDemoEstimate: true;
}
