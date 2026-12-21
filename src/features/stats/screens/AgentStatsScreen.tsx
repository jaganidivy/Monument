import { useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { formatIndianNumber } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  CompactRowSkeleton,
  Divider,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getListingStatusLabel,
  getQualityGradeVariant,
  getStatsErrorMessage,
  useAgentStats,
  type AgentStatsRow,
} from "../useStats";

function StatsWalletSwitch({
  onSelectWallet,
}: {
  onSelectWallet: () => void;
}) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.switchTrack,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          borderRadius: radii.full,
          padding: spacing.xs,
          gap: spacing.xs,
        },
      ]}
    >
      <Pressable
        testID="agent-switch-stats"
        accessibilityRole="tab"
        accessibilityLabel="Stats"
        accessibilityState={{ selected: true }}
        style={[
          styles.switchSegment,
          {
            backgroundColor: colors.primary,
            borderRadius: radii.full,
          },
        ]}
      >
        <AppText variant="labelMd" color="onPrimary">
          Stats
        </AppText>
      </Pressable>
      <Pressable
        testID="agent-switch-wallet"
        accessibilityRole="tab"
        accessibilityLabel="Wallet"
        accessibilityState={{ selected: false }}
        onPress={onSelectWallet}
        style={({ pressed }) => [
          styles.switchSegment,
          {
            backgroundColor: "transparent",
            borderRadius: radii.full,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
        <AppText variant="labelMd" color="onSurfaceVariant">
          Wallet
        </AppText>
      </Pressable>
    </View>
  );
}

function KpiTile({
  value,
  label,
  testID,
}: {
  value: string;
  label: string;
  testID: string;
}) {
  const { spacing } = useTheme();

  return (
    <Card
      testID={testID}
      padding="md"
      style={[styles.kpiTile, { gap: spacing.xs }]}
    >
      <AppText variant="headlineMd" color="onSurface" tabular numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
        {label}
      </AppText>
    </Card>
  );
}

export function AgentStatsScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const { rows, totals, isLoading, isRefetching, error, refetch } =
    useAgentStats();
  const [expandedListingId, setExpandedListingId] = useState<string | null>(
    null,
  );

  function goToWallet() {
    router.replace("/(agent)/wallet");
  }

  function openEditListing(listingId: string) {
    router.push({
      pathname: "/(agent)/listings/edit",
      params: { id: listingId },
    });
  }

  function toggleChecklist(listingId: string) {
    setExpandedListingId((current) =>
      current === listingId ? null : listingId,
    );
  }

  function renderListingStatCard({ item }: { item: AgentStatsRow }) {
    const { stat, listing, coverUrl, qualityScore } = item;
    const isExpanded = expandedListingId === stat.listingId;
    const statusLabel = getListingStatusLabel(stat.status);
    const photoCount = listing?.photos.length ?? 0;

    return (
      <Card
        testID={`agent-stat-card-${stat.listingId}`}
        padding="sm"
        style={{ gap: spacing.md }}
      >
        <View style={[styles.cardTopRow, { gap: spacing.md }]}>
          {coverUrl ? (
            <Image
              source={{ uri: coverUrl }}
              accessibilityLabel={`${stat.title} cover photo`}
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
                {photoCount}
              </AppText>
              <AppText variant="bodySm" color="onSurfaceVariant">
                photos
              </AppText>
            </View>
          )}

          <View style={[styles.cardBody, { gap: spacing.xs }]}>
            <View style={[styles.titleRow, { gap: spacing.sm }]}>
              <AppText
                variant="headlineSm"
                color="onSurface"
                numberOfLines={1}
                style={styles.flex1}
              >
                {stat.title}
              </AppText>
              {qualityScore ? (
                <StatusTag
                  testID={`agent-stat-grade-${stat.listingId}`}
                  label={qualityScore.grade}
                  variant={getQualityGradeVariant(qualityScore.grade)}
                />
              ) : null}
            </View>

            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              numberOfLines={1}
            >
              {stat.locality}, {stat.city} · {statusLabel}
            </AppText>

            <AppText
              variant="labelMd"
              color="onSurfaceVariant"
              tabular
              numberOfLines={1}
            >
              {formatIndianNumber(stat.viewsCount)} views ·{" "}
              {formatIndianNumber(stat.savesCount)} saves ·{" "}
              {formatIndianNumber(stat.leadsCount)} leads
            </AppText>
          </View>
        </View>

        {qualityScore ? (
          <View style={{ gap: spacing.sm }}>
            <View style={[styles.scoreMetaRow, { gap: spacing.sm }]}>
              <AppText variant="labelMd" color="onSurfaceVariant">
                Quality score
              </AppText>
              <AppText
                testID={`agent-stat-score-${stat.listingId}`}
                variant="labelLg"
                color="onSurface"
                tabular
              >
                {qualityScore.score} / {qualityScore.maxScore}
              </AppText>
            </View>

            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: qualityScore.maxScore,
                now: qualityScore.score,
              }}
              style={[
                styles.progressTrack,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderRadius: radii.full,
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, Math.max(0, qualityScore.score))}%`,
                    backgroundColor: colors.primary,
                    borderRadius: radii.full,
                  },
                ]}
              />
            </View>

            <Pressable
              testID={`agent-stat-toggle-${stat.listingId}`}
              accessibilityRole="button"
              accessibilityLabel={`${
                isExpanded ? "Hide" : "Show"
              } quality checklist for ${stat.title}`}
              accessibilityState={{ expanded: isExpanded }}
              onPress={() => toggleChecklist(stat.listingId)}
              style={({ pressed }) => [
                styles.expandToggle,
                {
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.sm,
                  backgroundColor: colors.surfaceContainer,
                  paddingHorizontal: spacing.md,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <AppText variant="labelMd" color="onSurface">
                {isExpanded ? "Hide quality checklist" : "View quality checklist"}
              </AppText>
              <AppText
                variant="labelMd"
                color="onSurfaceVariant"
                tabular
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {isExpanded ? "−" : "+"}
              </AppText>
            </Pressable>

            {isExpanded ? (
              <View
                testID={`agent-stat-checklist-${stat.listingId}`}
                style={{ gap: spacing.md, paddingTop: spacing.xs }}
              >
                <Divider />
                <View style={{ gap: spacing.sm }}>
                  {qualityScore.items.map((check) => (
                    <View
                      key={check.key}
                      style={[styles.checklistRow, { gap: spacing.sm }]}
                    >
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                        style={[
                          styles.checkCircle,
                          {
                            borderRadius: radii.full,
                            borderColor: check.done
                              ? colors.primary
                              : colors.outline,
                            backgroundColor: check.done
                              ? colors.primary
                              : "transparent",
                          },
                        ]}
                      >
                        {check.done ? (
                          <AppText
                            variant="labelSm"
                            color="onPrimary"
                            style={styles.checkGlyph}
                          >
                            ✓
                          </AppText>
                        ) : null}
                      </View>
                      <View style={[styles.flex1, { gap: 2 }]}>
                        <View
                          style={[styles.checkLabelRow, { gap: spacing.sm }]}
                        >
                          <AppText
                            variant="bodySm"
                            color={check.done ? "onSurface" : "onSurfaceVariant"}
                            style={styles.flex1}
                          >
                            {check.label}
                          </AppText>
                          <AppText
                            variant="labelMd"
                            color="onSurfaceVariant"
                            tabular
                          >
                            {check.points} / {check.maxPoints}
                          </AppText>
                        </View>
                        {!check.done ? (
                          <AppText variant="bodySm" color="onSurfaceVariant">
                            {check.hint}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>

                <Button
                  testID={`agent-stat-edit-${stat.listingId}`}
                  accessibilityLabel={`Edit ${stat.title}`}
                  label="Edit listing"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onPress={() => openEditListing(stat.listingId)}
                />
              </View>
            ) : null}
          </View>
        ) : null}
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
        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            Agent performance · Demo data
          </AppText>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            Performance & wallet
          </AppText>
        </View>

        <StatsWalletSwitch onSelectWallet={goToWallet} />
      </View>

      {isLoading ? (
        <ScrollView
          testID="agent-stats-loading"
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
            gap: spacing.md,
          }}
        >
          <View style={[styles.kpiGrid, { gap: spacing.md }]}>
            <View style={styles.kpiTile}>
              <SkeletonBlock height={76} borderRadius={radii.md} tone="high" />
            </View>
            <View style={styles.kpiTile}>
              <SkeletonBlock height={76} borderRadius={radii.md} tone="high" />
            </View>
          </View>
          <View style={[styles.kpiGrid, { gap: spacing.md }]}>
            <View style={styles.kpiTile}>
              <SkeletonBlock height={76} borderRadius={radii.md} />
            </View>
            <View style={styles.kpiTile}>
              <SkeletonBlock height={76} borderRadius={radii.md} />
            </View>
          </View>
          <CompactRowSkeleton testID="agent-stats-skeleton-1" />
          <CompactRowSkeleton testID="agent-stats-skeleton-2" />
        </ScrollView>
      ) : error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
          }}
        >
          <ErrorState
            testID="agent-stats-error"
            title="Couldn't load listing stats"
            message={getStatsErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          testID="agent-stats-list"
          data={rows}
          keyExtractor={(item) => item.stat.listingId}
          renderItem={renderListingStatCard}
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
          ListHeaderComponent={
            <View style={{ gap: spacing.lg, marginBottom: spacing.xs }}>
              <View style={{ gap: spacing.md }}>
                <View style={[styles.kpiGrid, { gap: spacing.md }]}>
                  <KpiTile
                    testID="agent-stats-kpi-views"
                    value={formatIndianNumber(totals.totalViews)}
                    label="Total views"
                  />
                  <KpiTile
                    testID="agent-stats-kpi-saves"
                    value={formatIndianNumber(totals.totalSaves)}
                    label="Total saves"
                  />
                </View>
                <View style={[styles.kpiGrid, { gap: spacing.md }]}>
                  <KpiTile
                    testID="agent-stats-kpi-leads"
                    value={formatIndianNumber(totals.totalLeads)}
                    label="Total leads"
                  />
                  <KpiTile
                    testID="agent-stats-kpi-billable"
                    value={`${formatIndianNumber(
                      totals.totalBillableLeads,
                    )} / ${formatIndianNumber(totals.totalUnpaidLeads)}`}
                    label="Billable / Unpaid"
                  />
                </View>
              </View>

              {rows.length > 0 ? (
                <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                  Per-listing breakdown
                </AppText>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              testID="agent-stats-empty"
              title="No listing stats yet"
              message="Create a listing to track views, saves, leads, and its deterministic quality checklist."
              actionLabel="Go to My listings"
              actionVariant="secondary"
              actionTestID="agent-stats-empty-action"
              onAction={() => router.replace("/(agent)")}
            />
          }
          ListFooterComponent={
            rows.length > 0 ? (
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                align="center"
                style={{ paddingTop: spacing.sm }}
              >
                Performance counters and quality checklists are illustrative
                demo data.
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
  switchTrack: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  switchSegment: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiGrid: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  kpiTile: {
    flex: 1,
    minWidth: 0,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  thumbnail: {
    width: 64,
    height: 64,
  },
  thumbnailPlaceholder: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scoreMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressTrack: {
    width: "100%",
    height: 6,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
  },
  expandToggle: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
  },
  checklistRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkGlyph: {
    fontSize: 11,
    lineHeight: 12,
    letterSpacing: 0,
  },
  checkLabelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
});
