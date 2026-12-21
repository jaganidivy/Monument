export type QualityScoreGrade =
  | "Excellent"
  | "Strong"
  | "Fair"
  | "Needs work";

export type QualityScoreItemKey =
  | "title"
  | "description"
  | "price"
  | "location"
  | "specs"
  | "features"
  | "photos";

export interface QualityScoreInput {
  title: string | null | undefined;
  description: string | null | undefined;
  locality: string | null | undefined;
  priceRupees: string | number | bigint | null | undefined;
  priceHidden: boolean;
  areaSqft: number | null | undefined;
  bedrooms: number | null | undefined;
  bathrooms: number | null | undefined;
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  features: readonly string[] | null | undefined;
  photoCount: number;
}

export interface QualityScoreItem {
  key: QualityScoreItemKey;
  label: string;
  points: number;
  maxPoints: number;
  done: boolean;
  hint: string;
}

export interface QualityScoreResult {
  score: number;
  maxScore: 100;
  grade: QualityScoreGrade;
  items: QualityScoreItem[];
}

const TITLE_MIN_LENGTH = 10;
const DESCRIPTION_MIN_LENGTH = 150;
const LOCALITY_MIN_LENGTH = 2;
const FEATURES_MIN_COUNT = 3;
const PHOTOS_RECOMMENDED_COUNT = 6;
const PHOTOS_MIN_REQUIRED = 2;

function hasValidPositivePrice(
  value: string | number | bigint | null | undefined
): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "bigint") {
    return value > 0n;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0;
  }
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  return BigInt(trimmed) > 0n;
}

function hasValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function countDistinctFeatures(
  features: readonly string[] | null | undefined
): number {
  if (!features || features.length === 0) {
    return 0;
  }
  const unique = new Set<string>();
  for (const item of features) {
    const normalized = item.trim().toLowerCase();
    if (normalized.length > 0) {
      unique.add(normalized);
    }
  }
  return unique.size;
}

function resolveGrade(score: number): QualityScoreGrade {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Strong";
  if (score >= 50) return "Fair";
  return "Needs work";
}

function buildPhotosHint(photoCount: number): string {
  if (photoCount >= PHOTOS_RECOMMENDED_COUNT) {
    return "Gallery complete.";
  }
  if (photoCount < PHOTOS_MIN_REQUIRED) {
    return "Upload at least 2 photos to submit for review (6–8 recommended).";
  }
  const remaining = PHOTOS_RECOMMENDED_COUNT - photoCount;
  return `Add ${remaining} more photo${remaining === 1 ? "" : "s"} to complete your gallery (up to 8).`;
}

/**
 * Deterministic checklist-based Listing Quality Score (0–100).
 * Pure function with no DB table or network dependencies (leaf rule clean).
 * Checklist aligns with Stitch 26a._agent_stats_quality_score.
 */
export function calculateListingQualityScore(
  input: QualityScoreInput
): QualityScoreResult {
  const titleDone = (input.title ?? "").trim().length >= TITLE_MIN_LENGTH;
  const descriptionDone =
    (input.description ?? "").trim().length >= DESCRIPTION_MIN_LENGTH;
  const priceDone =
    input.priceHidden === true || hasValidPositivePrice(input.priceRupees);
  const locationDone =
    (input.locality ?? "").trim().length >= LOCALITY_MIN_LENGTH &&
    hasValidCoordinates(input.latitude, input.longitude);
  const specsDone =
    typeof input.areaSqft === "number" &&
    Number.isFinite(input.areaSqft) &&
    input.areaSqft > 0 &&
    typeof input.bedrooms === "number" &&
    Number.isFinite(input.bedrooms) &&
    input.bedrooms > 0 &&
    typeof input.bathrooms === "number" &&
    Number.isFinite(input.bathrooms) &&
    input.bathrooms > 0;
  const featuresDone =
    countDistinctFeatures(input.features) >= FEATURES_MIN_COUNT;

  const safePhotoCount = Math.max(
    0,
    Number.isFinite(input.photoCount) ? Math.floor(input.photoCount) : 0
  );
  const photosDone = safePhotoCount >= PHOTOS_RECOMMENDED_COUNT;

  const items: QualityScoreItem[] = [
    {
      key: "photos",
      label: photosDone
        ? "At least 6 photos uploaded"
        : `At least 6 photos uploaded (${safePhotoCount} / ${PHOTOS_RECOMMENDED_COUNT})`,
      points: photosDone ? 25 : 0,
      maxPoints: 25,
      done: photosDone,
      hint: buildPhotosHint(safePhotoCount),
    },
    {
      key: "description",
      label: "Description 150+ characters",
      points: descriptionDone ? 20 : 0,
      maxPoints: 20,
      done: descriptionDone,
      hint: descriptionDone
        ? "Rich description added."
        : "Write at least 150 characters covering architecture, light, and setting.",
    },
    {
      key: "price",
      label: "Price or 'Price on request' set",
      points: priceDone ? 15 : 0,
      maxPoints: 15,
      done: priceDone,
      hint: priceDone
        ? "Pricing posture set."
        : "Enter an asking price in rupees or enable Price on request.",
    },
    {
      key: "location",
      label: "Locality & coordinates (lat/lng) entered",
      points: locationDone ? 15 : 0,
      maxPoints: 15,
      done: locationDone,
      hint: locationDone
        ? "Location coordinates verified."
        : "Add a locality name plus valid latitude and longitude.",
    },
    {
      key: "title",
      label: "Descriptive title (10+ characters)",
      points: titleDone ? 10 : 0,
      maxPoints: 10,
      done: titleDone,
      hint: titleDone
        ? "Clear headline set."
        : "Use at least 10 characters naming the residence and key appeal.",
    },
    {
      key: "specs",
      label: "Bedrooms, bathrooms & area filled",
      points: specsDone ? 10 : 0,
      maxPoints: 10,
      done: specsDone,
      hint: specsDone
        ? "Core specifications complete."
        : "Enter carpet or built-up area along with bedroom and bathroom counts.",
    },
    {
      key: "features",
      label: "At least 3 features listed",
      points: featuresDone ? 5 : 0,
      maxPoints: 5,
      done: featuresDone,
      hint: featuresDone
        ? "Distinct highlights listed."
        : "Add at least 3 distinct features (e.g. private lift, sea view, terrace).",
    },
  ];

  const score = items.reduce((sum, item) => sum + item.points, 0);

  return {
    score,
    maxScore: 100,
    grade: resolveGrade(score),
    items,
  };
}
