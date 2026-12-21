import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import {
  formatArea,
  formatIndianNumber,
  formatPrice,
  formatPricePerSqFt,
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
  PropertyDetailSkeleton,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getSearchErrorMessage,
  useListingValuation,
  usePublicListingDetail,
  useRecordListingView,
  useSavedIds,
  useSearchAuthState,
  useToggleSaved,
} from "../useSearch";

interface GalleryItem {
  id: string;
  publicUrl: string;
  thumbUrl: string;
}

const DESCRIPTION_COLLAPSE_THRESHOLD = 180;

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

export function BuyerPropertyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const listingId = Array.isArray(id) ? id[0] : id;
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, isDark, radii, spacing } = useTheme();

  const detailQuery = usePublicListingDetail(listingId);
  const valuationQuery = useListingValuation(detailQuery.data?.id);
  const authQuery = useSearchAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const savedIdsQuery = useSavedIds(isSignedIn);
  const toggleSavedMutation = useToggleSaved();
  const recordViewMutation = useRecordListingView();
  const { mutate: mutateRecordView } = recordViewMutation;

  const [activeIndex, setActiveIndex] = useState(0);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [saveGateOpen, setSaveGateOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const galleryRef = useRef<FlatList<GalleryItem>>(null);
  const recordedListingIdRef = useRef<string | null>(null);

  const detail = detailQuery.data;
  const scrimBg = isDark ? colors.surfaceContainerLowest : colors.primaryContainer;
  const isSaved = Boolean(
    detail && (savedIdsQuery.data ?? []).includes(detail.id),
  );
  const isSaving =
    Boolean(detail) &&
    toggleSavedMutation.isPending &&
    toggleSavedMutation.variables?.listingId === detail?.id;

  useEffect(() => {
    const resolvedId = detail?.id;
    if (!resolvedId || recordedListingIdRef.current === resolvedId) {
      return;
    }
    recordedListingIdRef.current = resolvedId;
    mutateRecordView(resolvedId);
  }, [detail?.id, mutateRecordView]);

  const handleToggleSave = () => {
    if (!detail) {
      return;
    }
    if (!isSignedIn) {
      setSaveGateOpen(true);
      return;
    }
    setSaveError(null);
    toggleSavedMutation.mutate(
      { listingId: detail.id, shouldSave: !isSaved },
      {
        onError: (err) => {
          setSaveError(getSearchErrorMessage(err));
        },
      },
    );
  };

  const galleryPhotos: GalleryItem[] = useMemo(() => {
    if (!detail) {
      return [];
    }
    if (detail.photos.length > 0) {
      return [...detail.photos]
        .sort((a, b) => a.position - b.position)
        .map((photo) => ({
          id: photo.id,
          publicUrl: photo.publicUrl,
          thumbUrl: photo.thumbUrl,
        }));
    }
    if (detail.coverPhotoUrl || detail.coverThumbUrl) {
      const url = detail.coverPhotoUrl ?? detail.coverThumbUrl ?? "";
      return [
        {
          id: "cover",
          publicUrl: url,
          thumbUrl: detail.coverThumbUrl ?? url,
        },
      ];
    }
    return [];
  }, [detail]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(buyer)/results");
    }
  };

  const handleGalleryScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (screenWidth <= 0) {
      return;
    }
    const nextIdx = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
    const clamped = Math.max(0, Math.min(nextIdx, galleryPhotos.length - 1));
    setActiveIndex(clamped);
  };

  const jumpToPhoto = (index: number) => {
    setActiveIndex(index);
    galleryRef.current?.scrollToIndex({ index, animated: true });
  };

  const handleSendInquiry = () => {
    if (!listingId) {
      return;
    }
    // T1.4 owns `app/(buyer)/listings/[id]/inquire.tsx` and gates signed-out users.
    const inquireHref = `/(buyer)/listings/${encodeURIComponent(listingId)}/inquire` as Href;
    router.push(inquireHref);
  };

  if (!listingId) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[
          styles.safe,
          {
            backgroundColor: colors.background,
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
          },
        ]}
      >
        <EmptyState
          testID="buyer-detail-missing"
          title="Residence not found"
          message="This listing link appears to be incomplete."
          actionLabel="Back to search"
          onAction={handleBack}
        />
      </SafeAreaView>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[
          styles.safe,
          {
            backgroundColor: colors.background,
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            gap: spacing.lg,
          },
        ]}
      >
        <Pressable
          testID="buyer-detail-back-loading"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleBack}
          style={[
            styles.floatingBackInline,
            {
              borderRadius: radii.full,
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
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
        <PropertyDetailSkeleton testID="buyer-detail-skeleton" />
      </SafeAreaView>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[
          styles.safe,
          {
            backgroundColor: colors.background,
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            gap: spacing.lg,
          },
        ]}
      >
        <Pressable
          testID="buyer-detail-back-error"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleBack}
          style={[
            styles.floatingBackInline,
            {
              borderRadius: radii.full,
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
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
        <ErrorState
          testID="buyer-detail-error"
          title="Couldn't load residence"
          message={
            detailQuery.error
              ? getSearchErrorMessage(detailQuery.error)
              : "This residence may no longer be published."
          }
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  const priceLabel = formatPrice(detail.priceRupees, {
    priceHidden: detail.priceHidden,
  });
  const pricePerSqFt = detail.priceHidden
    ? null
    : formatPricePerSqFt(detail.priceRupees, detail.areaSqft, {
        priceHidden: detail.priceHidden,
      });
  const areaLabel = formatArea(detail.areaSqft);
  const canCollapseDescription =
    detail.description.trim().length > DESCRIPTION_COLLAPSE_THRESHOLD;
  const displayIndex = galleryPhotos.length > 0 ? activeIndex + 1 : 0;

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.flex1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: spacing.section }}
      >
        <View
          style={[
            styles.galleryContainer,
            { backgroundColor: colors.surfaceContainer },
          ]}
        >
          {galleryPhotos.length > 0 ? (
            <FlatList
              ref={galleryRef}
              testID="buyer-detail-gallery"
              data={galleryPhotos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              onMomentumScrollEnd={handleGalleryScrollEnd}
              getItemLayout={(_, index) => ({
                length: screenWidth,
                offset: screenWidth * index,
                index,
              })}
              renderItem={({ item, index }) => (
                <View style={{ width: screenWidth, height: 340 }}>
                  <Image
                    source={{ uri: item.publicUrl }}
                    accessibilityLabel={`${detail.title} photo ${index + 1} of ${galleryPhotos.length}`}
                    resizeMode="cover"
                    style={styles.galleryImage}
                  />
                </View>
              )}
            />
          ) : (
            <View style={styles.galleryPlaceholder}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Photo pending
              </AppText>
            </View>
          )}

          <Pressable
            testID="buyer-detail-back"
            accessibilityRole="button"
            accessibilityLabel="Back to results"
            onPress={handleBack}
            style={({ pressed }) => [
              styles.floatingBack,
              {
                top: Math.max(insets.top, spacing.md) + spacing.xs,
                left: spacing.pageMargin,
                borderRadius: radii.full,
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                opacity: pressed ? 0.8 : 1,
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

          <Pressable
            testID="buyer-detail-save"
            accessibilityRole="button"
            accessibilityLabel={
              isSaved ? "Remove from saved" : "Save residence"
            }
            accessibilityState={{ selected: isSaved, busy: isSaving }}
            disabled={isSaving}
            onPress={handleToggleSave}
            style={({ pressed }) => [
              styles.floatingSave,
              {
                top: Math.max(insets.top, spacing.md) + spacing.xs,
                right: spacing.pageMargin,
                borderRadius: radii.full,
                backgroundColor: isSaved
                  ? colors.primary
                  : colors.surfaceContainerLow,
                borderColor: isSaved ? colors.primary : colors.outlineVariant,
                opacity: isSaving ? 0.65 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <BookmarkGlyph
              saved={isSaved}
              strokeColor={isSaved ? colors.onPrimary : colors.onSurface}
              cutoutColor={
                isSaved ? colors.primary : colors.surfaceContainerLow
              }
            />
          </Pressable>

          {galleryPhotos.length > 0 ? (
            <View
              testID="buyer-detail-photo-counter"
              accessibilityLabel={`Photo ${displayIndex} of ${galleryPhotos.length}`}
              style={[
                styles.counterPill,
                {
                  bottom: spacing.md,
                  right: spacing.pageMargin,
                  borderRadius: radii.full,
                  backgroundColor: scrimBg,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <AppText variant="labelMd" color="onPrimaryContainer" tabular>
                {`${displayIndex} / ${galleryPhotos.length}`}
              </AppText>
            </View>
          ) : null}
        </View>

        {galleryPhotos.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.md,
              gap: spacing.sm,
            }}
          >
            {galleryPhotos.map((photo, index) => {
              const selected = index === activeIndex;
              return (
                <Pressable
                  key={photo.id}
                  testID={`buyer-detail-thumb-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Show photo ${index + 1} of ${galleryPhotos.length}`}
                  accessibilityState={{ selected }}
                  onPress={() => jumpToPhoto(index)}
                  style={[
                    styles.thumbFrame,
                    {
                      borderRadius: radii.sm,
                      borderColor: selected
                        ? colors.primary
                        : colors.outlineVariant,
                      borderWidth: selected ? 2 : 1,
                      opacity: selected ? 1 : 0.72,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: photo.thumbUrl }}
                    resizeMode="cover"
                    style={styles.thumbImage}
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
            gap: spacing.xl,
          }}
        >
          {saveError ? (
            <ErrorBanner
              testID="buyer-detail-save-error"
              message={saveError}
              onDismiss={() => setSaveError(null)}
            />
          ) : null}

          <View style={{ gap: spacing.md }}>
            <View style={styles.locationRow}>
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                style={styles.flex1}
                numberOfLines={1}
              >
                {`${detail.locality}, ${detail.city}`}
              </AppText>
              <StatusTag label={detail.propertyType} variant="neutral" />
            </View>

            <AppText
              variant="displayLgMobile"
              color="onBackground"
              accessibilityRole="header"
            >
              {detail.title}
            </AppText>

            <View style={{ gap: spacing.xs }}>
              <AppText
                variant="headlineLg"
                color="onSurface"
                tabular={!detail.priceHidden}
                testID="buyer-detail-price"
              >
                {priceLabel}
              </AppText>
              {pricePerSqFt ? (
                <AppText
                  variant="bodySm"
                  color="onSurfaceVariant"
                  tabular
                  testID="buyer-detail-price-sqft"
                >
                  {pricePerSqFt}
                </AppText>
              ) : null}
            </View>

            <View>
              <Divider />
              <View
                style={[
                  styles.specsBar,
                  { paddingVertical: spacing.lg },
                ]}
              >
                <View style={styles.specCol}>
                  <AppText variant="titleMd" color="onSurface" tabular>
                    {String(detail.bedrooms)}
                  </AppText>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Bedrooms
                  </AppText>
                </View>

                <Divider orientation="vertical" />

                <View style={styles.specCol}>
                  <AppText variant="titleMd" color="onSurface" tabular>
                    {String(detail.bathrooms)}
                  </AppText>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Bathrooms
                  </AppText>
                </View>

                <Divider orientation="vertical" />

                <View style={styles.specCol}>
                  <AppText
                    variant="titleMd"
                    color="onSurface"
                    tabular
                    numberOfLines={1}
                  >
                    {areaLabel}
                  </AppText>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Area
                  </AppText>
                </View>
              </View>
              <Divider />
            </View>
          </View>

          {detail.description.trim().length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="headlineMd" color="onSurface">
                About this residence
              </AppText>
              <AppText
                variant="bodyMd"
                color="onSurfaceVariant"
                numberOfLines={
                  canCollapseDescription && !aboutExpanded ? 4 : undefined
                }
              >
                {detail.description}
              </AppText>
              {canCollapseDescription ? (
                <Pressable
                  testID="buyer-detail-about-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    aboutExpanded ? "Show less description" : "Read more"
                  }
                  onPress={() => setAboutExpanded((prev) => !prev)}
                  style={styles.inlineLinkBtn}
                >
                  <AppText
                    variant="labelMd"
                    color="onSurface"
                    style={styles.underline}
                  >
                    {aboutExpanded ? "Show less" : "Read more"}
                  </AppText>
                </Pressable>
              ) : null}
              <Divider spacing={spacing.sm} />
            </View>
          ) : null}

          {detail.features.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              <AppText variant="headlineMd" color="onSurface">
                Features
              </AppText>
              <View style={[styles.featuresGrid, { rowGap: spacing.md }]}>
                {detail.features.map((feature) => (
                  <View
                    key={feature}
                    style={[styles.featureItem, { gap: spacing.sm }]}
                  >
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                      style={[
                        styles.featureDash,
                        { backgroundColor: colors.warmTaupe },
                      ]}
                    />
                    <AppText
                      variant="bodySm"
                      color="onSurface"
                      style={styles.flex1}
                    >
                      {feature}
                    </AppText>
                  </View>
                ))}
              </View>
              <Divider spacing={spacing.sm} />
            </View>
          ) : null}

          <View style={{ gap: spacing.xs }}>
            <AppText variant="headlineMd" color="onSurface">
              Location
            </AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              {`${detail.locality}, ${detail.city}`}
            </AppText>
          </View>

          <Card
            testID="buyer-detail-valuation-card"
            style={{ gap: spacing.md }}
          >
            <View style={styles.valuationHeader}>
              <AppText
                variant="headlineSm"
                color="onSurface"
                style={styles.flex1}
              >
                Demo Valuation Estimate
              </AppText>
              <StatusTag
                testID="buyer-detail-valuation-tag"
                label="Demo estimate"
                variant="outline"
              />
            </View>

            {valuationQuery.isLoading ? (
              <View
                testID="buyer-detail-valuation-loading"
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="Loading demo valuation estimate"
                style={{ gap: spacing.sm }}
              >
                <SkeletonBlock
                  width="50%"
                  height={28}
                  borderRadius={radii.sm}
                  tone="high"
                />
                <SkeletonBlock
                  width="66%"
                  height={16}
                  borderRadius={radii.sm}
                />
                <SkeletonBlock
                  width="80%"
                  height={14}
                  borderRadius={radii.sm}
                />
              </View>
            ) : valuationQuery.isError ? (
              <View
                testID="buyer-detail-valuation-error"
                style={{ gap: spacing.sm }}
              >
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Couldn&apos;t load the demo estimate right now.
                </AppText>
                <Button
                  testID="buyer-detail-valuation-retry"
                  label="Retry estimate"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    void valuationQuery.refetch();
                  }}
                />
              </View>
            ) : valuationQuery.data &&
              !valuationQuery.data.insufficientSample &&
              valuationQuery.data.sampleCount >=
                valuationQuery.data.minSampleSize &&
              valuationQuery.data.avgPricePerSqft !== null &&
              valuationQuery.data.estimatedRupees !== null ? (
              <View
                testID="buyer-detail-valuation-content"
                style={{ gap: spacing.sm }}
              >
                <AppText
                  variant="headlineLg"
                  color="onSurface"
                  tabular
                  testID="buyer-detail-valuation-amount"
                >
                  {formatPrice(valuationQuery.data.estimatedRupees)}
                </AppText>
                <AppText
                  variant="bodyMd"
                  color="onSurface"
                  tabular
                  testID="buyer-detail-valuation-sqft"
                >
                  {`₹${formatIndianNumber(BigInt(valuationQuery.data.avgPricePerSqft))} / sq ft`}
                </AppText>
                <Divider spacing={spacing.xs} />
                <AppText
                  variant="bodySm"
                  color="onSurfaceVariant"
                  tabular
                  testID="buyer-detail-valuation-sample"
                >
                  {`Sample: ${valuationQuery.data.sampleCount} published listings in ${valuationQuery.data.city} (${valuationQuery.data.propertyType})`}
                </AppText>
                {detail.priceHidden ? (
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Asking price is hidden for this residence (Price on
                    request).
                  </AppText>
                ) : null}
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Formula-based demo estimate using visible-price sample
                  listings only. Not an appraisal.
                </AppText>
              </View>
            ) : (
              <View
                testID="buyer-detail-valuation-insufficient"
                style={{ gap: spacing.xs }}
              >
                <AppText variant="titleMd" color="onSurface">
                  Insufficient sample
                </AppText>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  {valuationQuery.data
                    ? `Sample: ${valuationQuery.data.sampleCount} published listings in ${valuationQuery.data.city} (${valuationQuery.data.propertyType})`
                    : "Not enough visible-price sample listings to calculate a demo estimate."}
                </AppText>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Formula-based demo estimate using visible-price sample
                  listings only. Not an appraisal.
                </AppText>
              </View>
            )}
          </Card>

          <View style={{ gap: spacing.md }}>
            <Card
              testID="buyer-detail-advisor-card"
              style={{ gap: spacing.sm }}
            >
              <View style={styles.advisorHeader}>
                <View style={[styles.flex1, { gap: spacing.xs }]}>
                  <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                    Listed by
                  </AppText>
                  {detail.agentDisplayName ? (
                    <AppText variant="headlineSm" color="onSurface">
                      {detail.agentDisplayName}
                    </AppText>
                  ) : null}
                  {detail.agencyName ? (
                    <AppText variant="bodySm" color="onSurfaceVariant">
                      {detail.agencyName}
                    </AppText>
                  ) : null}
                </View>

                <StatusTag label="Verified agency" variant="neutral" />
              </View>

              {detail.agencyReraNumber ? (
                <>
                  <Divider />
                  <AppText
                    variant="labelMd"
                    color="onSurfaceVariant"
                    tabular
                    testID="buyer-detail-rera"
                  >
                    {`Demo RERA: ${detail.agencyReraNumber}`}
                  </AppText>
                </>
              ) : null}
            </Card>

            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              align="center"
              testID="buyer-detail-demo-notice"
            >
              Sample listing for demonstration purposes only.
            </AppText>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.stickyBar,
          {
            backgroundColor: colors.surfaceContainerLow,
            borderTopColor: colors.outlineVariant,
            borderTopWidth: 1,
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md),
            gap: spacing.lg,
          },
        ]}
      >
        <View style={styles.stickyPriceCol}>
          <AppText variant="labelMd" color="onSurfaceVariant">
            Guide price
          </AppText>
          <AppText
            variant="headlineSm"
            color="onSurface"
            tabular={!detail.priceHidden}
            numberOfLines={1}
          >
            {priceLabel}
          </AppText>
        </View>

        <Button
          testID="buyer-detail-send-inquiry"
          label="Send inquiry"
          onPress={handleSendInquiry}
          style={styles.stickyCta}
        />
      </View>

      <SignInGate
        testID="buyer-detail-sign-in-gate"
        visible={saveGateOpen}
        mode="modal"
        reason="save"
        bottomInset={insets.bottom}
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
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  galleryContainer: {
    width: "100%",
    height: 340,
    position: "relative",
  },
  galleryImage: {
    width: "100%",
    height: "100%",
  },
  galleryPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingBack: {
    position: "absolute",
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingSave: {
    position: "absolute",
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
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
  floatingBackInline: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  counterPill: {
    position: "absolute",
  },
  thumbFrame: {
    width: 68,
    height: 52,
    overflow: "hidden",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  specsBar: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  specCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 4,
  },
  inlineLinkBtn: {
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
  },
  underline: {
    textDecorationLine: "underline",
  },
  featuresGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  featureItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 12,
  },
  featureDash: {
    width: 10,
    height: 1.5,
    flexShrink: 0,
  },
  valuationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  advisorHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  stickyBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stickyPriceCol: {
    flexShrink: 1,
    minWidth: 112,
    gap: 2,
  },
  stickyCta: {
    flex: 1,
  },
});
