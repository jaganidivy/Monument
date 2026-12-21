import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MARKET_CITIES, type MarketCity } from "@/shared/constants";
import {
  formatArea,
  formatBedsBaths,
  formatPrice,
} from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  Wordmark,
} from "@/shared/ui";
import type { PublicListingSummary } from "@/data/search";
import {
  getSearchErrorMessage,
  useFeaturedListings,
} from "../useSearch";

function BellGlyph({ color }: { color: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={styles.bellWrap}
    >
      <View style={[styles.bellCrown, { backgroundColor: color }]} />
      <View style={[styles.bellDome, { borderColor: color }]} />
      <View style={[styles.bellBrim, { backgroundColor: color }]} />
      <View style={[styles.bellClapper, { backgroundColor: color }]} />
    </View>
  );
}

function formatCompactSpecs(item: PublicListingSummary): string {
  const parts: string[] = [];
  const bedsBaths = formatBedsBaths(item.bedrooms, item.bathrooms);
  if (bedsBaths) {
    parts.push(bedsBaths);
  }
  if (item.areaSqft > 0) {
    parts.push(formatArea(item.areaSqft));
  }
  return parts.join(" · ");
}

function HomeSkeleton() {
  const { radii, spacing } = useTheme();

  return (
    <View
      testID="buyer-home-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading featured residences"
      style={{ gap: spacing.xl }}
    >
      <SkeletonBlock height={340} borderRadius={radii.lg} tone="high" />
      <View style={{ gap: spacing.md }}>
        <View style={styles.sectionHeaderRow}>
          <SkeletonBlock width={160} height={24} borderRadius={radii.sm} />
          <SkeletonBlock width={72} height={18} borderRadius={radii.sm} />
        </View>
        <View style={[styles.gridRow, { gap: spacing.md }]}>
          <View style={styles.gridCol}>
            <SkeletonBlock height={210} borderRadius={radii.md} />
          </View>
          <View style={styles.gridCol}>
            <SkeletonBlock height={210} borderRadius={radii.md} />
          </View>
        </View>
      </View>
    </View>
  );
}

