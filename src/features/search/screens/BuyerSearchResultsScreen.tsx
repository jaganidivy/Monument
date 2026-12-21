import { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  formatArea,
  formatBedsBaths,
  formatPrice,
} from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorBanner,
  ErrorState,
  ListingCardSkeleton,
  SignInGate,
  StatusTag,
} from "@/shared/ui";
import type { PublicListingSummary, SearchFilters, SearchSort } from "@/data/search";
import {
  SORT_OPTIONS,
  countActiveFilters,
  formatPriceFilterLabel,
  getSortLabel,
  parseRouteParamsToFilters,
  serializeFiltersToRouteParams,
} from "../filterParams";
import {
  DEFAULT_SEARCH_PAGE_SIZE,
  getSearchErrorMessage,
  useInfiniteSearchResults,
  useSavedIds,
  useSearchAuthState,
  useToggleSaved,
} from "../useSearch";

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

function BookmarkGlyph({
  saved,
  strokeColor,
  cutoutColor,
}: {
  saved: boolean;
  strokeColor: string;
  cutoutColor: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={styles.bookmarkWrap}
    >
      <View
        style={[
          styles.bookmarkBody,
          {
            borderColor: strokeColor,
            backgroundColor: saved ? strokeColor : "transparent",
          },
        ]}
      />
      <View
        style={[
          styles.bookmarkNotch,
          {
            backgroundColor: cutoutColor,
            borderColor: strokeColor,
          },
        ]}
      />
    </View>
  );
}

