import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { AgentListing, ListingStatus } from "@/data/listings";
import {
  LISTING_MAX_PHOTOS,
  LISTING_MIN_PHOTOS,
} from "@/shared/constants";
import { formatArea, formatBedsBaths, formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Chip,
  CompactRowSkeleton,
  EmptyState,
  ErrorBanner,
  ErrorState,
  StatusTag,
  type StatusTagVariant,
} from "@/shared/ui";
import {
  getListingErrorMessage,
  useArchiveListing,
  useMyListings,
} from "../useListings";

type StatusFilter = "all" | ListingStatus;

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "pending_review", label: "Pending review" },
  { value: "draft", label: "Draft" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
];

const STATUS_META: Record<
  ListingStatus,
  { label: string; variant: StatusTagVariant; editLabel: string }
> = {
  published: { label: "Published", variant: "strong", editLabel: "Edit" },
  pending_review: {
    label: "Pending review",
    variant: "outline",
    editLabel: "Edit",
  },
  draft: { label: "Draft", variant: "neutral", editLabel: "Edit" },
  rejected: {
    label: "Rejected",
    variant: "muted",
    editLabel: "Fix & resubmit",
  },
  archived: { label: "Archived", variant: "neutral", editLabel: "View" },
};

function getCoverPhotoUrl(listing: AgentListing): string | null {
  if (!listing.photos.length) {
    return null;
  }
  const sorted = [...listing.photos].sort((a, b) => a.position - b.position);
  return sorted[0]?.thumbUrl || sorted[0]?.publicUrl || null;
}

