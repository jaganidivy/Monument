import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { OwnerRequest } from "@/data/owner-requests";
import { formatArea, formatBedsBaths, formatPrice } from "@/shared/format";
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
  getOwnerRequestErrorMessage,
  useMyOwnerRequests,
  useOwnerAuthState,
} from "../useOwnerRequests";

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

export function OwnerMyRequestsScreen() {
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const authQuery = useOwnerAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const requestsQuery = useMyOwnerRequests(isSignedIn);

  const items = requestsQuery.data ?? [];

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
        My requests
      </AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Your submitted requests sent as Vendor Leads.
      </AppText>
    </View>
  );

  const renderRequestCard = ({ item }: { item: OwnerRequest }) => {
    const dateLabel = formatShortDate(item.createdAt);
    const bedsBaths = formatBedsBaths(item.bedrooms, item.bathrooms);
    const specsParts = [
      item.propertyType,
      bedsBaths || null,
      formatArea(item.areaSqft),
    ].filter((part): part is string => Boolean(part));
    const hasMatches = item.matchedAgentsCount > 0;
    const matchLabel = hasMatches
      ? `Vendor Lead · ${item.matchedAgentsCount} ${item.matchedAgentsCount === 1 ? "agency" : "agencies"} matched`
      : "Awaiting city agencies";
    const priceLabel = item.estimatedPriceRupees
      ? `Est. ${formatPrice(item.estimatedPriceRupees)}`
      : "Price not specified";

    return (
      <Card
        testID={`owner-request-card-${item.id}`}
        padding="md"
        style={{ gap: spacing.md }}
      >
        <View style={[styles.headerRow, { gap: spacing.sm }]}>
          <View style={[styles.flex1, { gap: 2 }]}>
            <AppText
              variant="headlineSm"
              color="onSurface"
              numberOfLines={1}
            >
              {item.locality}, {item.city}
            </AppText>
            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              tabular
              numberOfLines={1}
            >
              {specsParts.join(" · ")}
            </AppText>
          </View>
          {dateLabel ? (
            <AppText variant="labelSm" color="onSurfaceVariant" tabular>
              {dateLabel}
            </AppText>
          ) : null}
        </View>

        <View style={[styles.metaRow, { gap: spacing.sm }]}>
          <AppText variant="titleMd" color="onSurface" tabular>
            {priceLabel}
          </AppText>
          <StatusTag
            testID={`owner-request-match-${item.id}`}
            label={matchLabel}
            variant={hasMatches ? "outline" : "neutral"}
            tabular
          />
          {!item.ownerEmailVerified ? (
            <StatusTag
              testID={`owner-request-unverified-${item.id}`}
              label="Unverified email"
              variant="muted"
            />
          ) : null}
        </View>

        {item.description.trim().length > 0 ? (
          <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={3}>
            {item.description}
          </AppText>
        ) : null}

        <Divider />

        <AppText variant="labelSm" color="onSurfaceVariant">
          {hasMatches
            ? `Sent to approved agencies in ${item.city}`
            : `No approved agencies matched in ${item.city} yet`}
        </AppText>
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
          <CompactRowSkeleton testID="owner-requests-skeleton-1" />
          <CompactRowSkeleton testID="owner-requests-skeleton-2" />
          <CompactRowSkeleton testID="owner-requests-skeleton-3" />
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
            testID="owner-requests-auth-error"
            title="Couldn't load requests"
            message={getOwnerRequestErrorMessage(authQuery.error)}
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
            testID="owner-requests-sign-in-gate"
            mode="inline"
            reason="custom"
            title="Sign in to view your requests"
            description="Track property requests routed as Vendor Leads to verified agencies in your city."
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (requestsQuery.isLoading) {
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
          <CompactRowSkeleton testID="owner-requests-loading-1" />
          <CompactRowSkeleton testID="owner-requests-loading-2" />
          <CompactRowSkeleton testID="owner-requests-loading-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (requestsQuery.isError) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={{ paddingHorizontal: spacing.pageMargin }}>
          {listHeader}
          <ErrorState
            testID="owner-requests-error"
            title="Couldn't load requests"
            message={getOwnerRequestErrorMessage(requestsQuery.error)}
            onRetry={() => {
              void requestsQuery.refetch();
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
        testID="owner-requests-list"
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderRequestCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <EmptyState
            testID="owner-requests-empty"
            title="No requests yet"
            message="Share your property details and Monument will forward your request as a Vendor Lead to verified agencies in your city."
            actionLabel="Submit your first property request"
            onAction={() => router.push("/(owner)")}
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
            refreshing={requestsQuery.isRefetching}
            onRefresh={() => {
              void requestsQuery.refetch();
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
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