function ResultCard({
  item,
  isSaved,
  isSaving,
  onPress,
  onToggleSave,
}: {
  item: PublicListingSummary;
  isSaved: boolean;
  isSaving: boolean;
  onPress: () => void;
  onToggleSave: () => void;
}) {
  const { colors, radii, spacing } = useTheme();
  const priceLabel = formatPrice(item.priceRupees, {
    priceHidden: item.priceHidden,
  });
  const bedsBaths = formatBedsBaths(item.bedrooms, item.bathrooms);
  const specsLine = [bedsBaths, formatArea(item.areaSqft)]
    .filter(Boolean)
    .join(" · ");
  const subline = item.agencyName
    ? `${item.locality}, ${item.city} · ${item.agencyName}`
    : `${item.locality}, ${item.city}`;
  const saveBg = isSaved ? colors.primary : colors.surfaceContainerLow;
  const saveBorder = isSaved ? colors.primary : colors.outlineVariant;
  const saveGlyphColor = isSaved ? colors.onPrimary : colors.onSurface;

  return (
    <Card testID={`buyer-results-card-${item.id}`} padding="none">
      <View
        style={[
          styles.cardMedia,
          { backgroundColor: colors.surfaceContainer },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${item.title}`}
          onPress={onPress}
          style={({ pressed }) => [
            styles.cardImagePress,
            { opacity: pressed ? 0.92 : 1 },
          ]}
        >
          {item.coverThumbUrl ? (
            <Image
              source={{ uri: item.coverThumbUrl }}
              accessibilityLabel={`${item.title} in ${item.locality}, ${item.city}`}
              resizeMode="cover"
              style={styles.cardImage}
            />
          ) : (
            <View style={styles.mediaPlaceholder}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Photo pending
              </AppText>
            </View>
          )}
        </Pressable>

        <Pressable
          testID={`buyer-results-save-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={
            isSaved
              ? `Remove ${item.title} from saved`
              : `Save ${item.title}`
          }
          accessibilityState={{ selected: isSaved, busy: isSaving }}
          disabled={isSaving}
          onPress={onToggleSave}
          style={({ pressed }) => [
            styles.saveButton,
            {
              top: spacing.sm,
              right: spacing.sm,
              borderRadius: radii.full,
              backgroundColor: saveBg,
              borderColor: saveBorder,
              opacity: isSaving ? 0.65 : pressed ? 0.8 : 1,
            },
          ]}
        >
          <BookmarkGlyph
            saved={isSaved}
            strokeColor={saveGlyphColor}
            cutoutColor={saveBg}
          />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.locality}, ${item.city}, ${priceLabel}`}
        onPress={onPress}
        style={({ pressed }) => [
          {
            padding: spacing.lg,
            gap: spacing.sm,
            opacity: pressed ? 0.86 : 1,
          },
        ]}
      >
        <View style={styles.cardTopRow}>
          <AppText
            variant="headlineMd"
            color="onSurface"
            tabular={!item.priceHidden}
            style={styles.flex1}
          >
            {priceLabel}
          </AppText>
          <StatusTag label={item.propertyType} variant="neutral" />
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            {item.locality}
          </AppText>
          <AppText variant="headlineSm" color="onSurface" numberOfLines={2}>
            {item.title}
          </AppText>
          <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
            {subline}
          </AppText>
        </View>

        <Divider spacing={spacing.xs} />

        <View style={styles.cardFooterRow}>
          <AppText
            variant="bodySm"
            color="onSurfaceVariant"
            tabular
            numberOfLines={1}
            style={styles.flex1}
          >
            {specsLine}
          </AppText>
          <AppText
            variant="labelMd"
            color="onSurface"
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {"\u2192"}
          </AppText>
        </View>
      </Pressable>
    </Card>
  );
}

export function BuyerSearchResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const { colors, isDark, radii, spacing } = useTheme();
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [saveGateOpen, setSaveGateOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const authQuery = useSearchAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const savedIdsQuery = useSavedIds(isSignedIn);
  const toggleSavedMutation = useToggleSaved();

  const savedIdSet = useMemo(
    () => new Set(savedIdsQuery.data ?? []),
    [savedIdsQuery.data],
  );

  const filters = useMemo(() => parseRouteParamsToFilters(params), [params]);
  const resultsQuery = useInfiniteSearchResults(
    filters,
    DEFAULT_SEARCH_PAGE_SIZE,
  );

  const handleToggleSave = (listingId: string) => {
    if (!isSignedIn) {
      setSaveGateOpen(true);
      return;
    }
    setSaveError(null);
    const currentlySaved = savedIdSet.has(listingId);
    toggleSavedMutation.mutate(
      { listingId, shouldSave: !currentlySaved },
      {
        onError: (err) => {
          setSaveError(getSearchErrorMessage(err));
        },
      },
    );
  };

  const items = useMemo(
    () => resultsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [resultsQuery.data],
  );
  const totalCount = resultsQuery.data?.pages[0]?.totalCount ?? 0;
  const activeFilterCount = countActiveFilters(filters);
  const scrimBg = isDark ? colors.surfaceContainerLowest : colors.primaryContainer;

  const replaceWithFilters = (next: SearchFilters) => {
    router.replace({
      pathname: "/(buyer)/results",
      params: serializeFiltersToRouteParams(next),
    });
  };

  const openFiltersScreen = () => {
    router.push({
      pathname: "/(buyer)/search",
      params: serializeFiltersToRouteParams(filters),
    });
  };

  const clearAllFilters = () => {
    replaceWithFilters({ sort: filters.sort ?? "newest" });
  };

  const handleSelectSort = (nextSort: SearchSort) => {
    setSortSheetOpen(false);
    if (nextSort === (filters.sort ?? "newest")) {
      return;
    }
    replaceWithFilters({
      ...filters,
      sort: nextSort,
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(buyer)");
    }
  };

  const activeChips: ActiveChip[] = useMemo(() => {
    const chips: ActiveChip[] = [];
    if (filters.city) {
      chips.push({
        key: "city",
        label: filters.city,
        onRemove: () => replaceWithFilters({ ...filters, city: null }),
      });
    }
    if (filters.localityQuery) {
      chips.push({
        key: "locality",
        label: filters.localityQuery,
        onRemove: () => replaceWithFilters({ ...filters, localityQuery: null }),
      });
    }
    if (filters.propertyTypes && filters.propertyTypes.length > 0) {
      for (const propertyType of filters.propertyTypes) {
        chips.push({
          key: `type-${propertyType}`,
          label: propertyType,
          onRemove: () =>
            replaceWithFilters({
              ...filters,
              propertyTypes: filters.propertyTypes?.filter(
                (item) => item !== propertyType,
              ),
            }),
        });
      }
    }
    const priceLabel = formatPriceFilterLabel(
      filters.minPriceRupees,
      filters.maxPriceRupees,
    );
    if (priceLabel) {
      chips.push({
        key: "price",
        label: priceLabel,
        onRemove: () =>
          replaceWithFilters({
            ...filters,
            minPriceRupees: null,
            maxPriceRupees: null,
          }),
      });
    }
    if (filters.minBedrooms) {
      chips.push({
        key: "beds",
        label: `${filters.minBedrooms}+ bed`,
        onRemove: () => replaceWithFilters({ ...filters, minBedrooms: null }),
      });
    }
    if (filters.minBathrooms) {
      chips.push({
        key: "baths",
        label: `${filters.minBathrooms}+ bath`,
        onRemove: () => replaceWithFilters({ ...filters, minBathrooms: null }),
      });
    }
    if (filters.minAreaSqft) {
      chips.push({
        key: "area",
        label: `${formatArea(filters.minAreaSqft)}+`,
        onRemove: () => replaceWithFilters({ ...filters, minAreaSqft: null }),
      });
    }
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const countLabel = resultsQuery.isLoading
    ? "Searching..."
    : totalCount === 1
      ? "1 residence"
      : `${totalCount} residences`;

  const listHeader = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <View style={[styles.headerRow, { gap: spacing.md }]}>
        <Pressable
          testID="buyer-results-back"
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

        <View style={[styles.flex1, { gap: spacing.xs }]}>
          <AppText
            variant="headlineLg"
            color="onBackground"
            accessibilityRole="header"
          >
            {filters.city ? (
              <>
                {"Luxury homes in "}
                <AppText variant="headlineLg" color="onBackground" italic>
                  {filters.city}
                </AppText>
              </>
            ) : (
              <>
                {"All luxury "}
                <AppText variant="headlineLg" color="onBackground" italic>
                  residences
                </AppText>
              </>
            )}
          </AppText>
          <AppText
            variant="bodySm"
            color="onSurfaceVariant"
            tabular
            testID="buyer-results-count"
          >
            {countLabel}
          </AppText>
        </View>
      </View>

      <View style={[styles.controlsRow, { gap: spacing.sm }]}>
        <Pressable
          testID="buyer-results-filter-pill"
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount > 0
              ? `Open filters, ${activeFilterCount} active`
              : "Open filters"
          }
          onPress={openFiltersScreen}
          style={({ pressed }) => [
            styles.controlPill,
            {
              borderRadius: radii.full,
              backgroundColor:
                activeFilterCount > 0
                  ? colors.primary
                  : colors.surfaceContainerLow,
              borderColor:
                activeFilterCount > 0 ? colors.primary : colors.outlineVariant,
              paddingHorizontal: spacing.lg,
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <AppText
            variant="labelMd"
            color={activeFilterCount > 0 ? "onPrimary" : "onSurface"}
            tabular
          >
            {activeFilterCount > 0 ? `Filter (${activeFilterCount})` : "Filter"}
          </AppText>
        </Pressable>

        <Pressable
          testID="buyer-results-sort-pill"
          accessibilityRole="button"
          accessibilityLabel={`Sort listings, currently ${getSortLabel(filters.sort)}`}
          onPress={() => setSortSheetOpen(true)}
          style={({ pressed }) => [
            styles.controlPill,
            {
              borderRadius: radii.full,
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              paddingHorizontal: spacing.lg,
              gap: spacing.xs,
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <AppText variant="labelMd" color="onSurface" numberOfLines={1}>
            {`Sort: ${getSortLabel(filters.sort)}`}
          </AppText>
          <AppText
            variant="labelMd"
            color="onSurfaceVariant"
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {"\u25BE"}
          </AppText>
        </Pressable>
      </View>

      {activeChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm }}
        >
          {activeChips.map((chip) => (
            <Pressable
              key={chip.key}
              testID={`buyer-results-remove-${chip.key}`}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${chip.label} filter`}
              onPress={chip.onRemove}
              style={({ pressed }) => [
                styles.activeChipPress,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View
                style={[
                  styles.activeChipPill,
                  {
                    borderRadius: radii.full,
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    paddingLeft: spacing.md,
                    paddingRight: spacing.md,
                    gap: spacing.sm,
                  },
                ]}
              >
                <AppText variant="labelMd" color="onSurface" tabular>
                  {chip.label}
                </AppText>
                <AppText
                  variant="labelMd"
                  color="onSurfaceVariant"
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  {"\u00D7"}
                </AppText>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {saveError ? (
        <ErrorBanner
          testID="buyer-results-save-error"
          message={saveError}
          onDismiss={() => setSaveError(null)}
        />
      ) : null}
    </View>
  );

  const listFooter = (
    <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
      {resultsQuery.hasNextPage ? (
        <Button
          testID="buyer-results-load-more"
          label="Load more"
          variant="secondary"
          fullWidth
          loading={resultsQuery.isFetchingNextPage}
          onPress={() => {
            void resultsQuery.fetchNextPage();
          }}
        />
      ) : null}

      {items.length > 0 ? (
        <AppText variant="bodySm" color="onSurfaceVariant" align="center">
          Sample residences shown for demonstration purposes only.
        </AppText>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <FlatList
        testID="buyer-results-list"
        data={resultsQuery.isLoading || resultsQuery.isError ? [] : items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ResultCard
            item={item}
            isSaved={savedIdSet.has(item.id)}
            isSaving={
              toggleSavedMutation.isPending &&
              toggleSavedMutation.variables?.listingId === item.id
            }
            onPress={() =>
              router.push({
                pathname: "/(buyer)/listings/[id]",
                params: { id: item.id },
              })
            }
            onToggleSave={() => handleToggleSave(item.id)}
          />
        )}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          resultsQuery.isLoading ? (
            <View style={{ gap: spacing.lg }}>
              <ListingCardSkeleton testID="buyer-results-skeleton-1" />
              <ListingCardSkeleton testID="buyer-results-skeleton-2" />
            </View>
          ) : resultsQuery.isError ? (
            <ErrorState
              testID="buyer-results-error"
              title="Couldn't load listings"
              message={getSearchErrorMessage(resultsQuery.error)}
              onRetry={() => {
                void resultsQuery.refetch();
              }}
            />
          ) : (
            <EmptyState
              testID="buyer-results-empty"
              title="No residences match these filters"
              message="Try widening your price range or clearing a few filters."
              actionLabel={
                activeFilterCount > 0 ? "Clear filters" : "Edit search"
              }
              onAction={
                activeFilterCount > 0 ? clearAllFilters : openFiltersScreen
              }
            />
          )
        }
        ListFooterComponent={listFooter}
        ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
            paddingBottom: spacing.section,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={
              resultsQuery.isRefetching && !resultsQuery.isFetchingNextPage
            }
            onRefresh={() => {
              void resultsQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      <Modal
        visible={sortSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortSheetOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sort options"
            onPress={() => setSortSheetOpen(false)}
            style={[
              StyleSheet.absoluteFill,
              styles.modalBackdrop,
              { backgroundColor: scrimBg },
            ]}
          />
          <SafeAreaView
            edges={["bottom"]}
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderTopColor: colors.outlineVariant,
                borderTopLeftRadius: radii.xl,
                borderTopRightRadius: radii.xl,
                paddingHorizontal: spacing.pageMargin,
                paddingTop: spacing.lg,
                paddingBottom: spacing.lg,
                gap: spacing.sm,
              },
            ]}
          >
            <View style={styles.sheetHeaderRow}>
              <AppText variant="headlineMd" color="onSurface">
                Sort residences
              </AppText>
              <Pressable
                testID="buyer-results-sort-close"
                accessibilityRole="button"
                accessibilityLabel="Close sort sheet"
                onPress={() => setSortSheetOpen(false)}
                style={styles.closeBtn}
              >
                <AppText variant="labelMd" color="onSurfaceVariant">
                  Close
                </AppText>
              </Pressable>
            </View>

            <Divider spacing={spacing.xs} />

            {SORT_OPTIONS.map((option) => {
              const selected = (filters.sort ?? "newest") === option.value;
              return (
                <Pressable
                  key={option.value}
                  testID={`buyer-results-sort-option-${option.value}`}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectSort(option.value)}
                  style={({ pressed }) => [
                    styles.sortOptionRow,
                    {
                      borderRadius: radii.default,
                      backgroundColor: selected
                        ? colors.surfaceContainer
                        : "transparent",
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.md,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View style={[styles.flex1, { gap: 2 }]}>
                    <AppText
                      variant="titleMd"
                      color="onSurface"
                      weight={selected ? "semibold" : "regular"}
                    >
                      {option.label}
                    </AppText>
                    {option.helper ? (
                      <AppText variant="bodySm" color="onSurfaceVariant">
                        {option.helper}
                      </AppText>
                    ) : null}
                  </View>
                  {selected ? (
                    <StatusTag label="Selected" variant="strong" />
                  ) : null}
                </Pressable>
              );
            })}
          </SafeAreaView>
        </View>
      </Modal>

      <SignInGate
        testID="buyer-results-sign-in-gate"
        visible={saveGateOpen}
        mode="modal"
        reason="save"
        onSignIn={() => {
          setSaveGateOpen(false);
          router.push("/(auth)/sign-in");
        }}
        onCreateAccount={() => {
          setSaveGateOpen(false);
          router.push("/(auth)/sign-up");
        }}
        onDismiss={() => setSaveGateOpen(false)}
      />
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
  listContent: {
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  backCircle: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  controlPill: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  activeChipPress: {
    minHeight: 48,
    justifyContent: "center",
  },
  activeChipPill: {
    minHeight: 36,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  cardMedia: {
    width: "100%",
    height: 212,
    position: "relative",
  },
  cardImagePress: {
    width: "100%",
    height: "100%",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  saveButton: {
    position: "absolute",
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  bookmarkWrap: {
    width: 14,
    height: 18,
    overflow: "hidden",
    position: "relative",
  },
  bookmarkBody: {
    width: 14,
    height: 18,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1.5,
  },
  bookmarkNotch: {
    width: 12,
    height: 12,
    position: "absolute",
    left: 1,
    bottom: -10,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    transform: [{ rotate: "45deg" }],
  },
  mediaPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    opacity: 0.62,
  },
  sheet: {
    borderTopWidth: 1,
  },
  sheetHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeBtn: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  sortOptionRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
