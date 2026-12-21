import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LISTING_MAX_PHOTOS, LISTING_MIN_PHOTOS } from "@/shared/constants";
import { formatArea, formatBedsBaths, formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Divider,
  ErrorBanner,
  ErrorState,
  InputField,
  PropertyDetailSkeleton,
  StatusTag,
  type StatusTagVariant,
} from "@/shared/ui";
import {
  formatReviewDate,
  getAdminErrorMessage,
  useAdminListing,
  useReviewListing,
  type ListingReviewDecision,
} from "../useAdmin";

function getListingStatusMeta(status: string): {
  label: string;
  variant: StatusTagVariant;
} {
  switch (status) {
    case "published":
      return { label: "Published", variant: "strong" };
    case "rejected":
      return { label: "Rejected", variant: "outline" };
    case "draft":
      return { label: "Draft", variant: "muted" };
    case "archived":
      return { label: "Archived", variant: "muted" };
    case "pending_review":
    default:
      return { label: "Pending review", variant: "neutral" };
  }
}

export function AdminReviewListingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: screenWidth } = useWindowDimensions();
  const { colors, radii, spacing } = useTheme();

  const listingQuery = useAdminListing(id);
  const reviewMutation = useReviewListing();

  const [reviewNote, setReviewNote] = useState("");
  const [actionError, setActionError] = useState<string | undefined>();
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [completedDecision, setCompletedDecision] =
    useState<ListingReviewDecision | null>(null);

  const item = listingQuery.data ?? null;
  const sortedPhotos = item
    ? [...item.photos].sort((a, b) => a.position - b.position)
    : [];
  const photoCount = sortedPhotos.length;
  const canPublish = photoCount >= LISTING_MIN_PHOTOS;
  const hasCoreFacts = Boolean(
    item && item.title.trim() && item.locality.trim() && item.areaSqft > 0,
  );
  const galleryWidth = Math.max(screenWidth - spacing.pageMargin * 2, 240);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: "/(admin)/approvals",
        params: { tab: "listings" },
      });
    }
  }

  function handleGalleryScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / galleryWidth);
    if (index >= 0 && index < photoCount && index !== activePhotoIndex) {
      setActivePhotoIndex(index);
    }
  }

  async function handleDecision(decision: ListingReviewDecision) {
    if (!item) {
      return;
    }
    if (decision === "published" && !canPublish) {
      setActionError(
        `Cannot approve: at least ${LISTING_MIN_PHOTOS} photos are required.`,
      );
      return;
    }

    setActionError(undefined);
    try {
      const trimmedNote = reviewNote.trim();
      await reviewMutation.mutateAsync({
        listingId: item.id,
        decision,
        note: trimmedNote.length > 0 ? trimmedNote : undefined,
      });
      setCompletedDecision(decision);
    } catch (err) {
      setActionError(getAdminErrorMessage(err));
    }
  }

  const statusMeta = getListingStatusMeta(
    completedDecision ?? item?.status ?? "pending_review",
  );

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "android" ? "height" : "padding"}
      >
        <View
          style={[
            styles.topBar,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.sm,
              paddingBottom: spacing.md,
              borderBottomColor: colors.outlineVariant,
              gap: spacing.sm,
            },
          ]}
        >
          <View style={[styles.topBarLeft, { gap: spacing.sm }]}>
            <Pressable
              testID="admin-review-listing-back"
              accessibilityRole="button"
              accessibilityLabel="Back to approvals"
              onPress={goBack}
              style={({ pressed }) => [
                styles.backButton,
                {
                  borderRadius: radii.full,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <AppText variant="titleMd" color="onSurface">
                {"\u2190"}
              </AppText>
            </Pressable>
            <AppText
              variant="headlineMd"
              color="onBackground"
              accessibilityRole="header"
              numberOfLines={1}
            >
              Review listing
            </AppText>
          </View>

          {item ? (
            <StatusTag
              testID="admin-review-listing-status"
              label={statusMeta.label}
              variant={statusMeta.variant}
            />
          ) : null}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.lg,
              paddingBottom: spacing.xl,
              gap: spacing.lg,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {listingQuery.isLoading ? (
            <PropertyDetailSkeleton
              testID="admin-review-listing-loading"
              accessibilityLabel="Loading listing for review"
            />
          ) : listingQuery.isError ? (
            <ErrorState
              testID="admin-review-listing-error"
              title="Couldn't load listing"
              message={getAdminErrorMessage(listingQuery.error)}
              onRetry={() => {
                void listingQuery.refetch();
              }}
            />
          ) : !item ? (
            <ErrorState
              testID="admin-review-listing-not-found"
              title="Listing not found"
              message="This listing may have been removed or already updated."
              retryLabel="Back to approvals"
              onRetry={goBack}
            />
          ) : completedDecision ? (
            <Card
              testID="admin-review-listing-confirmation"
              padding="lg"
              style={{ gap: spacing.md }}
            >
              <View style={styles.confirmHeader}>
                <AppText variant="headlineMd" color="onSurface">
                  {completedDecision === "published"
                    ? "Listing published"
                    : "Listing rejected"}
                </AppText>
                <StatusTag
                  label={statusMeta.label}
                  variant={statusMeta.variant}
                />
              </View>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                {completedDecision === "published"
                  ? `${item.title} is now published and visible to buyers.`
                  : `${item.title} has been returned to ${item.agentDisplayName ?? "the agent"} with your decision.`}
              </AppText>
              {reviewNote.trim().length > 0 ? (
                <>
                  <Divider />
                  <View style={{ gap: spacing.xs }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Note saved
                    </AppText>
                    <AppText variant="bodySm" color="onSurface">
                      {reviewNote.trim()}
                    </AppText>
                  </View>
                </>
              ) : null}
              <Button
                testID="admin-review-listing-done"
                label="Back to approvals"
                onPress={() =>
                  router.replace({
                    pathname: "/(admin)/approvals",
                    params: { tab: "listings" },
                  })
                }
                fullWidth
              />
            </Card>
          ) : (
            <>
              <View
                style={[
                  styles.galleryFrame,
                  {
                    borderRadius: radii.md,
                    borderColor: colors.outlineVariant,
                    backgroundColor: colors.surfaceContainer,
                  },
                ]}
              >
                {photoCount > 0 ? (
                  <>
                    <ScrollView
                      testID="admin-review-listing-photos"
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      onMomentumScrollEnd={handleGalleryScroll}
                      accessibilityLabel={`Listing photos, ${photoCount} total`}
                    >
                      {sortedPhotos.map((photo, index) => (
                        <Image
                          key={photo.id}
                          source={{ uri: photo.publicUrl || photo.thumbUrl }}
                          accessibilityLabel={`${item.title} photo ${index + 1} of ${photoCount}`}
                          resizeMode="cover"
                          style={{
                            width: galleryWidth,
                            height: 240,
                          }}
                        />
                      ))}
                    </ScrollView>
                    <View
                      style={[
                        styles.photoCounter,
                        {
                          backgroundColor: colors.inverseSurface,
                          borderRadius: radii.full,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs,
                        },
                      ]}
                    >
                      <AppText
                        variant="labelSm"
                        color="inverseOnSurface"
                        tabular
                      >
                        {`${activePhotoIndex + 1} / ${photoCount}`}
                      </AppText>
                    </View>
                  </>
                ) : (
                  <View style={styles.emptyGallery}>
                    <AppText variant="bodyMd" color="onSurfaceVariant">
                      No photos uploaded
                    </AppText>
                    <AppText variant="labelSm" color="onSurfaceVariant" tabular>
                      {`0 / ${LISTING_MAX_PHOTOS}`}
                    </AppText>
                  </View>
                )}
              </View>

              <Card
                testID="admin-review-listing-checklist"
                style={{ gap: spacing.sm }}
              >
                <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                  Publishing checklist
                </AppText>

                <View style={[styles.checkRow, { gap: spacing.sm }]}>
                  <AppText
                    variant="titleMd"
                    color={canPublish ? "onSurface" : "error"}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {canPublish ? "\u2713" : "\u2715"}
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    color={canPublish ? "onSurface" : "error"}
                    tabular
                    style={styles.flex}
                  >
                    {canPublish
                      ? `${photoCount} / ${LISTING_MAX_PHOTOS} photos — meets minimum (${LISTING_MIN_PHOTOS}+)`
                      : `Only ${photoCount} ${photoCount === 1 ? "photo" : "photos"} — minimum ${LISTING_MIN_PHOTOS} required`}
                  </AppText>
                </View>

                <View style={[styles.checkRow, { gap: spacing.sm }]}>
                  <AppText
                    variant="titleMd"
                    color={hasCoreFacts ? "onSurface" : "error"}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {hasCoreFacts ? "\u2713" : "\u2715"}
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    color={hasCoreFacts ? "onSurface" : "error"}
                    style={styles.flex}
                  >
                    {hasCoreFacts
                      ? "Title, locality, and area provided"
                      : "Missing core listing facts"}
                  </AppText>
                </View>
              </Card>

              <Card style={{ gap: spacing.md }}>
                <View style={{ gap: spacing.xs / 2 }}>
                  <AppText variant="headlineMd" color="onSurface">
                    {item.title}
                  </AppText>
                  <AppText variant="bodyMd" color="onSurfaceVariant">
                    {`${item.propertyType} · ${item.locality}, ${item.city}`}
                  </AppText>
                </View>

                <Divider />

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelSm" color="onSurfaceVariant">
                    {item.priceHidden ? "Internal asking price" : "Asking price"}
                  </AppText>
                  <AppText variant="headlineSm" color="onSurface" tabular>
                    {formatPrice(item.priceRupees)}
                  </AppText>
                  {item.priceHidden ? (
                    <AppText variant="bodySm" color="onSurfaceVariant">
                      {'Hidden from buyers — displays as "Price on request"'}
                    </AppText>
                  ) : null}
                </View>

                <Divider />

                <View style={[styles.specsGrid, { gap: spacing.md }]}>
                  <View style={[styles.specCell, { gap: spacing.xs / 2 }]}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Area
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {`${formatArea(item.areaSqft, "sqft")} (${formatArea(item.areaSqft, "sqyd")})`}
                    </AppText>
                  </View>

                  <View style={[styles.specCell, { gap: spacing.xs / 2 }]}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Configuration
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {formatBedsBaths(item.bedrooms, item.bathrooms) || "—"}
                    </AppText>
                  </View>

                  <View style={[styles.specCell, { gap: spacing.xs / 2 }]}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Assigned agent
                    </AppText>
                    <AppText variant="bodySm" color="onSurface">
                      {`${item.agentDisplayName ?? "Agent"} · ${item.agencyName ?? "Independent"}`}
                    </AppText>
                  </View>

                  <View style={[styles.specCell, { gap: spacing.xs / 2 }]}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Submitted
                    </AppText>
                    <AppText variant="bodySm" color="onSurface" tabular>
                      {formatReviewDate(item.createdAt, true)}
                    </AppText>
                  </View>
                </View>

                {item.features.length > 0 ? (
                  <>
                    <Divider />
                    <View style={{ gap: spacing.sm }}>
                      <AppText variant="labelSm" color="onSurfaceVariant">
                        Features
                      </AppText>
                      <View style={[styles.tagWrap, { gap: spacing.xs }]}>
                        {item.features.map((feature) => (
                          <StatusTag
                            key={feature}
                            label={feature}
                            variant="muted"
                          />
                        ))}
                      </View>
                    </View>
                  </>
                ) : null}

                <Divider />

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelSm" color="onSurfaceVariant">
                    Description
                  </AppText>
                  <AppText variant="bodySm" color="onSurface">
                    {item.description || "No description provided."}
                  </AppText>
                </View>
              </Card>

              {item.reviewNote ? (
                <Card variant="muted" style={{ gap: spacing.xs }}>
                  <AppText variant="labelSm" color="onSurfaceVariant">
                    Previous review note
                  </AppText>
                  <AppText variant="bodySm" color="onSurface">
                    {item.reviewNote}
                  </AppText>
                </Card>
              ) : null}

              <InputField
                testID="admin-review-listing-note"
                label="Review note (optional)"
                placeholder="Explain what the agent should fix before resubmitting"
                multiline
                value={reviewNote}
                onChangeText={setReviewNote}
                editable={!reviewMutation.isPending}
              />

              {actionError ? (
                <ErrorBanner
                  testID="admin-review-listing-action-error"
                  message={actionError}
                  onDismiss={() => setActionError(undefined)}
                />
              ) : null}
            </>
          )}
        </ScrollView>

        {item && !completedDecision ? (
          <View
            style={[
              styles.decisionBar,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderTopColor: colors.outlineVariant,
                paddingHorizontal: spacing.pageMargin,
                paddingVertical: spacing.md,
                gap: spacing.sm,
              },
            ]}
          >
            {!canPublish ? (
              <AppText variant="labelSm" color="error" align="center">
                {`Cannot approve: at least ${LISTING_MIN_PHOTOS} photos are required.`}
              </AppText>
            ) : null}
            <View style={[styles.buttonRow, { gap: spacing.md }]}>
              <Button
                testID="admin-review-listing-reject"
                label="Reject"
                variant="secondary"
                onPress={() => {
                  void handleDecision("rejected");
                }}
                loading={
                  reviewMutation.isPending &&
                  reviewMutation.variables?.decision === "rejected"
                }
                disabled={reviewMutation.isPending}
                style={styles.rejectButton}
              />
              <Button
                testID="admin-review-listing-approve"
                label="Approve & Publish"
                variant="primary"
                onPress={() => {
                  void handleDecision("published");
                }}
                loading={
                  reviewMutation.isPending &&
                  reviewMutation.variables?.decision === "published"
                }
                disabled={!canPublish || reviewMutation.isPending}
                style={styles.approveButton}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  topBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
  },
  galleryFrame: {
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
    minHeight: 200,
  },
  photoCounter: {
    position: "absolute",
    bottom: 12,
    right: 12,
  },
  emptyGallery: {
    height: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  specsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  specCell: {
    width: "47%",
  },
  tagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  confirmHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  decisionBar: {
    borderTopWidth: 1,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  rejectButton: {
    flex: 1,
  },
  approveButton: {
    flex: 1.3,
  },
});
