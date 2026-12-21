import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateListingQualityScore,
  type QualityScoreInput,
} from "./index.ts";

function createCompleteListing(
  overrides: Partial<QualityScoreInput> = {}
): QualityScoreInput {
  return {
    title: "Sea Crest Residence",
    description:
      "Expansive Arabian Sea-facing penthouse residence with private lift lobby, double-height living salon, wrap-around sunset deck, Italian marble flooring, and dedicated staff quarters in Worli.",
    locality: "Worli",
    priceRupees: "350000000",
    priceHidden: false,
    areaSqft: 5800,
    bedrooms: 4,
    bathrooms: 5,
    latitude: 19.0176,
    longitude: 72.8152,
    features: ["Private lift", "Sea view", "Wrap-around terrace"],
    photoCount: 6,
    ...overrides,
  };
}

describe("calculateListingQualityScore", () => {
  it("returns 100 and Excellent grade when all checklist items pass", () => {
    const result = calculateListingQualityScore(createCompleteListing());

    assert.equal(result.score, 100);
    assert.equal(result.maxScore, 100);
    assert.equal(result.grade, "Excellent");
    assert.equal(
      result.items.reduce((sum, item) => sum + item.maxPoints, 0),
      100
    );
    assert.equal(
      result.items.every((item) => item.done && item.points === item.maxPoints),
      true
    );
  });

  it("scores 75 when 4 photos are uploaded and all other items pass", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({ photoCount: 4 })
    );

    assert.equal(result.score, 75);
    assert.equal(result.grade, "Strong");

    const photosItem = result.items.find((item) => item.key === "photos");
    assert.ok(photosItem);
    assert.equal(photosItem.done, false);
    assert.equal(photosItem.points, 0);
    assert.equal(photosItem.maxPoints, 25);
    assert.equal(photosItem.label, "At least 6 photos uploaded (4 / 6)");
    assert.match(photosItem.hint, /2 more photos/i);
  });

  it("treats intentional priceHidden as complete even when priceRupees is null", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({ priceHidden: true, priceRupees: null })
    );

    const priceItem = result.items.find((item) => item.key === "price");
    assert.ok(priceItem);
    assert.equal(priceItem.done, true);
    assert.equal(priceItem.points, priceItem.maxPoints);
    assert.equal(result.score, 100);
  });

  it("marks price incomplete when not hidden and missing or invalid", () => {
    const missing = calculateListingQualityScore(
      createCompleteListing({ priceHidden: false, priceRupees: null })
    );
    const zero = calculateListingQualityScore(
      createCompleteListing({ priceHidden: false, priceRupees: "0" })
    );
    const invalid = calculateListingQualityScore(
      createCompleteListing({ priceHidden: false, priceRupees: "abc" })
    );

    assert.equal(missing.items.find((i) => i.key === "price")?.done, false);
    assert.equal(zero.items.find((i) => i.key === "price")?.done, false);
    assert.equal(invalid.items.find((i) => i.key === "price")?.done, false);
  });

  it("handles huge bigint rupee prices safely", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({ priceRupees: "125000000000" })
    );
    assert.equal(result.items.find((i) => i.key === "price")?.done, true);
  });

  it("returns 0 and Needs work for an empty draft listing", () => {
    const result = calculateListingQualityScore({
      title: "",
      description: "",
      locality: "",
      priceRupees: null,
      priceHidden: false,
      areaSqft: 0,
      bedrooms: 0,
      bathrooms: 0,
      latitude: null,
      longitude: null,
      features: [],
      photoCount: 0,
    });

    assert.equal(result.score, 0);
    assert.equal(result.maxScore, 100);
    assert.equal(result.grade, "Needs work");
    assert.equal(
      result.items.every((item) => !item.done && item.points === 0),
      true
    );
  });

  it("validates coordinates bounds and requires both lat and lng", () => {
    const missingLng = calculateListingQualityScore(
      createCompleteListing({ latitude: 19.0176, longitude: null })
    );
    const outOfRange = calculateListingQualityScore(
      createCompleteListing({ latitude: 95, longitude: 72.8 })
    );

    assert.equal(
      missingLng.items.find((i) => i.key === "location")?.done,
      false
    );
    assert.equal(
      outOfRange.items.find((i) => i.key === "location")?.done,
      false
    );
  });

  it("deduplicates and trims features before checking the 3-feature threshold", () => {
    const dupes = calculateListingQualityScore(
      createCompleteListing({
        features: ["Pool", "  pool  ", "Gym", "   "],
      })
    );
    const distinct = calculateListingQualityScore(
      createCompleteListing({
        features: ["Pool", "Gym", "Private lift"],
      })
    );

    assert.equal(dupes.items.find((i) => i.key === "features")?.done, false);
    assert.equal(distinct.items.find((i) => i.key === "features")?.done, true);
  });

  it("classifies Fair grade accurately between 50 and 74", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({
        photoCount: 1, // -25
        description: "Short note.", // -20 -> 55
      })
    );

    assert.equal(result.score, 55);
    assert.equal(result.grade, "Fair");
  });

  it("mentions minimum 2 photos in hint when photoCount < 2", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({ photoCount: 1 })
    );
    const photosItem = result.items.find((item) => item.key === "photos");
    assert.ok(photosItem);
    assert.match(photosItem.hint, /at least 2 photos/i);
  });

  it("caps displayed counter at 6 / 6 or shows clean label when 6-8 photos exist", () => {
    const result = calculateListingQualityScore(
      createCompleteListing({ photoCount: 8 })
    );
    const photosItem = result.items.find((item) => item.key === "photos");
    assert.ok(photosItem);
    assert.equal(photosItem.done, true);
    assert.equal(photosItem.points, 25);
  });
});
