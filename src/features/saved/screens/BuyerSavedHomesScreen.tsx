import { useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import type { SavedListingItem } from "@/data/saved";
import {
  formatArea,
  formatBedsBaths,
  formatPrice,
} from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  CompactRowSkeleton,
  Divider,
  EmptyState,
  ErrorBanner,
  ErrorState,
  SignInGate,
} from "@/shared/ui";
import {
  getSavedErrorMessage,
  useRemoveSavedListing,
  useSavedAuthState,
  useSavedListings,
} from "../useSaved";

function formatSavedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
    }).format(parsed);
  } catch {
    return iso.slice(0, 10);
  }
}

export function BuyerSavedHomesScreen() {
  const router = useRouter();
  const { colors, fonts, radii, spacing } = useTheme();

  const authQuery = useSavedAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const savedQuery = useSavedListings(isSignedIn);
  const removeMutation = useRemoveSavedListing();
  const [removeError, setRemoveError] = useState<string | null>(null);

  const items = savedQuery.data ?? [];

  const handleOpenListing = (listingId: string) => {
    router.push(
      `/(buyer)/listings/${encodeURIComponent(listingId)}` as Href,
    );
  };

  const handleRemove = (listingId: string) => {
    setRemoveError(null);
    removeMutation.mutate(listingId, {
      onError: (err) => {
        setRemoveError(getSavedErrorMessage(err));
      },
    });
  };

  const countLabel =
    isSignedIn && !savedQuery.isLoading && !savedQuery.isError
      ? items.length === 1
        ? "1 residence"
        : `${items.length} residences`
      : null;

  const listHeader = (
    <View
      style={{
        paddingTop: spacing.xl,
        paddingBottom: spacing.lg,
        gap: spacing.xs,
      }}
    >
      <AppText
        variant="displayLgMobile"
        color="onBackground"
        accessibilityRole="header"
      >
        {"Saved "}
        <AppText
          variant="displayLgMobile"
          color="onBackground"
          italic
          style={{ fontFamily: fonts.displayItalic }}
        >
          residences
        </AppText>
      </AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Your shortlisted homes, kept for later.
      </AppText>
      {countLabel && items.length > 0 ? (
        <AppText
          variant="labelMd"
          color="onSurfaceVariant"
          tabular
          testID="buyer-saved-count"
          style={{ marginTop: spacing.xs }}
        >
          {countLabel}
        </AppText>
      ) : null}
      {removeError ? (
        <ErrorBanner
          testID="buyer-saved-remove-error"
          message={removeError}
          onDismiss={() => setRemoveError(null)}
          style={{ marginTop: spacing.sm }}
        />
      ) : null}
    </View>
  );

  const renderSavedCard = ({ item }: { item: SavedListingItem }) => {
    const { listing } = item;
    const priceLabel = formatPrice(listing.priceRupees, {
      priceHidden: listing.priceHidden,
    });
    const specsLine = [
      formatBedsBaths(listing.bedrooms, listing.bathrooms),
      formatArea(listing.areaSqft),
    ]
      .filter(Boolean)
      .join(" · ");
    const locationLine = `${listing.locality}, ${listing.city}`;
    const savedDate = formatSavedDate(item.savedAt);
    const isRemoving =
      removeMutation.isPending && removeMutation.variables === item.listingId;

    return (
      <Card
        testID={`buyer-saved-card-${item.listingId}`}
        padding="none"
        variant="default"
      >
        <Pressable
          testID={`buyer-saved-open-${item.listingId}`}
          accessibilityRole="button"
          accessibilityLabel={`${listing.title}, ${locationLine}, ${priceLabel}. Tap to view residence.`}
          onPress={() => handleOpenListing(item.listingId)}
          style={({ pressed }) => [
            styles.cardMainRow,
            {
              padding: spacing.md,
              gap: spacing.md,
              opacity: pressed ? 0.86 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.thumbWrap,
              {
                borderRadius: radii.sm,
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.outlineVariant,
              },
            ]}
          >
            {listing.coverThumbUrl ? (
              <Image
                source={{ uri: listing.coverThumbUrl }}
                accessibilityLabel={`${listing.title} in ${locationLine}`}
                resizeMode="cover"
                style={styles.thumbImage}
              />
            ) : (
              <View style={styles.thumbPlaceholder}>
                <AppText variant="headlineSm" color="onSurfaceVariant">
                  M
                </AppText>
              </View>
            )}
          </View>

          <View style={[styles.flex1, styles.cardDetails, { gap: spacing.xs }]}>
            <View style={{ gap: 2 }}>
              <AppText
                variant="headlineSm"
                color="onSurface"
                numberOfLines={2}
              >
                {listing.title}
              </AppText>
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                numberOfLines={1}
              >
                {locationLine}
              </AppText>
            </View>

            <View style={{ gap: 2 }}>
              <AppText
                variant="headlineSm"
                color="onSurface"
                tabular={!listing.priceHidden}
                numberOfLines={1}
              >
                {priceLabel}
              </AppText>
              {specsLine ? (
                <AppText
                  variant="bodySm"
                  color="onSurfaceVariant"
                  tabular
                  numberOfLines={1}
                >
                  {specsLine}
                </AppText>
              ) : null}
              {savedDate ? (
                <AppText
                  variant="labelSm"
                  color="onSurfaceVariant"
                  tabular
                  style={{ marginTop: 2 }}
                >
                  {`Saved ${savedDate}`}
                </AppText>
              ) : null}
            </View>
          </View>
        </Pressable>

        <Divider />

        <View
          style={[
            styles.cardFooter,
            {
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Pressable
            testID={`buyer-saved-remove-${item.listingId}`}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${listing.title} from saved`}
            accessibilityState={{ disabled: isRemoving, busy: isRemoving }}
            disabled={isRemoving}
            onPress={() => handleRemove(item.listingId)}
            style={({ pressed }) => [
              styles.footerAction,
              { opacity: isRemoving ? 0.45 : pressed ? 0.68 : 1 },
            ]}
          >
            <AppText
              variant="labelMd"
              color="onSurfaceVariant"
              style={styles.underline}
            >
              {isRemoving ? "Removing..." : "Remove"}
            </AppText>
          </Pressable>

          <Pressable
            testID={`buyer-saved-view-${item.listingId}`}
            accessibilityRole="button"
            accessibilityLabel={`View ${listing.title}`}
            onPress={() => handleOpenListing(item.listingId)}
            style={({ pressed }) => [
              styles.footerActionRight,
              { opacity: pressed ? 0.68 : 1 },
            ]}
          >
            <AppText variant="labelMd" color="onSurface">
              View residence
            </AppText>
            <AppText
              variant="labelMd"
              color="onSurface"
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {"\u2192"}
            </AppText>
          </Pressable>
        </View>
      </Card>
    );
  };

  if (authQuery.isLoading) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            gap: spacing.md,
          }}
        >
          {listHeader}
          <CompactRowSkeleton testID="buyer-saved-auth-skeleton-1" />
          <CompactRowSkeleton testID="buyer-saved-auth-skeleton-2" />
          <CompactRowSkeleton testID="buyer-saved-auth-skeleton-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (authQuery.isError) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={{ paddingHorizontal: spacing.pageMargin }}>
          {listHeader}
          <ErrorState
            testID="buyer-saved-auth-error"
            title="Couldn't load saved homes"
            message={getSavedErrorMessage(authQuery.error)}
            onRetry={() => {
              void authQuery.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!isSignedIn) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={{ paddingHorizontal: spacing.pageMargin }}>
          {listHeader}
          <SignInGate
            testID="buyer-saved-sign-in-gate"
            mode="inline"
            reason="save"
            title="Sign in to view saved homes"
            description="Shortlist residences and keep them together across your sessions."
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (savedQuery.isLoading) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            gap: spacing.md,
          }}
        >
          {listHeader}
          <CompactRowSkeleton testID="buyer-saved-skeleton-1" />
          <CompactRowSkeleton testID="buyer-saved-skeleton-2" />
          <CompactRowSkeleton testID="buyer-saved-skeleton-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (savedQuery.isError) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={{ paddingHorizontal: spacing.pageMargin }}>
          {listHeader}
          <ErrorState
            testID="buyer-saved-error"
            title="Couldn't load saved homes"
            message={getSavedErrorMessage(savedQuery.error)}
            onRetry={() => {
              void savedQuery.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <FlatList
        testID="buyer-saved-list"
        data={items}
        keyExtractor={(item) => item.listingId}
        renderItem={renderSavedCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <EmptyState
            testID="buyer-saved-empty"
            title="No saved residences yet"
            message="Tap the save icon on any residence to build your shortlist here."
            actionLabel="Browse residences"
            onAction={() => router.push("/(buyer)/results")}
          />
        }
        ListFooterComponent={
          items.length > 0 ? (
            <View style={{ paddingTop: spacing.xl }}>
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                align="center"
                testID="buyer-saved-demo-notice"
              >
                Sample residences shown for demonstration purposes only.
              </AppText>
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        contentContainerStyle={{
          paddingHorizontal: spacing.pageMargin,
          paddingBottom: spacing.section,
          flexGrow: items.length === 0 ? 1 : undefined,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={savedQuery.isRefetching}
            onRefresh={() => {
              setRemoveError(null);
              void savedQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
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
  cardMainRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  thumbWrap: {
    width: 108,
    height: 124,
    borderWidth: 1,
    overflow: "hidden",
    flexShrink: 0,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardDetails: {
    justifyContent: "space-between",
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  footerAction: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  footerActionRight: {
    minHeight: 48,
    minWidth: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  underline: {
    textDecorationLine: "underline",
  },
});