export function AgentListingsScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const {
    data: listings = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useMyListings();
  const archiveMutation = useArchiveListing();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: listings.length,
      published: 0,
      pending_review: 0,
      draft: 0,
      rejected: 0,
      archived: 0,
    };
    for (const item of listings) {
      map[item.status] += 1;
    }
    return map;
  }, [listings]);

  const filteredListings = useMemo(() => {
    if (statusFilter === "all") {
      return listings;
    }
    return listings.filter((item) => item.status === statusFilter);
  }, [listings, statusFilter]);

  function openCreateEditor() {
    router.push("/(agent)/listings/edit");
  }

  function openEditEditor(listingId: string) {
    router.push({
      pathname: "/(agent)/listings/edit",
      params: { id: listingId },
    });
  }

  function confirmArchive(listing: AgentListing) {
    setActionError(null);
    Alert.alert(
      "Archive listing?",
      `"${listing.title}" will be hidden from buyers. You can still view it under Archived.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => {
            void archiveMutation
              .mutateAsync(listing.id)
              .catch((err) => setActionError(getListingErrorMessage(err)));
          },
        },
      ]
    );
  }

  function renderListingCard({ item }: { item: AgentListing }) {
    const meta = STATUS_META[item.status];
    const coverUrl = getCoverPhotoUrl(item);
    const photoCount = item.photos.length;
    const needsMorePhotos =
      item.status !== "archived" && photoCount < LISTING_MIN_PHOTOS;
    const specsParts = [
      formatBedsBaths(item.bedrooms, item.bathrooms),
      formatArea(item.areaSqft),
    ].filter(Boolean);
    const isArchivingThis =
      archiveMutation.isPending && archiveMutation.variables === item.id;

    return (
      <Card
        testID={`agent-listing-card-${item.id}`}
        padding="sm"
        style={{ gap: spacing.md }}
      >
        <View style={[styles.cardTopRow, { gap: spacing.md }]}>
          {coverUrl ? (
            <Image
              source={{ uri: coverUrl }}
              accessibilityLabel={`${item.title} cover photo`}
              style={[
                styles.thumbnail,
                {
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceContainer,
                },
              ]}
              resizeMode="cover"
            />
          ) : (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={[
                styles.thumbnail,
                styles.thumbnailPlaceholder,
                {
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                },
              ]}
            >
              <AppText variant="labelSm" color="onSurfaceVariant" tabular>
                {photoCount} / {LISTING_MAX_PHOTOS}
              </AppText>
              <AppText variant="bodySm" color="onSurfaceVariant">
                No photo
              </AppText>
            </View>
          )}

          <View style={[styles.cardBody, { gap: spacing.xs }]}>
            <View style={[styles.titleRow, { gap: spacing.sm }]}>
              <View style={styles.flex1}>
                <AppText
                  variant="headlineSm"
                  color="onSurface"
                  numberOfLines={1}
                >
                  {item.title}
                </AppText>
                <AppText
                  variant="bodySm"
                  color="onSurfaceVariant"
                  numberOfLines={1}
                >
                  {item.locality}, {item.city}
                </AppText>
              </View>
              <StatusTag
                testID={`agent-listing-status-${item.id}`}
                label={meta.label}
                variant={meta.variant}
              />
            </View>

            <View>
              <AppText variant="titleMd" color="onSurface" tabular>
                {item.priceHidden
                  ? "Price on request"
                  : formatPrice(item.priceRupees)}
              </AppText>
              {item.priceHidden ? (
                <AppText variant="labelSm" color="onSurfaceVariant" tabular>
                  Asking {formatPrice(item.priceRupees, { priceHidden: false })} ·
                  Hidden from buyers
                </AppText>
              ) : null}
            </View>

            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              tabular
              numberOfLines={1}
            >
              {specsParts.join(" · ")}
            </AppText>

            <AppText
              variant="labelMd"
              color={needsMorePhotos ? "error" : "onSurfaceVariant"}
              tabular
            >
              {photoCount} / {LISTING_MAX_PHOTOS} photos
              {needsMorePhotos ? ` · Needs ${LISTING_MIN_PHOTOS}+` : ""}
            </AppText>
          </View>
        </View>

        {item.status === "rejected" && item.reviewNote ? (
          <View
            testID={`agent-listing-review-note-${item.id}`}
            style={[
              styles.reviewNote,
              {
                borderRadius: radii.sm,
                backgroundColor: colors.errorContainer,
                borderColor: colors.outlineVariant,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              },
            ]}
          >
            <AppText variant="bodySm" color="onErrorContainer">
              Review note: {item.reviewNote}
            </AppText>
          </View>
        ) : null}

        <View
          style={[
            styles.actionsRow,
            {
              borderTopColor: colors.outlineVariant,
              paddingTop: spacing.xs,
              gap: spacing.sm,
            },
          ]}
        >
          <Button
            testID={`agent-listing-edit-${item.id}`}
            accessibilityLabel={`${meta.editLabel} ${item.title}`}
            label={meta.editLabel}
            variant="secondary"
            size="sm"
            onPress={() => openEditEditor(item.id)}
            style={styles.flex1}
          />
          {item.status !== "archived" ? (
            <Button
              testID={`agent-listing-archive-${item.id}`}
              accessibilityLabel={`Archive ${item.title}`}
              label="Archive"
              variant="ghost"
              size="sm"
              loading={isArchivingThis}
              disabled={archiveMutation.isPending}
              onPress={() => confirmArchive(item)}
            />
          ) : null}
        </View>
      </Card>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
            gap: spacing.md,
          },
        ]}
      >
        <View style={[styles.headerRow, { gap: spacing.md }]}>
          <View style={[styles.flex1, { gap: spacing.xs }]}>
            <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
              Agent portfolio · Demo data
            </AppText>
            <AppText variant="displayLgMobile" color="onBackground">
              My listings
            </AppText>
          </View>
          <Button
            testID="agent-listings-add"
            accessibilityLabel="Add listing"
            label="+ Add listing"
            size="sm"
            onPress={openCreateEditor}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            gap: spacing.sm,
            paddingRight: spacing.pageMargin,
          }}
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const count = counts[option.value];
            return (
              <Chip
                key={option.value}
                testID={`agent-listings-filter-${option.value}`}
                accessibilityLabel={`${option.label}, ${count} listings`}
                label={`${option.label} (${count})`}
                selected={statusFilter === option.value}
                tabular
                onPress={() => setStatusFilter(option.value)}
              />
            );
          })}
        </ScrollView>

        {actionError ? (
          <ErrorBanner
            testID="agent-listings-action-error"
            message={actionError}
            onDismiss={() => setActionError(null)}
          />
        ) : null}
      </View>

      {isLoading ? (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
            gap: spacing.md,
          }}
        >
          <CompactRowSkeleton testID="agent-listings-skeleton-1" />
          <CompactRowSkeleton testID="agent-listings-skeleton-2" />
          <CompactRowSkeleton testID="agent-listings-skeleton-3" />
        </ScrollView>
      ) : error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
          }}
        >
          <ErrorState
            testID="agent-listings-error"
            title="Couldn't load your listings"
            message={getListingErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          testID="agent-listings-list"
          data={filteredListings}
          keyExtractor={(item) => item.id}
          renderItem={renderListingCard}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.section,
            gap: spacing.md,
            flexGrow: 1,
          }}
          ListEmptyComponent={
            listings.length === 0 ? (
              <EmptyState
                testID="agent-listings-empty"
                title="No listings yet"
                message="Create your first draft listing, upload 2 to 8 photos, and submit it for admin review."
                actionLabel="Add listing"
                actionTestID="agent-listings-empty-add"
                onAction={openCreateEditor}
              />
            ) : (
              <EmptyState
                testID="agent-listings-filter-empty"
                title="No listings in this status"
                message="Switch to another status filter or view all listings."
                actionLabel="Show all"
                actionVariant="secondary"
                actionTestID="agent-listings-show-all"
                onAction={() => setStatusFilter("all")}
              />
            )
          }
          ListFooterComponent={
            filteredListings.length > 0 ? (
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                align="center"
                style={{ paddingTop: spacing.sm }}
              >
                Sample listings are illustrative demo data.
              </AppText>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  thumbnail: {
    width: 96,
    height: 116,
  },
  thumbnailPlaceholder: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  reviewNote: {
    borderWidth: 1,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
  },
  flex1: {
    flex: 1,
  },
});
