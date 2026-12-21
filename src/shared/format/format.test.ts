import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatArea,
  formatBedsBaths,
  formatIndianNumber,
  formatPrice,
  formatPricePerSqFt,
} from "./index.ts";

describe("formatIndianNumber", () => {
  it("groups small numbers without separators", () => {
    assert.equal(formatIndianNumber(0), "0");
    assert.equal(formatIndianNumber(950), "950");
  });

  it("uses Indian lakh/crore grouping for numbers and bigints", () => {
    assert.equal(formatIndianNumber(1000), "1,000");
    assert.equal(formatIndianNumber(85000), "85,000");
    assert.equal(formatIndianNumber(125000), "1,25,000");
    assert.equal(formatIndianNumber(12345678), "1,23,45,678");
    assert.equal(formatIndianNumber(3000000000n), "3,00,00,00,000");
  });

  it("handles negative values cleanly", () => {
    assert.equal(formatIndianNumber(-125000), "-1,25,000");
    assert.equal(formatIndianNumber(-12500000n), "-1,25,00,000");
  });
});

describe("formatPrice", () => {
  it("returns Price on request when hidden or missing", () => {
    assert.equal(formatPrice(null), "Price on request");
    assert.equal(formatPrice(undefined), "Price on request");
    assert.equal(formatPrice(125000000n, { priceHidden: true }), "Price on request");
    assert.equal(formatPrice("125000000", { priceHidden: true }), "Price on request");
  });

  it("returns Price on request for blank or invalid strings", () => {
    assert.equal(formatPrice(""), "Price on request");
    assert.equal(formatPrice("   "), "Price on request");
    assert.equal(formatPrice("not-a-price"), "Price on request");
  });

  it("formats values below 1 lakh with Indian comma grouping", () => {
    assert.equal(formatPrice(85000), "₹85,000");
    assert.equal(formatPrice(0n), "₹0");
    assert.equal(formatPrice(99999), "₹99,999");
  });

  it("formats lakh values and trims trailing zeros", () => {
    assert.equal(formatPrice(100000), "₹1 Lakh");
    assert.equal(formatPrice(8500000), "₹85 Lakh");
    assert.equal(formatPrice(7550000), "₹75.5 Lakh");
    assert.equal(formatPrice(7525000), "₹75.25 Lakh");
    assert.equal(formatPrice("9950000"), "₹99.5 Lakh");
  });

  it("formats crore values accurately including large bigints beyond 32-bit int", () => {
    assert.equal(formatPrice(10000000), "₹1 Cr");
    assert.equal(formatPrice(125000000), "₹12.5 Cr");
    assert.equal(formatPrice(1250000000n), "₹125 Cr");
    assert.equal(formatPrice(2500000000n), "₹250 Cr");
    assert.equal(formatPrice(3000000000n), "₹300 Cr");
    assert.equal(formatPrice("127500000000"), "₹12,750 Cr");
  });

  it("supports Rs symbol option", () => {
    assert.equal(formatPrice(125000000, { symbol: "Rs" }), "Rs 12.5 Cr");
    assert.equal(formatPrice(8500000, { symbol: "Rs" }), "Rs 85 Lakh");
    assert.equal(formatPrice(85000, { symbol: "Rs" }), "Rs 85,000");
  });

  it("handles negative prices safely with leading minus", () => {
    assert.equal(formatPrice(-125000000n), "-₹12.5 Cr");
    assert.equal(formatPrice(-8500000, { symbol: "Rs" }), "-Rs 85 Lakh");
    assert.equal(formatPrice(-85000), "-₹85,000");
  });

  it("rounds lakh boundary cleanly up to crore when needed", () => {
    assert.equal(formatPrice(9999999), "₹1 Cr");
  });
});

describe("formatPricePerSqFt", () => {
  it("returns null when hidden, missing price, or invalid area", () => {
    assert.equal(formatPricePerSqFt(125000000n, 1000, { priceHidden: true }), null);
    assert.equal(formatPricePerSqFt(null, 1000), null);
    assert.equal(formatPricePerSqFt(125000000n, null), null);
    assert.equal(formatPricePerSqFt(125000000n, 0), null);
    assert.equal(formatPricePerSqFt(125000000n, -500), null);
  });

  it("formats rupee per sq ft with Indian grouping", () => {
    assert.equal(formatPricePerSqFt(125000000n, 1000), "₹1,25,000 / sq ft");
    assert.equal(formatPricePerSqFt("300000000", 6400), "₹46,875 / sq ft");
  });
});

describe("formatArea", () => {
  it("returns Area on request for null, undefined, or non-positive area", () => {
    assert.equal(formatArea(null), "Area on request");
    assert.equal(formatArea(undefined), "Area on request");
    assert.equal(formatArea(0), "Area on request");
    assert.equal(formatArea(-100), "Area on request");
  });

  it("formats sq ft by default with Indian grouping", () => {
    assert.equal(formatArea(6400), "6,400 sq ft");
    assert.equal(formatArea(125000), "1,25,000 sq ft");
  });

  it("converts sq ft to sq yd rounded cleanly", () => {
    assert.equal(formatArea(6400, "sqyd"), "711 sq yd");
    assert.equal(formatArea(900, "sqyd"), "100 sq yd");
  });
});

describe("formatBedsBaths", () => {
  it("formats both beds and baths with middot separator", () => {
    assert.equal(formatBedsBaths(4, 5), "4 bed · 5 bath");
  });

  it("formats only available count when one is missing", () => {
    assert.equal(formatBedsBaths(4, null), "4 bed");
    assert.equal(formatBedsBaths(undefined, 3), "3 bath");
  });

  it("returns empty string when both are missing or zero", () => {
    assert.equal(formatBedsBaths(null, null), "");
    assert.equal(formatBedsBaths(0, 0), "");
  });
});
