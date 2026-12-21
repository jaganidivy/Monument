import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Divider,
  ErrorState,
  SkeletonBlock,
} from "@/shared/ui";
import { getAdminErrorMessage, useAdminOverviewTotals } from "../useAdmin";

function OverviewSkeleton() {
  const { radii, spacing } = useTheme();

  return (
    <View
      testID="admin-overview-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading platform overview"
      style={{ gap: spacing.xl }}
    >
      <View style={{ gap: spacing.sm }}>
        <SkeletonBlock width={140} height={14} borderRadius={radii.sm} />
        <View style={[styles.gridRow, { gap: spacing.md }]}>
          <View style={styles.flex1}>
            <SkeletonBlock height={96} borderRadius={radii.md} tone="high" />
          </View>
          <View style={styles.flex1}>
            <SkeletonBlock height={96} borderRadius={radii.md} />
          </View>
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SkeletonBlock width={132} height={14} borderRadius={radii.sm} />
        <View style={[styles.gridRow, { gap: spacing.md }]}>
          <View style={styles.flex1}>
            <SkeletonBlock height={84} borderRadius={radii.md} />
          </View>
          <View style={styles.flex1}>
            <SkeletonBlock height={84} borderRadius={radii.md} />
          </View>
        </View>
        <View style={[styles.gridRow, { gap: spacing.md }]}>
          <View style={styles.flex1}>
            <SkeletonBlock height={84} borderRadius={radii.md} />
          </View>
          <View style={styles.flex1}>
            <SkeletonBlock height={84} borderRadius={radii.md} />
          </View>
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SkeletonBlock width={110} height={14} borderRadius={radii.sm} />
        <SkeletonBlock height={112} borderRadius={radii.md} />
      </View>
    </View>
  );
}

