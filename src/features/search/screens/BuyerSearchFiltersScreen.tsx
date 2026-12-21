import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Chip,
  Divider,
  InlineFieldError,
  InputField,
} from "@/shared/ui";
import type { SearchFilters } from "@/data/search";
import {
  BATHROOM_OPTIONS,
  BEDROOM_OPTIONS,
  PRICE_PRESETS,
  formatRupeesToCroresInput,
  isValidCroresInput,
  parseCroresToRupees,
  parseRouteParamsToFilters,
  serializeFiltersToRouteParams,
} from "../filterParams";
import { useSearchCount } from "../useSearch";

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}

export function BuyerSearchFiltersScreen() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();

  const initialFilters = useMemo(
    () => parseRouteParamsToFilters(params),
    [params],
  );
  const serializedParamKey = useMemo(
    () => JSON.stringify(serializeFiltersToRouteParams(initialFilters)),
    [initialFilters],
  );

  return (
    <BuyerSearchFiltersForm
      key={serializedParamKey}
      initialFilters={initialFilters}
    />
  );
}

function BuyerSearchFiltersForm({
  initialFilters,
}: {
  initialFilters: SearchFilters;
}) {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();

  const [city, setCity] = useState<MarketCity | null>(
    initialFilters.city ?? null,
  );
  const [locality, setLocality] = useState<string>(
    initialFilters.localityQuery ?? "",
  );
  const [selectedTypes, setSelectedTypes] = useState<PropertyType[]>(
    initialFilters.propertyTypes ?? [],
  );
  const [minBeds, setMinBeds] = useState<number | null>(
    initialFilters.minBedrooms ?? null,
  );
  const [minBaths, setMinBaths] = useState<number | null>(
    initialFilters.minBathrooms ?? null,
  );
  const [minCrores, setMinCrores] = useState<string>(
    formatRupeesToCroresInput(initialFilters.minPriceRupees),
  );
  const [maxCrores, setMaxCrores] = useState<string>(
    formatRupeesToCroresInput(initialFilters.maxPriceRupees),
  );
  const [minAreaInput, setMinAreaInput] = useState<string>(
    initialFilters.minAreaSqft ? String(initialFilters.minAreaSqft) : "",
  );
  const currentSort = initialFilters.sort ?? "newest";

  const minPriceValid = isValidCroresInput(minCrores);
  const maxPriceValid = isValidCroresInput(maxCrores);
  const minPriceRupees = minPriceValid ? parseCroresToRupees(minCrores) : null;
  const maxPriceRupees = maxPriceValid ? parseCroresToRupees(maxCrores) : null;

  const isPriceOrderInvalid = (() => {
    if (!minPriceRupees || !maxPriceRupees) {
      return false;
    }
    return BigInt(minPriceRupees) > BigInt(maxPriceRupees);
  })();

  const trimmedArea = minAreaInput.trim().replace(/,/g, "");
  const isAreaValid = trimmedArea.length === 0 || /^\d+$/.test(trimmedArea);
  const minAreaSqft =
    trimmedArea.length > 0 && isAreaValid
      ? Number.parseInt(trimmedArea, 10) || null
      : null;

  const priceError = !minPriceValid || !maxPriceValid
    ? "Enter a valid amount in crore (for example, 12.5)."
    : isPriceOrderInvalid
      ? "Minimum price cannot exceed maximum price."
      : null;

  const areaError = !isAreaValid ? "Enter area as a whole number in sq ft." : null;
  const hasValidationError = Boolean(priceError || areaError);

  const liveFilters: SearchFilters = useMemo(
    () => ({
      city,
      localityQuery: locality.trim().length > 0 ? locality.trim() : null,
      propertyTypes: selectedTypes.length > 0 ? selectedTypes : undefined,
      minPriceRupees,
      maxPriceRupees,
      minBedrooms: minBeds,
      minBathrooms: minBaths,
      minAreaSqft,
      sort: currentSort,
    }),
    [
      city,
      locality,
      selectedTypes,
      minPriceRupees,
      maxPriceRupees,
      minBeds,
      minBaths,
      minAreaSqft,
      currentSort,
    ],
  );

  const debouncedFilters = useDebouncedValue(liveFilters, 250);
  const countQuery = useSearchCount(debouncedFilters, !hasValidationError);

  const togglePropertyType = (propertyType: PropertyType) => {
    setSelectedTypes((prev) =>
      prev.includes(propertyType)
        ? prev.filter((item) => item !== propertyType)
        : [...prev, propertyType],
    );
  };

  const clearAll = () => {
    setCity(null);
    setLocality("");
    setSelectedTypes([]);
    setMinBeds(null);
    setMinBaths(null);
    setMinCrores("");
    setMaxCrores("");
    setMinAreaInput("");
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(buyer)");
    }
  };

  const handleShowHomes = () => {
    if (hasValidationError) {
      return;
    }
    router.push({
      pathname: "/(buyer)/results",
      params: serializeFiltersToRouteParams(liveFilters),
    });
  };

  const ctaLabel = (() => {
    if (hasValidationError) {
      return "Review filters";
    }
    if (countQuery.isLoading && countQuery.data === undefined) {
      return "Show homes";
    }
    if (typeof countQuery.data === "number") {
      return countQuery.data === 1
        ? "Show 1 home"
        : `Show ${countQuery.data} homes`;
    }
    return "Show homes";
  })();

  const activePresetKey = (() => {
    const cleanMin = minCrores.trim();
    const cleanMax = maxCrores.trim();
    const match = PRICE_PRESETS.find(
      (preset) => preset.minCrores === cleanMin && preset.maxCrores === cleanMax,
    );
    return match?.key ?? null;
  })();

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.header,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.md,
              paddingBottom: spacing.md,
              borderBottomColor: colors.outlineVariant,
              borderBottomWidth: 1,
              gap: spacing.md,
            },
          ]}
        >
          <View style={[styles.headerLeft, { gap: spacing.md }]}>
            <Pressable
              testID="buyer-filters-back"
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={handleBack}
              style={({ pressed }) => [
                styles.backCircle,
                {
                  borderRadius: radii.full,
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <AppText
                variant="titleMd"
                color="onSurface"
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {"\u2190"}
              </AppText>
            </Pressable>

            <AppText
              variant="headlineMd"
              color="onBackground"
              accessibilityRole="header"
              numberOfLines={1}
              style={styles.flex1}
            >
              {"Find your "}
              <AppText variant="headlineMd" color="onBackground" italic>
                residence
              </AppText>
            </AppText>
          </View>

          <Pressable
            testID="buyer-filters-clear-all"
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
            onPress={clearAll}
            style={({ pressed }) => [
              styles.textAction,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <AppText
              variant="labelMd"
              color="onSurfaceVariant"
              style={styles.underline}
            >
              Clear all
            </AppText>
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex1}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.xl,
          }}
        >
          <InputField
            testID="buyer-filters-locality-input"
            label="Locality or title"
            placeholder="Search city or locality (e.g. Worli, Assagao)"
            value={locality}
            onChangeText={setLocality}
            returnKeyType="search"
            autoCapitalize="words"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionTitleRow}>
              <AppText variant="headlineSm" color="onSurface">
                Location
              </AppText>
              {city ? (
                <Pressable
                  testID="buyer-filters-clear-city"
                  accessibilityRole="button"
                  accessibilityLabel="Clear location"
                  onPress={() => setCity(null)}
                  style={styles.sectionClearBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    style={styles.underline}
                  >
                    Clear
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.chipWrap, { gap: spacing.sm }]}>
              <Chip
                testID="buyer-filters-city-all"
                label="All cities"
                selected={city === null}
                onPress={() => setCity(null)}
              />
              {MARKET_CITIES.map((item) => (
                <Chip
                  key={item}
                  testID={`buyer-filters-city-${item.toLowerCase().replace(/\s+/g, "-")}`}
                  label={item}
                  selected={city === item}
                  onPress={() => setCity(city === item ? null : item)}
                />
              ))}
            </View>
          </View>

          <Divider />

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionTitleRow}>
              <AppText variant="headlineSm" color="onSurface">
                Property type
              </AppText>
              {selectedTypes.length > 0 ? (
                <Pressable
                  testID="buyer-filters-clear-types"
                  accessibilityRole="button"
                  accessibilityLabel="Clear property types"
                  onPress={() => setSelectedTypes([])}
                  style={styles.sectionClearBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    style={styles.underline}
                  >
                    Clear
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.chipWrap, { gap: spacing.sm }]}>
              {PROPERTY_TYPES.map((propertyType) => (
                <Chip
                  key={propertyType}
                  testID={`buyer-filters-type-${propertyType.toLowerCase().replace(/\s+/g, "-")}`}
                  label={propertyType}
                  selected={selectedTypes.includes(propertyType)}
                  onPress={() => togglePropertyType(propertyType)}
                />
              ))}
            </View>
          </View>

          <Divider />

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionTitleRow}>
              <AppText variant="headlineSm" color="onSurface">
                Bedrooms
              </AppText>
              {minBeds !== null ? (
                <Pressable
                  testID="buyer-filters-clear-beds"
                  accessibilityRole="button"
                  accessibilityLabel="Clear bedrooms"
                  onPress={() => setMinBeds(null)}
                  style={styles.sectionClearBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    style={styles.underline}
                  >
                    Clear
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.chipWrap, { gap: spacing.sm }]}>
              {BEDROOM_OPTIONS.map((count) => {
                const label = count === null ? "Any" : `${count}+`;
                const testKey = count === null ? "any" : String(count);
                return (
                  <Chip
                    key={testKey}
                    testID={`buyer-filters-beds-${testKey}`}
                    label={label}
                    tabular={count !== null}
                    selected={minBeds === count}
                    onPress={() => setMinBeds(count)}
                  />
                );
              })}
            </View>
          </View>

          <Divider />

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionTitleRow}>
              <AppText variant="headlineSm" color="onSurface">
                Bathrooms
              </AppText>
              {minBaths !== null ? (
                <Pressable
                  testID="buyer-filters-clear-baths"
                  accessibilityRole="button"
                  accessibilityLabel="Clear bathrooms"
                  onPress={() => setMinBaths(null)}
                  style={styles.sectionClearBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    style={styles.underline}
                  >
                    Clear
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.chipWrap, { gap: spacing.sm }]}>
              {BATHROOM_OPTIONS.map((count) => {
                const label = count === null ? "Any" : `${count}+`;
                const testKey = count === null ? "any" : String(count);
                return (
                  <Chip
                    key={testKey}
                    testID={`buyer-filters-baths-${testKey}`}
                    label={label}
                    tabular={count !== null}
                    selected={minBaths === count}
                    onPress={() => setMinBaths(count)}
                  />
                );
              })}
            </View>
          </View>

          <Divider />

          <View style={{ gap: spacing.md }}>
            <View style={styles.sectionTitleRow}>
              <AppText variant="headlineSm" color="onSurface">
                Price range (₹ Cr)
              </AppText>
              {minCrores || maxCrores ? (
                <Pressable
                  testID="buyer-filters-clear-price"
                  accessibilityRole="button"
                  accessibilityLabel="Clear price range"
                  onPress={() => {
                    setMinCrores("");
                    setMaxCrores("");
                  }}
                  style={styles.sectionClearBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    style={styles.underline}
                  >
                    Clear
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.chipWrap, { gap: spacing.sm }]}>
              {PRICE_PRESETS.map((preset) => (
                <Chip
                  key={preset.key}
                  testID={`buyer-filters-price-preset-${preset.key}`}
                  label={preset.label}
                  tabular
                  selected={activePresetKey === preset.key}
                  onPress={() => {
                    setMinCrores(preset.minCrores);
                    setMaxCrores(preset.maxCrores);
                  }}
                />
              ))}
            </View>

            <View style={[styles.twoColRow, { gap: spacing.md }]}>
              <View style={styles.flex1}>
                <InputField
                  testID="buyer-filters-min-price"
                  label="Min (Cr)"
                  placeholder="5"
                  value={minCrores}
                  onChangeText={setMinCrores}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Minimum price in crore"
                />
              </View>
              <View style={styles.flex1}>
                <InputField
                  testID="buyer-filters-max-price"
                  label="Max (Cr)"
                  placeholder="50"
                  value={maxCrores}
                  onChangeText={setMaxCrores}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Maximum price in crore"
                />
              </View>
            </View>

            <InlineFieldError
              testID="buyer-filters-price-error"
              message={priceError}
            />

            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              testID="buyer-filters-por-note"
            >
              Price on request homes are excluded when filtering by price.
            </AppText>
          </View>

          <Divider />

          <View style={{ gap: spacing.sm }}>
            <AppText variant="headlineSm" color="onSurface">
              Minimum area
            </AppText>
            <InputField
              testID="buyer-filters-min-area"
              label="Area (sq ft)"
              placeholder="e.g. 3000"
              value={minAreaInput}
              onChangeText={setMinAreaInput}
              keyboardType="number-pad"
              error={areaError ?? undefined}
              accessibilityLabel="Minimum area in square feet"
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.stickyFooter,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderTopColor: colors.outlineVariant,
              borderTopWidth: 1,
              paddingHorizontal: spacing.pageMargin,
              paddingVertical: spacing.md,
            },
          ]}
        >
          <Button
            testID="buyer-filters-apply"
            label={ctaLabel}
            onPress={handleShowHomes}
            disabled={hasValidationError}
            loading={countQuery.isFetching && countQuery.data === undefined}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  backCircle: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  textAction: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 32,
  },
  sectionClearBtn: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  underline: {
    textDecorationLine: "underline",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  twoColRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  stickyFooter: {
    width: "100%",
  },
});
