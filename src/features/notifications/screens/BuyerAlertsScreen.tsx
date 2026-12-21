import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { SavedSearch } from "@/data/alerts";
import {
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import { formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorBanner,
  ErrorState,
  InlineFieldError,
  InputField,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getAlertsErrorMessage,
  useAlertsAuthState,
  useCheckSavedSearchAlerts,
  useCreateSavedSearch,
  useDeleteSavedSearch,
  useSavedSearches,
  useToggleSavedSearch,
} from "../useAlerts";

const CRORE_IN_RUPEES = 10_000_000n;
const MIN_BEDROOM_OPTIONS = [1, 2, 3, 4, 5] as const;

function isValidCroreInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return true;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return false;
  }
  return Number(trimmed) > 0;
}

function parseCroresToRupeesString(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || !isValidCroreInput(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ""] = trimmed.split(".");
  const paddedFrac = fracPart.padEnd(2, "0").slice(0, 2);
  const hundredths = BigInt(wholePart) * 100n + BigInt(paddedFrac);
  const rupees = (hundredths * CRORE_IN_RUPEES) / 100n;
  return rupees > 0n ? rupees.toString() : null;
}

function formatCheckedDate(iso: string): string {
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

function formatCriteriaSummary(search: SavedSearch): string {
  const parts: string[] = [];
  if (search.city) {
    parts.push(search.city);
  } else {
    parts.push("Any city");
  }
  if (search.propertyType) {
    parts.push(search.propertyType);
  }
  if (search.minBedrooms !== null && search.minBedrooms > 0) {
    parts.push(`${search.minBedrooms}+ beds`);
  }
  return parts.join(" · ");
}

function formatPriceRangeSummary(search: SavedSearch): string {
  if (search.minPriceRupees && search.maxPriceRupees) {
    return `${formatPrice(search.minPriceRupees)} – ${formatPrice(search.maxPriceRupees)}`;
  }
  if (search.minPriceRupees) {
    return `${formatPrice(search.minPriceRupees)}+`;
  }
  if (search.maxPriceRupees) {
    return `Up to ${formatPrice(search.maxPriceRupees)}`;
  }
  return "Any price";
}

function AlertsSkeleton() {
  const { radii, spacing } = useTheme();
  return (
    <View
      testID="buyer-alerts-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading saved alerts"
      style={{ gap: spacing.md }}
    >
      {[0, 1].map((idx) => (
        <Card key={idx} style={{ gap: spacing.md }}>
          <SkeletonBlock width="68%" height={20} borderRadius={radii.sm} tone="high" />
          <SkeletonBlock width="45%" height={14} borderRadius={radii.sm} />
          <SkeletonBlock width="35%" height={14} borderRadius={radii.sm} />
          <View style={styles.skeletonFooter}>
            <SkeletonBlock width={88} height={36} borderRadius={radii.full} />
            <SkeletonBlock width={72} height={36} borderRadius={radii.full} />
          </View>
        </Card>
      ))}
    </View>
  );
}

export function BuyerAlertsScreen() {
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const authQuery = useAlertsAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const searchesQuery = useSavedSearches(isSignedIn);
  const createMutation = useCreateSavedSearch();
  const toggleMutation = useToggleSavedSearch();
  const deleteMutation = useDeleteSavedSearch();
  const checkMutation = useCheckSavedSearchAlerts();

  const [label, setLabel] = useState("");
  const [city, setCity] = useState<MarketCity | null>(null);
  const [propertyType, setPropertyType] = useState<PropertyType | null>(null);
  const [minCrores, setMinCrores] = useState("");
  const [maxCrores, setMaxCrores] = useState("");
  const [minBedrooms, setMinBedrooms] = useState<number | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const searches = searchesQuery.data ?? [];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(buyer)/saved");
    }
  };

  const handleOpenNotifications = () => {
    router.push("/(buyer)/notifications");
  };

  const minPriceValid = isValidCroreInput(minCrores);
  const maxPriceValid = isValidCroreInput(maxCrores);

  const handleCreate = () => {
    setFormError(null);
    setActionError(null);
    setFeedbackMessage(null);

    const trimmedLabel = label.trim();
    if (trimmedLabel.length < 2) {
      setFormError("Enter an alert label of at least 2 characters.");
      return;
    }
    if (!minPriceValid) {
      setFormError("Enter a valid minimum price in crores (up to 2 decimals).");
      return;
    }
    if (!maxPriceValid) {
      setFormError("Enter a valid maximum price in crores (up to 2 decimals).");
      return;
    }

    const minPriceRupees = parseCroresToRupeesString(minCrores);
    const maxPriceRupees = parseCroresToRupeesString(maxCrores);
    if (
      minPriceRupees !== null &&
      maxPriceRupees !== null &&
      BigInt(minPriceRupees) > BigInt(maxPriceRupees)
    ) {
      setFormError("Minimum price cannot exceed maximum price.");
      return;
    }

    createMutation.mutate(
      {
        label: trimmedLabel,
        city,
        propertyType,
        minPriceRupees,
        maxPriceRupees,
        minBedrooms,
        isActive: true,
      },
      {
        onSuccess: () => {
          setLabel("");
          setCity(null);
          setPropertyType(null);
          setMinCrores("");
          setMaxCrores("");
          setMinBedrooms(null);
          setFeedbackMessage(
            "Saved alert created. Tap \"Check new matches\" or open Notifications to check.",
          );
        },
        onError: (err) => {
          setFormError(getAlertsErrorMessage(err));
        },
      },
    );
  };

  const handleToggleActive = (search: SavedSearch) => {
    setActionError(null);
    toggleMutation.mutate(
      { id: search.id, isActive: !search.isActive },
      {
        onError: (err) => {
          setActionError(getAlertsErrorMessage(err));
        },
      },
    );
  };

  const handleConfirmDelete = (search: SavedSearch) => {
    Alert.alert(
      "Delete saved alert?",
      `Remove "${search.label}" from your saved searches?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setActionError(null);
            deleteMutation.mutate(search.id, {
              onError: (err) => {
                setActionError(getAlertsErrorMessage(err));
              },
            });
          },
        },
      ],
    );
  };

  const handleCheckMatches = () => {
    setActionError(null);
    setFeedbackMessage(null);
    checkMutation.mutate(undefined, {
      onSuccess: (count) => {
        if (count === 0) {
          setFeedbackMessage("No new matches since your last check.");
        } else if (count === 1) {
          setFeedbackMessage("1 new match added to Notifications.");
        } else {
          setFeedbackMessage(`${count} new matches added to Notifications.`);
        }
      },
      onError: (err) => {
        setActionError(getAlertsErrorMessage(err));
      },
    });
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            isSignedIn ? (
              <RefreshControl
                refreshing={searchesQuery.isRefetching}
                onRefresh={() => {
                  void searchesQuery.refetch();
                }}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            ) : undefined
          }
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="buyer-alerts-back"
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
              variant="displayLgMobile"
              color="onBackground"
              accessibilityRole="header"
              style={styles.flex1}
            >
              Saved alerts
            </AppText>
          </View>

          <AppText variant="bodyMd" color="onSurfaceVariant">
            In-app alerts check for newly published matches when you open your
            notifications. No push notifications or SMS are sent.
          </AppText>

          {!authQuery.isLoading && !isSignedIn ? (
            <SignInGate
              testID="buyer-alerts-sign-in-gate"
              mode="inline"
              reason="custom"
              title="Sign in to manage saved alerts"
              description="Create a free demo account to save search criteria and receive in-app alerts when matching homes are published."
              footnote="Browsing published listings remains available without signing in."
              onSignIn={() => router.push("/(auth)/sign-in")}
              onCreateAccount={() => router.push("/(auth)/sign-up")}
            />
          ) : (
            <>
              <View style={[styles.topActionRow, { gap: spacing.sm }]}>
                <Button
                  testID="buyer-alerts-check-matches"
                  label="Check new matches"
                  onPress={handleCheckMatches}
                  loading={checkMutation.isPending}
                  variant="primary"
                  style={styles.flex1}
                />
                <Button
                  testID="buyer-alerts-open-notifications"
                  label="Notifications"
                  onPress={handleOpenNotifications}
                  variant="secondary"
                />
              </View>

              {feedbackMessage ? (
                <ErrorBanner
                  testID="buyer-alerts-feedback"
                  tone="neutral"
                  message={feedbackMessage}
                  onDismiss={() => setFeedbackMessage(null)}
                />
              ) : null}

              {actionError ? (
                <ErrorBanner
                  testID="buyer-alerts-action-error"
                  tone="error"
                  message={actionError}
                  onDismiss={() => setActionError(null)}
                />
              ) : null}

              <Card
                testID="buyer-alerts-create-card"
                style={{ gap: spacing.md }}
              >
                <AppText variant="headlineSm" color="onSurface">
                  Create saved search
                </AppText>

                <InputField
                  testID="buyer-alerts-label-input"
                  label="Alert label"
                  placeholder="e.g. Mumbai sea-facing villas"
                  value={label}
                  onChangeText={setLabel}
                  maxLength={120}
                  returnKeyType="done"
                  required
                />

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    City
                  </AppText>
                  <View style={[styles.chipWrap, { gap: spacing.xs }]}>
                    <Chip
                      testID="buyer-alerts-city-any"
                      label="Any city"
                      selected={city === null}
                      onPress={() => setCity(null)}
                      accessibilityLabel="Any city"
                    />
                    {MARKET_CITIES.map((option) => (
                      <Chip
                        key={option}
                        testID={`buyer-alerts-city-${option.toLowerCase().replace(/\s+/g, "-")}`}
                        label={option}
                        selected={city === option}
                        onPress={() =>
                          setCity((prev) => (prev === option ? null : option))
                        }
                        accessibilityLabel={`City: ${option}`}
                      />
                    ))}
                  </View>
                </View>

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Property type
                  </AppText>
                  <View style={[styles.chipWrap, { gap: spacing.xs }]}>
                    <Chip
                      testID="buyer-alerts-type-any"
                      label="Any type"
                      selected={propertyType === null}
                      onPress={() => setPropertyType(null)}
                      accessibilityLabel="Any property type"
                    />
                    {PROPERTY_TYPES.map((option) => (
                      <Chip
                        key={option}
                        testID={`buyer-alerts-type-${option.toLowerCase().replace(/\s+/g, "-")}`}
                        label={option}
                        selected={propertyType === option}
                        onPress={() =>
                          setPropertyType((prev) =>
                            prev === option ? null : option,
                          )
                        }
                        accessibilityLabel={`Property type: ${option}`}
                      />
                    ))}
                  </View>
                </View>

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Price range (₹ Cr, optional)
                  </AppText>
                  <View style={[styles.priceRow, { gap: spacing.sm }]}>
                    <View style={styles.flex1}>
                      <InputField
                        testID="buyer-alerts-min-price"
                        placeholder="Min Cr"
                        accessibilityLabel="Minimum price in crores"
                        value={minCrores}
                        onChangeText={setMinCrores}
                        keyboardType="decimal-pad"
                        error={
                          !minPriceValid ? "Enter a positive number" : undefined
                        }
                      />
                    </View>
                    <View style={styles.flex1}>
                      <InputField
                        testID="buyer-alerts-max-price"
                        placeholder="Max Cr"
                        accessibilityLabel="Maximum price in crores"
                        value={maxCrores}
                        onChangeText={setMaxCrores}
                        keyboardType="decimal-pad"
                        error={
                          !maxPriceValid ? "Enter a positive number" : undefined
                        }
                      />
                    </View>
                  </View>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Price filters match visible-price listings only; Price on
                    request residences are excluded.
                  </AppText>
                </View>

                <View style={{ gap: spacing.xs }}>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Minimum bedrooms
                  </AppText>
                  <View style={[styles.chipWrap, { gap: spacing.xs }]}>
                    <Chip
                      testID="buyer-alerts-beds-any"
                      label="Any"
                      selected={minBedrooms === null}
                      onPress={() => setMinBedrooms(null)}
                      accessibilityLabel="Any bedrooms"
                    />
                    {MIN_BEDROOM_OPTIONS.map((count) => (
                      <Chip
                        key={count}
                        testID={`buyer-alerts-beds-${count}`}
                        label={`${count}+`}
                        tabular
                        selected={minBedrooms === count}
                        onPress={() =>
                          setMinBedrooms((prev) =>
                            prev === count ? null : count,
                          )
                        }
                        accessibilityLabel={`At least ${count} bedrooms`}
                      />
                    ))}
                  </View>
                </View>

                <InlineFieldError
                  testID="buyer-alerts-form-error"
                  message={formError}
                />

                <Button
                  testID="buyer-alerts-submit"
                  label="Save alert"
                  onPress={handleCreate}
                  loading={createMutation.isPending}
                  fullWidth
                />
              </Card>

              <View style={{ gap: spacing.md }}>
                <AppText variant="headlineMd" color="onSurface">
                  Your saved searches
                </AppText>

                {authQuery.isLoading || searchesQuery.isLoading ? (
                  <AlertsSkeleton />
                ) : searchesQuery.isError ? (
                  <ErrorState
                    testID="buyer-alerts-error"
                    title="Couldn't load saved alerts"
                    message={getAlertsErrorMessage(searchesQuery.error)}
                    onRetry={() => {
                      void searchesQuery.refetch();
                    }}
                  />
                ) : searches.length === 0 ? (
                  <EmptyState
                    testID="buyer-alerts-empty"
                    title="No saved searches yet"
                    message="Create a search alert above to track newly published homes in app."
                  />
                ) : (
                  <View style={{ gap: spacing.md }}>
                    {searches.map((search) => {
                      const isToggling =
                        toggleMutation.isPending &&
                        toggleMutation.variables?.id === search.id;
                      const isDeleting =
                        deleteMutation.isPending &&
                        deleteMutation.variables === search.id;
                      const checkedDate = formatCheckedDate(
                        search.lastCheckedAt,
                      );

                      return (
                        <Card
                          key={search.id}
                          testID={`buyer-alert-card-${search.id}`}
                          style={{ gap: spacing.md }}
                        >
                          <View style={styles.cardHeader}>
                            <View style={[styles.flex1, { gap: spacing.xs }]}>
                              <AppText variant="headlineSm" color="onSurface">
                                {search.label}
                              </AppText>
                              <AppText
                                variant="bodySm"
                                color="onSurfaceVariant"
                              >
                                {formatCriteriaSummary(search)}
                              </AppText>
                              <AppText
                                variant="bodySm"
                                color="onSurfaceVariant"
                                tabular
                              >
                                {formatPriceRangeSummary(search)}
                              </AppText>
                            </View>
                            <StatusTag
                              testID={`buyer-alert-status-${search.id}`}
                              label={search.isActive ? "Active" : "Paused"}
                              variant={search.isActive ? "strong" : "muted"}
                            />
                          </View>

                          {checkedDate ? (
                            <AppText
                              variant="labelMd"
                              color="onSurfaceVariant"
                              tabular
                            >
                              {`Checked ${checkedDate}`}
                            </AppText>
                          ) : null}

                          <Divider />

                          <View style={styles.cardActions}>
                            <Button
                              testID={`buyer-alert-toggle-${search.id}`}
                              label={
                                search.isActive ? "Pause alert" : "Activate"
                              }
                              accessibilityLabel={
                                search.isActive
                                  ? `Pause alert ${search.label}`
                                  : `Activate alert ${search.label}`
                              }
                              variant="secondary"
                              size="sm"
                              loading={isToggling}
                              disabled={isDeleting}
                              onPress={() => handleToggleActive(search)}
                            />
                            <Button
                              testID={`buyer-alert-delete-${search.id}`}
                              label="Delete"
                              accessibilityLabel={`Delete alert ${search.label}`}
                              variant="ghost"
                              size="sm"
                              loading={isDeleting}
                              disabled={isToggling}
                              onPress={() => handleConfirmDelete(search)}
                            />
                          </View>
                        </Card>
                      );
                    })}
                  </View>
                )}
              </View>
            </>
          )}

          <AppText
            variant="bodySm"
            color="onSurfaceVariant"
            align="center"
            testID="buyer-alerts-demo-notice"
          >
            Demo alerts use sample residences only. No push notifications or
            SMS are sent.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -8,
  },
  topActionRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  skeletonFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