function HeroFeaturedCard({
  item,
  onPress,
}: {
  item: PublicListingSummary;
  onPress: () => void;
}) {
  const { colors, isDark, radii, spacing } = useTheme();
  const scrimBg = isDark ? colors.surfaceContainerLowest : colors.primaryContainer;
  const heroUri = item.coverPhotoUrl ?? item.coverThumbUrl;
  const priceLabel = formatPrice(item.priceRupees, {
    priceHidden: item.priceHidden,
  });
  const specsLabel = formatCompactSpecs(item);

  return (
    <Pressable
      testID={`buyer-home-hero-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Featured residence: ${item.title}, ${item.locality}, ${item.city}, ${priceLabel}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.heroCard,
        {
          borderRadius: radii.lg,
          borderColor: colors.outlineVariant,
          backgroundColor: scrimBg,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <View style={[styles.heroMedia, { backgroundColor: colors.surfaceContainer }]}>
        {heroUri ? (
          <Image
            source={{ uri: heroUri }}
            accessibilityLabel={`${item.title} in ${item.locality}, ${item.city}`}
            resizeMode="cover"
            style={styles.heroImage}
          />
        ) : (
          <View style={styles.mediaPlaceholder}>
            <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
              Photo pending
            </AppText>
          </View>
        )}
      </View>

      <View
        style={[
          styles.heroScrimBand,
          {
            backgroundColor: scrimBg,
            padding: spacing.pageMargin,
            gap: spacing.md,
          },
        ]}
      >
        <View style={styles.heroTopRow}>
          <View
            accessible
            accessibilityLabel="Featured"
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radii.full,
              borderWidth: 1,
              borderColor: colors.warmTaupe,
              backgroundColor: scrimBg,
            }}
          >
            <AppText variant="labelSm" color="onPrimaryContainer" uppercase>
              Featured
            </AppText>
          </View>
          <AppText
            variant="labelMd"
            color="onPrimaryContainer"
            numberOfLines={1}
            style={styles.heroLocationText}
          >
            {`${item.locality}, ${item.city}`}
          </AppText>
        </View>

        <AppText
          variant="headlineLg"
          color="onPrimaryContainer"
          numberOfLines={2}
        >
          {item.title}
        </AppText>

        <View
          style={[
            styles.heroFooter,
            {
              borderTopColor: colors.outline,
              paddingTop: spacing.md,
              gap: spacing.md,
            },
          ]}
        >
          <View style={[styles.flex1, { gap: spacing.xs }]}>
            <AppText variant="headlineSm" color="onPrimaryContainer" tabular>
              {priceLabel}
            </AppText>
            {specsLabel ? (
              <AppText
                variant="bodySm"
                color="onPrimaryContainer"
                tabular
                numberOfLines={1}
                style={styles.heroSpecsOpacity}
              >
                {specsLabel}
              </AppText>
            ) : null}
          </View>

          <View
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={[
              styles.heroArrowCircle,
              {
                borderRadius: radii.full,
                backgroundColor: colors.onPrimaryContainer,
              },
            ]}
          >
            <AppText variant="titleMd" color="primaryContainer">
              {"\u2197"}
            </AppText>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function FeaturedGridCard({
  item,
  onPress,
}: {
  item: PublicListingSummary;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  const priceLabel = formatPrice(item.priceRupees, {
    priceHidden: item.priceHidden,
  });
  const compactMeta =
    item.bedrooms > 0
      ? `${item.bedrooms} bed · ${formatArea(item.areaSqft)}`
      : formatArea(item.areaSqft);

  return (
    <Card
      testID={`buyer-home-card-${item.id}`}
      padding="none"
      onPress={onPress}
      accessibilityLabel={`${item.title}, ${item.locality}, ${item.city}, ${priceLabel}`}
      style={styles.gridCard}
    >
      <View
        style={[
          styles.gridMedia,
          { backgroundColor: colors.surfaceContainer },
        ]}
      >
        {item.coverThumbUrl ? (
          <Image
            source={{ uri: item.coverThumbUrl }}
            accessibilityLabel={`${item.title} in ${item.city}`}
            resizeMode="cover"
            style={styles.gridImage}
          />
        ) : (
          <View style={styles.mediaPlaceholder}>
            <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
              Photo
            </AppText>
          </View>
        )}
      </View>

      <View style={[styles.gridBody, { padding: spacing.md, gap: spacing.xs }]}>
        <AppText
          variant="labelSm"
          color="onSurfaceVariant"
          uppercase
          numberOfLines={1}
        >
          {item.city}
        </AppText>
        <AppText
          variant="headlineSm"
          color="onSurface"
          numberOfLines={2}
          style={styles.gridTitle}
        >
          {item.title}
        </AppText>
        <AppText
          variant="bodySm"
          color="onSurfaceVariant"
          numberOfLines={1}
        >
          {item.locality}
        </AppText>

        <View style={styles.gridSpacer} />

        <Divider spacing={spacing.xs} />
        <AppText
          variant="labelLg"
          color="onSurface"
          tabular
          numberOfLines={1}
        >
          {priceLabel}
        </AppText>
        <AppText
          variant="bodySm"
          color="onSurfaceVariant"
          tabular
          numberOfLines={1}
        >
          {compactMeta}
        </AppText>
      </View>
    </Card>
  );
}

export function BuyerHomeScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const featuredQuery = useFeaturedListings(5);

  const items = featuredQuery.data ?? [];
  const heroItem = items[0] ?? null;
  const gridItems = items.slice(1);

  const openSearch = () => {
    router.push("/(buyer)/search");
  };

  const openCity = (city: MarketCity) => {
    router.push({
      pathname: "/(buyer)/results",
      params: { city },
    });
  };

  const openAllResults = () => {
    router.push("/(buyer)/results");
  };

  const openNotifications = () => {
    router.push("/(buyer)/notifications");
  };

  const openListing = (id: string) => {
    router.push({
      pathname: "/(buyer)/listings/[id]",
      params: { id },
    });
  };

  const rows: PublicListingSummary[][] = [];
  for (let i = 0; i < gridItems.length; i += 2) {
    rows.push(gridItems.slice(i, i + 2));
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            paddingBottom: spacing.section,
            gap: spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={featuredQuery.isRefetching}
            onRefresh={() => {
              void featuredQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.headerRow}>
          <Wordmark size="compact" testID="buyer-home-wordmark" />
          <Pressable
            testID="buyer-home-alerts-button"
            accessibilityRole="button"
            accessibilityLabel="Alerts"
            onPress={openNotifications}
            style={({ pressed }) => [
              styles.alertsButton,
              {
                borderRadius: radii.full,
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <BellGlyph color={colors.onSurface} />
          </Pressable>
        </View>

        <View style={{ gap: spacing.md }}>
          <View
            style={[
              styles.searchBarShell,
              {
                borderRadius: radii.full,
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                paddingLeft: spacing.lg,
                paddingRight: spacing.xs,
              },
            ]}
          >
            <Pressable
              testID="buyer-home-search-bar"
              accessibilityRole="button"
              accessibilityLabel="Search city, locality, or residence"
              onPress={openSearch}
              style={({ pressed }) => [
                styles.searchBarPress,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <AppText variant="bodyMd" color="onSurfaceVariant" numberOfLines={1}>
                Search city, locality, or residence
              </AppText>
            </Pressable>

            <Pressable
              testID="buyer-home-filter-button"
              accessibilityRole="button"
              accessibilityLabel="Open search filters"
              onPress={openSearch}
              style={({ pressed }) => [
                styles.filterCircle,
                {
                  borderRadius: radii.full,
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <AppText
                variant="labelMd"
                color="onPrimary"
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {"\u2315"}
              </AppText>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {MARKET_CITIES.map((city) => (
              <Chip
                key={city}
                testID={`buyer-home-city-${city.toLowerCase().replace(/\s+/g, "-")}`}
                label={city}
                accessibilityLabel={`Browse homes in ${city}`}
                onPress={() => openCity(city)}
              />
            ))}
          </ScrollView>
        </View>

        <View style={{ gap: spacing.xs }}>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            {"Homes of rare "}
            <AppText variant="displayLgMobile" color="onBackground" italic>
              character
            </AppText>
          </AppText>
          <AppText variant="bodyMd" color="onSurfaceVariant">
            {"Exceptional residences across India's finest addresses."}
          </AppText>
        </View>

        {featuredQuery.isLoading ? (
          <HomeSkeleton />
        ) : featuredQuery.isError ? (
          <ErrorState
            testID="buyer-home-error"
            title="Couldn't load residences"
            message={getSearchErrorMessage(featuredQuery.error)}
            onRetry={() => {
              void featuredQuery.refetch();
            }}
          />
        ) : !heroItem ? (
          <EmptyState
            testID="buyer-home-empty"
            title="No published residences yet"
            message="Approved listings across Mumbai, Delhi NCR, Bengaluru, and Goa will appear here shortly."
            actionLabel="Open search"
            onAction={openSearch}
          />
        ) : (
          <View style={{ gap: spacing.xl }}>
            <HeroFeaturedCard
              item={heroItem}
              onPress={() => openListing(heroItem.id)}
            />

            <View style={{ gap: spacing.md }}>
              <View
                style={[
                  styles.sectionHeaderRow,
                  {
                    borderBottomColor: colors.outlineVariant,
                    borderBottomWidth: 1,
                    paddingBottom: spacing.xs,
                  },
                ]}
              >
                <AppText variant="headlineMd" color="onSurface">
                  Featured Properties
                </AppText>
                <Pressable
                  testID="buyer-home-view-all"
                  accessibilityRole="button"
                  accessibilityLabel="View all residences"
                  onPress={openAllResults}
                  style={({ pressed }) => [
                    styles.viewAllButton,
                    { gap: spacing.xs, opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <AppText variant="labelMd" color="onSurfaceVariant" uppercase>
                    View all
                  </AppText>
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {"\u2192"}
                  </AppText>
                </Pressable>
              </View>

              {rows.length > 0 ? (
                <View style={{ gap: spacing.md }}>
                  {rows.map((pair, rowIndex) => (
                    <View
                      key={pair.map((p) => p.id).join("-") || String(rowIndex)}
                      style={[styles.gridRow, { gap: spacing.md }]}
                    >
                      {pair.map((item) => (
                        <View key={item.id} style={styles.gridCol}>
                          <FeaturedGridCard
                            item={item}
                            onPress={() => openListing(item.id)}
                          />
                        </View>
                      ))}
                      {pair.length === 1 ? <View style={styles.gridCol} /> : null}
                    </View>
                  ))}
                </View>
              ) : (
                <EmptyState
                  plain
                  testID="buyer-home-grid-empty"
                  title="Explore the full collection"
                  message="Browse published homes across India's luxury markets."
                  actionLabel="View all residences"
                  onAction={openAllResults}
                />
              )}
            </View>
          </View>
        )}

        <AppText
          variant="bodySm"
          color="onSurfaceVariant"
          align="center"
          testID="buyer-home-demo-notice"
        >
          Sample residences shown for demonstration purposes only.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  alertsButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bellWrap: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  bellCrown: {
    width: 4,
    height: 2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  bellDome: {
    width: 12,
    height: 11,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  bellBrim: {
    width: 16,
    height: 1.5,
    borderRadius: 1,
  },
  bellClapper: {
    width: 4,
    height: 2,
    marginTop: 1,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  searchBarShell: {
    minHeight: 56,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchBarPress: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  filterCircle: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  heroCard: {
    overflow: "hidden",
    borderWidth: 1,
  },
  heroMedia: {
    width: "100%",
    height: 248,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  mediaPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroScrimBand: {
    width: "100%",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroLocationText: {
    flexShrink: 1,
    textAlign: "right",
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
  },
  heroSpecsOpacity: {
    opacity: 0.82,
  },
  heroArrowCircle: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  viewAllButton: {
    minHeight: 48,
    minWidth: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  gridRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  gridCol: {
    flex: 1,
    minWidth: 0,
  },
  gridCard: {
    flex: 1,
  },
  gridMedia: {
    width: "100%",
    height: 124,
  },
  gridImage: {
    width: "100%",
    height: "100%",
  },
  gridBody: {
    flex: 1,
  },
  gridTitle: {
    minHeight: 44,
  },
  gridSpacer: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
});
