const LAKH = 100_000n;
const CRORE = 10_000_000n;
const SCALE = 100n;
const SQ_FT_PER_SQ_YD = 9;

export type CurrencySymbol = "₹" | "Rs";

export interface FormatPriceOptions {
  priceHidden?: boolean;
  symbol?: CurrencySymbol;
}

export interface FormatPricePerSqFtOptions {
  priceHidden?: boolean;
  symbol?: CurrencySymbol;
}

export type AreaUnit = "sqft" | "sqyd";

function parseBigIntPrice(
  value: bigint | number | string | null | undefined,
): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "bigint") {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return null;
    }
    return BigInt(Math.round(value));
  }

  const trimmed = value.trim();
  if (!trimmed || !/^-?\d+$/.test(trimmed)) {
    return null;
  }

  return BigInt(trimmed);
}

function groupIndianDigits(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${groupedRest},${lastThree}`;
}

function formatScaledUnit(scaledValue: bigint): string {
  const whole = scaledValue / SCALE;
  const fraction = scaledValue % SCALE;
  const wholeFormatted = groupIndianDigits(whole.toString());

  if (fraction === 0n) {
    return wholeFormatted;
  }

  const fracStr = fraction.toString().padStart(2, "0").replace(/0+$/, "");
  return `${wholeFormatted}.${fracStr}`;
}

function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

function prefixCurrency(symbol: CurrencySymbol, amount: string): string {
  return symbol === "Rs" ? `Rs ${amount}` : `₹${amount}`;
}

export function formatIndianNumber(value: number | bigint): string {
  const isNegative = value < 0;
  const abs = isNegative
    ? typeof value === "bigint"
      ? -value
      : Math.abs(Math.round(value))
    : typeof value === "bigint"
      ? value
      : Math.round(value);
  const formatted = groupIndianDigits(abs.toString());
  return isNegative ? `-${formatted}` : formatted;
}

export function formatPrice(
  priceRupees: bigint | number | string | null | undefined,
  options: FormatPriceOptions = {},
): string {
  const { priceHidden = false, symbol = "₹" } = options;
  if (priceHidden) {
    return "Price on request";
  }

  const parsed = parseBigIntPrice(priceRupees);
  if (parsed === null) {
    return "Price on request";
  }

  const isNegative = parsed < 0n;
  const abs = isNegative ? -parsed : parsed;
  const sign = isNegative ? "-" : "";

  if (abs < LAKH) {
    const grouped = groupIndianDigits(abs.toString());
    return `${sign}${prefixCurrency(symbol, grouped)}`;
  }

  if (abs < CRORE) {
    const scaledLakhs = divideRoundHalfUp(abs * SCALE, LAKH);
    if (scaledLakhs >= 100n * SCALE) {
      const scaledCrores = divideRoundHalfUp(abs * SCALE, CRORE);
      return `${sign}${prefixCurrency(symbol, `${formatScaledUnit(scaledCrores)} Cr`)}`;
    }
    return `${sign}${prefixCurrency(symbol, `${formatScaledUnit(scaledLakhs)} Lakh`)}`;
  }

  const scaledCrores = divideRoundHalfUp(abs * SCALE, CRORE);
  return `${sign}${prefixCurrency(symbol, `${formatScaledUnit(scaledCrores)} Cr`)}`;
}

export function formatPricePerSqFt(
  priceRupees: bigint | number | string | null | undefined,
  areaSqFt: number | null | undefined,
  options: FormatPricePerSqFtOptions = {},
): string | null {
  const { priceHidden = false, symbol = "₹" } = options;
  if (priceHidden) {
    return null;
  }

  if (
    areaSqFt === null ||
    areaSqFt === undefined ||
    !Number.isFinite(areaSqFt) ||
    areaSqFt <= 0
  ) {
    return null;
  }

  const parsed = parseBigIntPrice(priceRupees);
  if (parsed === null) {
    return null;
  }

  const isNegative = parsed < 0n;
  const abs = isNegative ? -parsed : parsed;
  const areaInt = BigInt(Math.round(areaSqFt));
  if (areaInt <= 0n) {
    return null;
  }

  const perSqFt = divideRoundHalfUp(abs, areaInt);
  const grouped = groupIndianDigits(perSqFt.toString());
  const sign = isNegative ? "-" : "";
  return `${sign}${prefixCurrency(symbol, grouped)} / sq ft`;
}

export function formatArea(
  areaSqFt: number | null | undefined,
  unit: AreaUnit = "sqft",
): string {
  if (
    areaSqFt === null ||
    areaSqFt === undefined ||
    !Number.isFinite(areaSqFt) ||
    areaSqFt <= 0
  ) {
    return "Area on request";
  }

  if (unit === "sqyd") {
    const sqYd = Math.round(areaSqFt / SQ_FT_PER_SQ_YD);
    return `${formatIndianNumber(sqYd)} sq yd`;
  }

  return `${formatIndianNumber(Math.round(areaSqFt))} sq ft`;
}

export function formatBedsBaths(
  beds?: number | null,
  baths?: number | null,
): string {
  const parts: string[] = [];
  if (beds !== null && beds !== undefined && beds > 0) {
    parts.push(`${beds} bed`);
  }
  if (baths !== null && baths !== undefined && baths > 0) {
    parts.push(`${baths} bath`);
  }
  return parts.join(" · ");
}