export function AdminOverviewScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const overviewQuery = useAdminOverviewTotals();

  const totals = overviewQuery.data;
  const totalPending = totals
    ? totals.pendingListings + totals.pendingAgents
    : 0;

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
            paddingTop: spacing.xl,
            paddingBottom: spacing.section,
            gap: spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={overviewQuery.isRefetching}
            onRefresh={() => {
              void overviewQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            {"Platform activity summary · Demo data"}
          </AppText>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            Overview
          </AppText>
        </View>

        {overviewQuery.isLoading ? (
          <OverviewSkeleton />
        ) : overviewQuery.isError ? (
          <ErrorState
            testID="admin-overview-error"
            title="Couldn't load overview"
            message={getAdminErrorMessage(overviewQuery.error)}
            onRetry={() => {
              void overviewQuery.refetch();
            }}
          />
        ) : totals ? (
          <View style={{ gap: spacing.xl }}>
            <View style={{ gap: spacing.sm }}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Pending reviews
              </AppText>
              <View style={[styles.gridRow, { gap: spacing.md }]}>
                <Pressable
                  testID="admin-overview-pending-listings"
                  accessibilityRole="button"
                  accessibilityLabel={`Pending listings, ${totals.pendingListings}. Open approvals queue.`}
                  onPress={() =>
                    router.push({
                      pathname: "/(admin)/approvals",
                      params: { tab: "listings" },
                    })
                  }
                  style={({ pressed }) => [
                    styles.heroCard,
                    {
                      backgroundColor: colors.inverseSurface,
                      borderRadius: radii.md,
                      padding: spacing.lg,
                      gap: spacing.sm,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <AppText
                    variant="headlineLg"
                    color="inverseOnSurface"
                    tabular
                  >
                    {String(totals.pendingListings)}
                  </AppText>
                  <View style={styles.cardFooterRow}>
                    <AppText variant="labelMd" color="inverseOnSurface">
                      Pending listings
                    </AppText>
                    <AppText
                      variant="titleMd"
                      color="inverseOnSurface"
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    >
                      {"\u2192"}
                    </AppText>
                  </View>
                </Pressable>

                <Pressable
                  testID="admin-overview-pending-agents"
                  accessibilityRole="button"
                  accessibilityLabel={`Pending agents, ${totals.pendingAgents}. Open agent approvals queue.`}
                  onPress={() =>
                    router.push({
                      pathname: "/(admin)/approvals",
                      params: { tab: "agents" },
                    })
                  }
                  style={({ pressed }) => [
                    styles.heroCard,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: colors.outlineVariant,
                      borderWidth: 1,
                      borderRadius: radii.md,
                      padding: spacing.lg,
                      gap: spacing.sm,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <AppText variant="headlineLg" color="onSurface" tabular>
                    {String(totals.pendingAgents)}
                  </AppText>
                  <View style={styles.cardFooterRow}>
                    <AppText variant="labelMd" color="onSurface">
                      Pending agents
                    </AppText>
                    <AppText
                      variant="titleMd"
                      color="onSurfaceVariant"
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    >
                      {"\u2192"}
                    </AppText>
                  </View>
                </Pressable>
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Platform totals
              </AppText>
              <View style={[styles.gridRow, { gap: spacing.md }]}>
                <Card
                  testID="admin-overview-published-listings"
                  style={[styles.flex1, { gap: spacing.xs }]}
                >
                  <AppText variant="headlineMd" color="onSurface" tabular>
                    {String(totals.publishedListings)}
                  </AppText>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Published listings
                  </AppText>
                </Card>

                <Card
                  testID="admin-overview-approved-agents"
                  style={[styles.flex1, { gap: spacing.xs }]}
                >
                  <AppText variant="headlineMd" color="onSurface" tabular>
                    {String(totals.approvedAgents)}
                  </AppText>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Approved agents
                  </AppText>
                </Card>
              </View>

              <View style={[styles.gridRow, { gap: spacing.md }]}>
                <Card
                  testID="admin-overview-total-leads"
                  style={[styles.flex1, { gap: spacing.xs }]}
                >
                  <AppText variant="headlineMd" color="onSurface" tabular>
                    {String(totals.totalLeads)}
                  </AppText>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Total leads
                  </AppText>
                </Card>

                <Card
                  testID="admin-overview-total-pending"
                  style={[styles.flex1, { gap: spacing.xs }]}
                >
                  <AppText variant="headlineMd" color="onSurface" tabular>
                    {String(totalPending)}
                  </AppText>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Awaiting review
                  </AppText>
                </Card>
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Quick links
              </AppText>
              <Card padding="none">
                <Pressable
                  testID="admin-overview-link-approvals"
                  accessibilityRole="button"
                  accessibilityLabel={`Open approvals queue, ${totalPending} pending`}
                  onPress={() => router.push("/(admin)/approvals")}
                  style={({ pressed }) => [
                    styles.linkRow,
                    {
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      backgroundColor: pressed
                        ? colors.surfaceContainer
                        : "transparent",
                    },
                  ]}
                >
                  <View style={styles.flex1}>
                    <AppText variant="bodyMd" color="onSurface">
                      Approvals queue
                    </AppText>
                    <AppText variant="bodySm" color="onSurfaceVariant" tabular>
                      {totalPending === 0
                        ? "All caught up"
                        : `${totals.pendingListings} listings · ${totals.pendingAgents} agents`}
                    </AppText>
                  </View>
                  <AppText
                    variant="titleMd"
                    color="onSurfaceVariant"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {"\u2192"}
                  </AppText>
                </Pressable>

                <Divider />

                <Pressable
                  testID="admin-overview-link-leads"
                  accessibilityRole="button"
                  accessibilityLabel={`Open all leads, ${totals.totalLeads} total`}
                  onPress={() => router.push("/(admin)/leads")}
                  style={({ pressed }) => [
                    styles.linkRow,
                    {
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      backgroundColor: pressed
                        ? colors.surfaceContainer
                        : "transparent",
                    },
                  ]}
                >
                  <View style={styles.flex1}>
                    <AppText variant="bodyMd" color="onSurface">
                      All Leads
                    </AppText>
                    <AppText variant="bodySm" color="onSurfaceVariant" tabular>
                      {`${totals.totalLeads} total inquiries across demo properties`}
                    </AppText>
                  </View>
                  <AppText
                    variant="titleMd"
                    color="onSurfaceVariant"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {"\u2192"}
                  </AppText>
                </Pressable>
              </Card>
            </View>

            <AppText variant="bodySm" color="onSurfaceVariant">
              Counts reflect fictional sample data. Lead wallet credits are
              simulated.
            </AppText>
          </View>
        ) : null}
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
  gridRow: {
    flexDirection: "row",
  },
  flex1: {
    flex: 1,
  },
  heroCard: {
    flex: 1,
    minHeight: 96,
    justifyContent: "space-between",
  },
  cardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  linkRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
