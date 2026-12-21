import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import type { BuyerInquiry } from "@/data/inquiries";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  CompactRowSkeleton,
  Divider,
  EmptyState,
  ErrorState,
  SignInGate,
  StatusTag,
} from "@/shared/ui";
import {
  getInquiryErrorMessage,
  useInquiryAuthState,
  useMyInquiries,
} from "../useInquiries";

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return iso.slice(0, 10);
  }
}

export function BuyerMyInquiriesScreen() {
  const router = useRouter();
  const { colors, fonts, radii, spacing } = useTheme();

  const authQuery = useInquiryAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const inquiriesQuery = useMyInquiries(isSignedIn);

  const items = inquiriesQuery.data ?? [];

  const handleOpenListing = (listingId: string) => {
    router.push(
      `/(buyer)/listings/${encodeURIComponent(listingId)}` as Href,
    );
  };

  const renderInquiryCard = ({ item }: { item: BuyerInquiry }) => {
    const dateLabel = formatShortDate(item.createdAt);
    const locationParts = [item.listingLocality, item.listingCity].filter(
      (part): part is NonNullable<typeof part> => Boolean(part),
    );
    const metaLine = locationParts.join(", ");

    return (
      <Card
        testID={`buyer-inquiry-card-${item.id}`}
        padding="md"
        onPress={() => handleOpenListing(item.listingId)}
        accessibilityLabel={
          metaLine
            ? `Inquiry for ${item.listingTitle} in ${metaLine}. Tap to view residence.`
            : `Inquiry for ${item.listingTitle}. Tap to view residence.`
        }
        style={{ gap: spacing.md }}
      >
        <View style={[styles.cardTop, { gap: spacing.md }]}>
          {item.listingCoverThumbUrl ? (
            <Image
              source={{ uri: item.listingCoverThumbUrl }}
              accessibilityLabel={item.listingTitle}
              style={[
                styles.thumb,
                {
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceContainer,
                },
              ]}
            />
          ) : (
            <View
              style={[
                styles.thumb,
                styles.thumbPlaceholder,
                {
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                },
              ]}
            >
              <AppText variant="headlineSm" color="onSurfaceVariant">
                M
              </AppText>
            </View>
          )}

          <View style={[styles.flex1, { gap: spacing.xs }]}>
            <View style={[styles.titleRow, { gap: spacing.sm }]}>
              <AppText
                variant="headlineSm"
                color="onSurface"
                numberOfLines={1}
                style={styles.flex1}
              >
                {item.listingTitle}
              </AppText>
              {dateLabel ? (
                <AppText variant="labelMd" color="onSurfaceVariant" tabular>
                  {dateLabel}
                </AppText>
              ) : null}
            </View>
            {metaLine ? (
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                numberOfLines={1}
              >
                {metaLine}
              </AppText>
            ) : null}
          </View>
        </View>

        <Divider />

        <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={3}>
          &ldquo;{item.message}&rdquo;
        </AppText>

        <View style={[styles.footerRow, { gap: spacing.sm }]}>
          <View style={[styles.tagsWrap, { gap: spacing.xs }]}>
            <StatusTag
              label={item.buyerEmailVerified ? "Verified" : "Unverified"}
              variant={item.buyerEmailVerified ? "outline" : "neutral"}
            />
            {item.isDuplicate ? (
              <StatusTag label="Duplicate" variant="muted" />
            ) : null}
          </View>

          <AppText
            variant="labelMd"
            color="onSurface"
            style={{ textDecorationLine: "underline" }}
          >
            View residence
          </AppText>
        </View>
      </Card>
    );
  };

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
        {"My "}
        <AppText
          variant="displayLgMobile"
          color="onBackground"
          italic
          style={{ fontFamily: fonts.displayItalic }}
        >
          inquiries
        </AppText>
      </AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Your submitted requests to verified agencies.
      </AppText>
    </View>
  );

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
          <CompactRowSkeleton testID="buyer-inquiries-skeleton-1" />
          <CompactRowSkeleton testID="buyer-inquiries-skeleton-2" />
          <CompactRowSkeleton testID="buyer-inquiries-skeleton-3" />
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
            testID="buyer-inquiries-auth-error"
            title="Couldn't load inquiries"
            message={getInquiryErrorMessage(authQuery.error)}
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
            testID="buyer-inquiries-sign-in-gate"
            mode="inline"
            reason="inquiry"
            title="Sign in to view your inquiries"
            description="Keep a record of every residence inquiry you have submitted."
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (inquiriesQuery.isLoading) {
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
          <CompactRowSkeleton testID="buyer-inquiries-loading-1" />
          <CompactRowSkeleton testID="buyer-inquiries-loading-2" />
          <CompactRowSkeleton testID="buyer-inquiries-loading-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (inquiriesQuery.isError) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={{ paddingHorizontal: spacing.pageMargin }}>
          {listHeader}
          <ErrorState
            testID="buyer-inquiries-error"
            title="Couldn't load inquiries"
            message={getInquiryErrorMessage(inquiriesQuery.error)}
            onRetry={() => {
              void inquiriesQuery.refetch();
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
        testID="buyer-inquiries-list"
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderInquiryCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <EmptyState
            testID="buyer-inquiries-empty"
            title="No inquiries yet"
            message="When you send an inquiry on a residence, it will appear here for your records."
            actionLabel="Browse residences"
            onAction={() => router.push("/(buyer)/results")}
          />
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
            refreshing={inquiriesQuery.isRefetching}
            onRefresh={() => {
              void inquiriesQuery.refetch();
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
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  thumb: {
    width: 64,
    height: 64,
  },
  thumbPlaceholder: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  tagsWrap: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    flexShrink: 1,
  },
});
