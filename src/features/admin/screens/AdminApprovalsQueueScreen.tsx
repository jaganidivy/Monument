import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LISTING_MAX_PHOTOS, LISTING_MIN_PHOTOS } from "@/shared/constants";
import { formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  CompactRowSkeleton,
  EmptyState,
  ErrorState,
  StatusTag,
} from "@/shared/ui";
import {
  formatReviewDate,
  getAdminErrorMessage,
  usePendingAgents,
  usePendingListings,
} from "../useAdmin";

type QueueTab = "listings" | "agents";

export function AdminApprovalsQueueScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { colors, radii, spacing } = useTheme();

  const activeTab: QueueTab = params.tab === "agents" ? "agents" : "listings";

  function handleSelectTab(tab: QueueTab) {
    router.setParams({ tab });
  }

  const listingsQuery = usePendingListings();
  const agentsQuery = usePendingAgents();

  const pendingListings = listingsQuery.data ?? [];
  const pendingAgents = agentsQuery.data ?? [];

  const activeQuery = activeTab === "listings" ? listingsQuery : agentsQuery;
  const isRefreshing = listingsQuery.isRefetching || agentsQuery.isRefetching;

  function handleRefresh() {
    void listingsQuery.refetch();
    void agentsQuery.refetch();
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
            paddingTop: spacing.xl,
            paddingBottom: spacing.lg,
            gap: spacing.lg,
          },
        ]}
      >
        <AppText
          variant="displayLgMobile"
          color="onBackground"
          accessibilityRole="header"
        >
          Approvals
        </AppText>

        <View
          accessibilityRole="tablist"
          style={[
            styles.segmentedBar,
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
            testID="admin-approvals-tab-listings"
            accessibilityRole="tab"
            accessibilityLabel={`Listings, ${pendingListings.length} pending`}
            accessibilityState={{ selected: activeTab === "listings" }}
            onPress={() => handleSelectTab("listings")}
            style={({ pressed }) => [
              styles.segmentButton,
              {
                borderRadius: radii.full,
                backgroundColor:
                  activeTab === "listings" ? colors.primary : "transparent",
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <AppText
              variant="labelMd"
              color={activeTab === "listings" ? "onPrimary" : "onSurfaceVariant"}
              tabular
              numberOfLines={1}
            >
              {`Listings (${pendingListings.length})`}
            </AppText>
          </Pressable>

          <Pressable
            testID="admin-approvals-tab-agents"
            accessibilityRole="tab"
            accessibilityLabel={`Agents, ${pendingAgents.length} pending`}
            accessibilityState={{ selected: activeTab === "agents" }}
            onPress={() => handleSelectTab("agents")}
            style={({ pressed }) => [
              styles.segmentButton,
              {
                borderRadius: radii.full,
                backgroundColor:
                  activeTab === "agents" ? colors.primary : "transparent",
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <AppText
              variant="labelMd"
              color={activeTab === "agents" ? "onPrimary" : "onSurfaceVariant"}
              tabular
              numberOfLines={1}
            >
              {`Agents (${pendingAgents.length})`}
            </AppText>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingBottom: spacing.section,
            gap: spacing.md,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {activeQuery.isLoading ? (
          <View testID="admin-approvals-loading" style={{ gap: spacing.md }}>
            <CompactRowSkeleton accessibilityLabel="Loading approval item" />
            <CompactRowSkeleton accessibilityLabel="Loading approval item" />
            <CompactRowSkeleton accessibilityLabel="Loading approval item" />
          </View>
        ) : activeQuery.isError ? (
          <ErrorState
            testID="admin-approvals-error"
            title="Couldn't load approvals"
            message={getAdminErrorMessage(activeQuery.error)}
            onRetry={handleRefresh}
          />
        ) : activeTab === "listings" ? (
          pendingListings.length === 0 ? (
            <EmptyState
              testID="admin-approvals-empty-listings"
              title="All caught up"
              message="No pending listing reviews in this queue."
            />
          ) : (
            pendingListings.map((item) => {
              const sortedPhotos = [...item.photos].sort(
                (a, b) => a.position - b.position,
              );
              const coverPhoto = sortedPhotos[0];
              const photoCount = sortedPhotos.length;
              const meetsMinPhotos = photoCount >= LISTING_MIN_PHOTOS;
              const priceLabel = item.priceHidden
                ? `Asking ${formatPrice(item.priceRupees)} · Hidden from buyers`
                : formatPrice(item.priceRupees);

              return (
                <Card
                  key={item.id}
                  testID={`admin-approvals-listing-${item.id}`}
                  accessibilityLabel={`Review ${item.title} in ${item.locality}, ${item.city}. ${photoCount} photos.`}
                  padding="sm"
                  onPress={() =>
                    router.push(`/(admin)/approvals/listing/${item.id}`)
                  }
                >
                  <View style={[styles.listingRow, { gap: spacing.md }]}>
                    {coverPhoto ? (
                      <Image
                        source={{
                          uri: coverPhoto.thumbUrl || coverPhoto.publicUrl,
                        }}
                        accessibilityLabel={item.title}
                        resizeMode="cover"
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
                          styles.thumbPlaceholder,
                          {
                            borderRadius: radii.sm,
                            backgroundColor: colors.surfaceContainer,
                            borderColor: colors.outlineVariant,
                          },
                        ]}
                      >
                        <AppText
                          variant="labelSm"
                          color="onSurfaceVariant"
                          tabular
                        >
                          {`${photoCount} / ${LISTING_MAX_PHOTOS}`}
                        </AppText>
                      </View>
                    )}

                    <View
                      style={[
                        styles.listingBody,
                        { gap: spacing.xs },
                      ]}
                    >
                      <View style={[styles.topRow, { gap: spacing.sm }]}>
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
                            {`${item.locality}, ${item.city}`}
                          </AppText>
                        </View>
                        <AppText
                          variant="labelSm"
                          color="onSurfaceVariant"
                          tabular
                        >
                          {formatReviewDate(item.createdAt)}
                        </AppText>
                      </View>

                      <AppText
                        variant="bodySm"
                        color="onSurface"
                        tabular
                        numberOfLines={1}
                      >
                        {priceLabel}
                      </AppText>

                      <AppText
                        variant="labelSm"
                        color="onSurfaceVariant"
                        numberOfLines={1}
                      >
                        {`${item.agentDisplayName ?? "Agent"} · ${item.agencyName ?? "Independent"}`}
                      </AppText>

                      {meetsMinPhotos ? (
                        <AppText
                          variant="labelSm"
                          color="onSurfaceVariant"
                          tabular
                        >
                          {`${photoCount} photos`}
                        </AppText>
                      ) : (
                        <AppText variant="labelSm" color="error" tabular>
                          {`${photoCount} ${photoCount === 1 ? "photo" : "photos"} · Cannot publish`}
                        </AppText>
                      )}
                    </View>
                  </View>
                </Card>
              );
            })
          )
        ) : pendingAgents.length === 0 ? (
          <EmptyState
            testID="admin-approvals-empty-agents"
            title="All caught up"
            message="No pending agent applications in this queue."
          />
        ) : (
          pendingAgents.map((agent) => (
            <Card
              key={agent.id}
              testID={`admin-approvals-agent-${agent.id}`}
              accessibilityLabel={`Review agent application for ${agent.agentDisplayName ?? "Unnamed applicant"}, ${agent.agencyName}`}
              onPress={() =>
                router.push(`/(admin)/approvals/agent/${agent.id}`)
              }
              style={{ gap: spacing.md }}
            >
              <View style={[styles.topRow, { gap: spacing.sm }]}>
                <View style={[styles.flex1, { gap: spacing.xs / 2 }]}>
                  <AppText
                    variant="headlineSm"
                    color="onSurface"
                    numberOfLines={1}
                  >
                    {agent.agentDisplayName ?? "Unnamed applicant"}
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    color="onSurfaceVariant"
                    numberOfLines={1}
                  >
                    {agent.agencyName}
                  </AppText>
                </View>
                <AppText variant="labelSm" color="onSurfaceVariant" tabular>
                  {formatReviewDate(agent.createdAt)}
                </AppText>
              </View>

              <View style={[styles.tagWrap, { gap: spacing.xs }]}>
                <StatusTag label={agent.city} variant="outline" />
                <StatusTag label="Pending review" variant="neutral" />
                {agent.reraNumber ? (
                  <StatusTag
                    label={`Demo text: ${agent.reraNumber}`}
                    variant="muted"
                    tabular
                  />
                ) : null}
              </View>
            </Card>
          ))
        )}
      </ScrollView>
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
  segmentedBar: {
    flexDirection: "row",
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  scrollContent: {
    flexGrow: 1,
  },
  listingRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  thumb: {
    width: 80,
    height: 96,
  },
  thumbPlaceholder: {
    width: 80,
    height: 96,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listingBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  tagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
