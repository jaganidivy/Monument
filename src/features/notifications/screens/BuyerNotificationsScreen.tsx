import { useCallback, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import type { AppNotification } from "@/data/alerts";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  ErrorState,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getAlertsErrorMessage,
  useAlertsAuthState,
  useCheckSavedSearchAlerts,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../useAlerts";

function formatNotificationDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const now = new Date();
  const isSameDay =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();
  if (isSameDay) {
    return "Today";
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    parsed.getFullYear() === yesterday.getFullYear() &&
    parsed.getMonth() === yesterday.getMonth() &&
    parsed.getDate() === yesterday.getDate();
  if (isYesterday) {
    return "Yesterday";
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

function NotificationsSkeleton() {
  const { radii, spacing } = useTheme();
  return (
    <View
      testID="buyer-notifications-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading notifications"
      style={{ gap: spacing.md }}
    >
      {[0, 1, 2].map((idx) => (
        <Card key={idx} style={{ gap: spacing.sm }}>
          <View style={styles.metaRow}>
            <SkeletonBlock width={64} height={22} borderRadius={radii.full} />
            <SkeletonBlock width={72} height={14} borderRadius={radii.sm} />
          </View>
          <SkeletonBlock width="84%" height={18} borderRadius={radii.sm} tone="high" />
          <SkeletonBlock width="58%" height={14} borderRadius={radii.sm} />
        </Card>
      ))}
    </View>
  );
}

export function BuyerNotificationsScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();

  const authQuery = useAlertsAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const notificationsQuery = useNotifications(isSignedIn);
  const checkMutation = useCheckSavedSearchAlerts();
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const { mutate: checkAlertsMutate } = checkMutation;
  const hasCheckedThisFocusRef = useRef(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!isSignedIn) {
        hasCheckedThisFocusRef.current = false;
        return;
      }
      if (!hasCheckedThisFocusRef.current) {
        hasCheckedThisFocusRef.current = true;
        checkAlertsMutate(undefined, {
          onError: () => {
            // Silent on auto-check; list query error state handles visible load errors.
          },
        });
      }
      return () => {
        hasCheckedThisFocusRef.current = false;
      };
    }, [isSignedIn, checkAlertsMutate]),
  );

  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(buyer)");
    }
  };

  const handleManageAlerts = () => {
    router.push("/(buyer)/alerts");
  };

  const handleMarkAllRead = () => {
    setActionError(null);
    markAllReadMutation.mutate(undefined, {
      onError: (err) => {
        setActionError(getAlertsErrorMessage(err));
      },
    });
  };

  const handlePressNotification = (item: AppNotification) => {
    setActionError(null);
    if (!item.isRead) {
      markReadMutation.mutate(item.id, {
        onError: (err) => {
          setActionError(getAlertsErrorMessage(err));
        },
      });
    }
    if (item.listingId) {
      const listingHref = `/(buyer)/listings/${encodeURIComponent(item.listingId)}` as Href;
      router.push(listingHref);
    }
  };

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
            paddingTop: spacing.md,
            paddingBottom: spacing.section,
            gap: spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          isSignedIn ? (
            <RefreshControl
              refreshing={
                notificationsQuery.isRefetching || checkMutation.isPending
              }
              onRefresh={() => {
                checkAlertsMutate(undefined, {
                  onSettled: () => {
                    void notificationsQuery.refetch();
                  },
                });
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
      >
        <View
          style={[
            styles.headerContainer,
            {
              borderBottomColor: colors.outlineVariant,
              borderBottomWidth: 1,
              paddingBottom: spacing.md,
              gap: spacing.sm,
            },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleGroup}>
              <Pressable
                testID="buyer-notifications-back"
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.iconButton,
                  { opacity: pressed ? 0.65 : 1 },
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
              <AppText
                variant="headlineMd"
                color="onBackground"
                accessibilityRole="header"
                numberOfLines={1}
              >
                Notifications
              </AppText>
            </View>

            {isSignedIn && unreadCount > 0 ? (
              <Button
                testID="buyer-notifications-mark-all-read"
                label="Mark all read"
                accessibilityLabel="Mark all notifications as read"
                variant="ghost"
                size="sm"
                loading={markAllReadMutation.isPending}
                onPress={handleMarkAllRead}
              />
            ) : null}
          </View>

          <AppText variant="bodySm" color="onSurfaceVariant">
            Showing newly published matches for your saved searches. Checked
            automatically when you open this screen.
          </AppText>

          <Pressable
            testID="buyer-notifications-manage-alerts"
            accessibilityRole="button"
            accessibilityLabel="Manage saved alerts"
            onPress={handleManageAlerts}
            style={({ pressed }) => [
              styles.manageLink,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <AppText
              variant="labelLg"
              color="onSurface"
              style={styles.underline}
            >
              Manage saved alerts
            </AppText>
          </Pressable>
        </View>

        {!authQuery.isLoading && !isSignedIn ? (
          <SignInGate
            testID="buyer-notifications-sign-in-gate"
            mode="inline"
            reason="custom"
            title="Sign in to view notifications"
            description="Create a free demo account to receive in-app alerts when newly published residences match your saved searches."
            footnote="Browsing published listings remains available without signing in."
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
          />
        ) : authQuery.isLoading || notificationsQuery.isLoading ? (
          <NotificationsSkeleton />
        ) : notificationsQuery.isError ? (
          <ErrorState
            testID="buyer-notifications-error"
            title="Couldn't load notifications"
            message={getAlertsErrorMessage(notificationsQuery.error)}
            onRetry={() => {
              void notificationsQuery.refetch();
            }}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {actionError ? (
              <ErrorBanner
                testID="buyer-notifications-action-error"
                tone="error"
                message={actionError}
                onDismiss={() => setActionError(null)}
              />
            ) : null}

            {notifications.length === 0 ? (
              <EmptyState
                testID="buyer-notifications-empty"
                title="No new alerts right now"
                message="We'll show matching homes here when new listings are published."
                actionLabel="Manage saved alerts"
                actionVariant="secondary"
                onAction={handleManageAlerts}
              />
            ) : (
              notifications.map((item) => {
                const dateLabel = formatNotificationDate(item.createdAt);
                const unread = !item.isRead;
                return (
                  <Pressable
                    key={item.id}
                    testID={`buyer-notification-row-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${unread ? "Unread" : "Read"} notification: ${item.title}. ${item.body}`}
                    onPress={() => handlePressNotification(item)}
                    style={({ pressed }) => [
                      styles.rowCard,
                      {
                        borderRadius: radii.md,
                        backgroundColor: colors.surfaceContainerLow,
                        borderColor: unread
                          ? colors.primary
                          : colors.outlineVariant,
                        borderWidth: 1,
                        padding: spacing.lg,
                        gap: spacing.xs,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={styles.metaRow}>
                      <StatusTag
                        label={unread ? "Unread" : "Read"}
                        variant={unread ? "strong" : "neutral"}
                      />
                      {dateLabel ? (
                        <AppText
                          variant="labelMd"
                          color="onSurfaceVariant"
                          tabular
                        >
                          {dateLabel}
                        </AppText>
                      ) : null}
                    </View>

                    <AppText
                      variant={unread ? "titleMd" : "bodyMd"}
                      color="onSurface"
                      style={{ marginTop: spacing.xs }}
                    >
                      {item.title}
                    </AppText>
                    <AppText variant="bodySm" color="onSurfaceVariant">
                      {item.body}
                    </AppText>
                  </Pressable>
                );
              })
            )}
          </View>
        )}

        <AppText
          variant="bodySm"
          color="onSurfaceVariant"
          align="center"
          testID="buyer-notifications-demo-notice"
        >
          In-app demo alerts only. No push notifications or SMS are sent.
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
  headerContainer: {
    width: "100%",
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -8,
  },
  manageLink: {
    minHeight: 48,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  underline: {
    textDecorationLine: "underline",
  },
  rowCard: {
    width: "100%",
    minHeight: 48,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
