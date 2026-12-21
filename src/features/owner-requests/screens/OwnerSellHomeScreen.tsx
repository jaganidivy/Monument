import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { SubmitOwnerRequestResult } from "@/data/owner-requests";
import {
  LEAD_DUPLICATE_WINDOW_DAYS,
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import { formatArea, formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Chip,
  Divider,
  ErrorBanner,
  ErrorState,
  InputField,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getOwnerRequestErrorMessage,
  useOwnerAuthState,
  useSubmitOwnerRequest,
} from "../useOwnerRequests";

const MIN_DESCRIPTION_LENGTH = 10;

interface FieldErrors {
  locality?: string;
  estimatedPrice?: string;
  areaSqft?: string;
  bedrooms?: string;
  bathrooms?: string;
  description?: string;
}

interface SubmittedSummary {
  city: MarketCity;
  locality: string;
  propertyType: PropertyType;
  estimatedPriceRupees: string | null;
  areaSqft: number;
  submittedAt: Date;
  result: SubmitOwnerRequestResult;
}

function parseWholeInteger(value: string): number | null {
  const cleaned = value.replace(/[,\s]/g, "").trim();
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : null;
}

function parseOptionalRupees(value: string): {
  valid: boolean;
  value: string | null;
} {
  const cleaned = value.replace(/[,\s₹]/g, "").trim();
  if (!cleaned) {
    return { valid: true, value: null };
  }
  if (!/^\d+$/.test(cleaned)) {
    return { valid: false, value: null };
  }
  return { valid: true, value: cleaned };
}

function formatShortDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function OwnerSellHomeScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();

  const authQuery = useOwnerAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);
  const role = authQuery.data?.profile?.role ?? null;
  const submitMutation = useSubmitOwnerRequest();

  const [city, setCity] = useState<MarketCity>(MARKET_CITIES[0]);
  const [locality, setLocality] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType>("Villa");
  const [priceInput, setPriceInput] = useState("");
  const [priceNotSure, setPriceNotSure] = useState(false);
  const [areaInput, setAreaInput] = useState("");
  const [bedroomsInput, setBedroomsInput] = useState("");
  const [bathroomsInput, setBathroomsInput] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState<SubmittedSummary | null>(null);

  const parsedPricePreview = useMemo(() => {
    if (priceNotSure) {
      return null;
    }
    const parsed = parseOptionalRupees(priceInput);
    if (!parsed.valid || !parsed.value) {
      return null;
    }
    return formatPrice(parsed.value);
  }, [priceInput, priceNotSure]);

  const parsedAreaSqYdPreview = useMemo(() => {
    const parsed = parseWholeInteger(areaInput);
    if (parsed === null || parsed <= 0) {
      return null;
    }
    return `≈ ${formatArea(parsed, "sqyd")} (1 sq yd = 9 sq ft)`;
  }, [areaInput]);

  const clearFieldError = (key: keyof FieldErrors) => {
    setFieldErrors((prev) =>
      prev[key] ? { ...prev, [key]: undefined } : prev,
    );
    if (formError) {
      setFormError(undefined);
    }
  };

  const resetForm = () => {
    setLocality("");
    setPriceInput("");
    setPriceNotSure(false);
    setAreaInput("");
    setBedroomsInput("");
    setBathroomsInput("");
    setDescription("");
    setFieldErrors({});
    setFormError(undefined);
    setSubmitted(null);
  };

  const handleSubmit = async () => {
    setFormError(undefined);
    const errors: FieldErrors = {};

    const trimmedLocality = locality.trim();
    if (trimmedLocality.length < 2) {
      errors.locality = "Enter the locality or neighbourhood.";
    }

    const priceResult = priceNotSure
      ? { valid: true, value: null }
      : parseOptionalRupees(priceInput);
    if (!priceResult.valid) {
      errors.estimatedPrice = "Enter a whole rupee amount or leave blank.";
    }

    const parsedArea = parseWholeInteger(areaInput);
    if (parsedArea === null || parsedArea <= 0) {
      errors.areaSqft = "Enter the approximate area in sq ft.";
    }

    const parsedBeds = parseWholeInteger(bedroomsInput);
    if (parsedBeds === null || parsedBeds < 0 || parsedBeds > 30) {
      errors.bedrooms = "Enter bedrooms (0–30).";
    }

    const parsedBaths = parseWholeInteger(bathroomsInput);
    if (parsedBaths === null || parsedBaths < 0 || parsedBaths > 40) {
      errors.bathrooms = "Enter bathrooms (0–40).";
    }

    const trimmedDescription = description.trim();
    if (trimmedDescription.length < MIN_DESCRIPTION_LENGTH) {
      errors.description = `Enter at least ${MIN_DESCRIPTION_LENGTH} characters describing your property.`;
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    try {
      const result = await submitMutation.mutateAsync({
        city,
        locality: trimmedLocality,
        propertyType,
        estimatedPriceRupees: priceResult.value,
        areaSqft: parsedArea!,
        bedrooms: parsedBeds!,
        bathrooms: parsedBaths!,
        description: trimmedDescription,
      });

      setSubmitted({
        city,
        locality: trimmedLocality,
        propertyType,
        estimatedPriceRupees: priceResult.value,
        areaSqft: parsedArea!,
        submittedAt: new Date(),
        result,
      });
    } catch (err) {
      setFormError(getOwnerRequestErrorMessage(err));
    }
  };

  const header = (
    <View style={{ paddingTop: spacing.xl, gap: spacing.xs }}>
      <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
        Private owner
      </AppText>
      <AppText
        variant="displayLgMobile"
        color="onBackground"
        accessibilityRole="header"
      >
        Sell your home
      </AppText>
      <AppText variant="bodyMd" color="onSurfaceVariant">
        Share your property details. Monument forwards your request as a Vendor
        Lead to verified agencies operating in your city.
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
            gap: spacing.lg,
          }}
        >
          {header}
          <SkeletonBlock height={72} borderRadius={radii.md} tone="default" />
          <SkeletonBlock height={48} borderRadius={radii.default} tone="high" />
          <SkeletonBlock height={48} borderRadius={radii.default} tone="default" />
          <SkeletonBlock height={120} borderRadius={radii.default} tone="default" />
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
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            gap: spacing.lg,
          }}
        >
          {header}
          <ErrorState
            testID="owner-sell-auth-error"
            title="Couldn't load your account"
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
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingBottom: spacing.section,
            gap: spacing.xl,
          }}
          showsVerticalScrollIndicator={false}
        >
          {header}
          <SignInGate
            testID="owner-sell-sign-in-gate"
            mode="inline"
            reason="custom"
            title="Sign in to submit your home"
            description="Sign in or create an account so Monument can route your request as a Vendor Lead to verified agencies in your city."
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "android" ? "height" : "padding"}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingBottom: spacing.section,
            gap: spacing.lg,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {header}

          {submitted ? (
            <View style={{ gap: spacing.lg, paddingTop: spacing.xs }}>
              <Card
                testID="owner-sell-confirmation"
                padding="lg"
                style={{ gap: spacing.lg }}
              >
                <View
                  style={[
                    styles.checkBadge,
                    {
                      borderRadius: radii.full,
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.outlineVariant,
                    },
                  ]}
                >
                  <AppText
                    variant="headlineSm"
                    color="onSurface"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {"\u2713"}
                  </AppText>
                </View>

                <View style={{ gap: spacing.xs }}>
                  <AppText
                    variant="headlineLg"
                    color="onSurface"
                    accessibilityRole="header"
                  >
                    Request submitted
                  </AppText>
                  <AppText variant="bodyMd" color="onSurfaceVariant">
                    {submitted.result.matchedAgentsCount > 0
                      ? `Sent as a Vendor Lead to ${submitted.result.matchedAgentsCount} verified ${submitted.result.matchedAgentsCount === 1 ? "agency" : "agencies"} in ${submitted.city}.`
                      : `Recorded as a Vendor Lead. No approved agencies are matched in ${submitted.city} yet; Monument will route it once agencies are verified in your city.`}
                  </AppText>
                </View>

                <View style={[styles.tagsWrap, { gap: spacing.sm }]}>
                  <StatusTag
                    testID="owner-sell-result-match-tag"
                    tabular
                    label={
                      submitted.result.matchedAgentsCount > 0
                        ? `Vendor Lead · ${submitted.result.matchedAgentsCount} ${submitted.result.matchedAgentsCount === 1 ? "agency" : "agencies"} matched`
                        : "Awaiting city agencies"
                    }
                    variant={
                      submitted.result.matchedAgentsCount > 0
                        ? "outline"
                        : "neutral"
                    }
                  />
                  {!submitted.result.ownerEmailVerified ? (
                    <StatusTag
                      testID="owner-sell-result-unverified-tag"
                      label="Unverified email"
                      variant="muted"
                    />
                  ) : null}
                </View>

                <Divider />

                <View style={[styles.summaryGrid, { gap: spacing.md }]}>
                  <View style={styles.summaryCell}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Property
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface">
                      {submitted.locality} {submitted.propertyType}
                    </AppText>
                  </View>
                  <View style={styles.summaryCell}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      City
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface">
                      {submitted.city}
                    </AppText>
                  </View>
                  <View style={styles.summaryCell}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Estimated price
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {submitted.estimatedPriceRupees
                        ? formatPrice(submitted.estimatedPriceRupees)
                        : "Price not specified"}
                    </AppText>
                  </View>
                  <View style={styles.summaryCell}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Date submitted
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {formatShortDate(submitted.submittedAt)}
                    </AppText>
                  </View>
                </View>
              </Card>

              <View style={{ gap: spacing.sm }}>
                <Button
                  testID="owner-sell-view-requests"
                  label="View my requests"
                  variant="primary"
                  fullWidth
                  onPress={() => router.push("/(owner)/requests")}
                />
                <Button
                  testID="owner-sell-submit-another"
                  label="Submit another request"
                  variant="secondary"
                  fullWidth
                  onPress={resetForm}
                />
              </View>
            </View>
          ) : (
            <View style={{ gap: spacing.lg }}>
              <Card
                testID="owner-sell-rule-note"
                variant="muted"
                padding="md"
              >
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Private owners do not publish listings directly. Approved
                  agencies in your city receive your request labelled as a
                  Vendor Lead.
                </AppText>
              </Card>

              {role && role !== "owner" ? (
                <Card
                  testID="owner-sell-role-notice"
                  variant="default"
                  padding="md"
                >
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    You are currently signed in as {role}. Private owner
                    requests are intended for homeowner accounts.
                  </AppText>
                </Card>
              ) : null}

              {!authQuery.data?.isEmailVerified ? (
                <Card
                  testID="owner-sell-unverified-notice"
                  padding="md"
                  style={[styles.noticeRow, { gap: spacing.md }]}
                >
                  <AppText
                    variant="bodySm"
                    color="onSurfaceVariant"
                    style={styles.flex1}
                  >
                    Your email isn&apos;t verified yet. You can still submit
                    this request; it will reach agencies marked as unverified.
                  </AppText>
                  <Pressable
                    testID="owner-sell-verify-email"
                    accessibilityRole="button"
                    accessibilityLabel="Verify email"
                    onPress={() => router.push("/(auth)/verify-email")}
                    style={({ pressed }) => [
                      styles.inlineAction,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <AppText
                      variant="labelMd"
                      color="onSurface"
                      style={{ textDecorationLine: "underline" }}
                    >
                      Verify email
                    </AppText>
                  </Pressable>
                </Card>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <AppText variant="labelMd" color="onSurface">
                  City
                </AppText>
                <View style={[styles.chipWrap, { gap: spacing.sm }]}>
                  {MARKET_CITIES.map((marketCity) => (
                    <Chip
                      key={marketCity}
                      testID={`owner-sell-city-${marketCity
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                      label={marketCity}
                      selected={city === marketCity}
                      disabled={submitMutation.isPending}
                      onPress={() => {
                        setCity(marketCity);
                        if (formError) setFormError(undefined);
                      }}
                    />
                  ))}
                </View>
              </View>

              <InputField
                testID="owner-sell-locality"
                label="Locality / neighbourhood"
                required
                placeholder="e.g. Bandra West, Worli, Assagao"
                value={locality}
                onChangeText={(text) => {
                  setLocality(text);
                  clearFieldError("locality");
                }}
                error={fieldErrors.locality}
                editable={!submitMutation.isPending}
                returnKeyType="next"
              />

              <View style={{ gap: spacing.sm }}>
                <AppText variant="labelMd" color="onSurface">
                  Property type
                </AppText>
                <View style={[styles.chipWrap, { gap: spacing.sm }]}>
                  {PROPERTY_TYPES.map((typeOption) => (
                    <Chip
                      key={typeOption}
                      testID={`owner-sell-type-${typeOption
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                      label={typeOption}
                      selected={propertyType === typeOption}
                      disabled={submitMutation.isPending}
                      onPress={() => {
                        setPropertyType(typeOption);
                        if (formError) setFormError(undefined);
                      }}
                    />
                  ))}
                </View>
              </View>

              <Card padding="md" style={{ gap: spacing.md }}>
                <InputField
                  testID="owner-sell-price"
                  label="Estimated price (₹)"
                  placeholder="e.g. 280000000"
                  value={priceNotSure ? "" : priceInput}
                  onChangeText={(text) => {
                    setPriceInput(text);
                    clearFieldError("estimatedPrice");
                  }}
                  error={fieldErrors.estimatedPrice}
                  helperText={
                    priceNotSure
                      ? "Price will be shared as not specified."
                      : parsedPricePreview
                        ? `Preview: ${parsedPricePreview}`
                        : "Optional. Enter whole rupees (e.g. 280000000 for ₹28 Cr)."
                  }
                  keyboardType="number-pad"
                  editable={!priceNotSure && !submitMutation.isPending}
                  inputStyle={{ fontVariant: ["tabular-nums"] }}
                />

                <Divider />

                <View style={styles.priceToggleRow}>
                  <AppText variant="bodyMd" color="onSurface">
                    Not sure yet
                  </AppText>
                  <Chip
                    testID="owner-sell-price-not-sure"
                    label={priceNotSure ? "Selected" : "Leave open"}
                    selected={priceNotSure}
                    disabled={submitMutation.isPending}
                    accessibilityLabel="Not sure about estimated price yet"
                    onPress={() => {
                      setPriceNotSure((prev) => {
                        const next = !prev;
                        if (next) {
                          setPriceInput("");
                          clearFieldError("estimatedPrice");
                        }
                        return next;
                      });
                    }}
                  />
                </View>
              </Card>

              <InputField
                testID="owner-sell-area"
                label="Area (sq ft)"
                required
                placeholder="e.g. 5500"
                value={areaInput}
                onChangeText={(text) => {
                  setAreaInput(text);
                  clearFieldError("areaSqft");
                }}
                error={fieldErrors.areaSqft}
                helperText={
                  parsedAreaSqYdPreview ?? "Enter built-up or carpet area in sq ft."
                }
                keyboardType="number-pad"
                editable={!submitMutation.isPending}
                inputStyle={{ fontVariant: ["tabular-nums"] }}
              />

              <View style={[styles.twoCol, { gap: spacing.md }]}>
                <View style={styles.flex1}>
                  <InputField
                    testID="owner-sell-bedrooms"
                    label="Bedrooms"
                    required
                    placeholder="e.g. 4"
                    value={bedroomsInput}
                    onChangeText={(text) => {
                      setBedroomsInput(text);
                      clearFieldError("bedrooms");
                    }}
                    error={fieldErrors.bedrooms}
                    keyboardType="number-pad"
                    editable={!submitMutation.isPending}
                    inputStyle={{ fontVariant: ["tabular-nums"] }}
                  />
                </View>
                <View style={styles.flex1}>
                  <InputField
                    testID="owner-sell-bathrooms"
                    label="Bathrooms"
                    required
                    placeholder="e.g. 4"
                    value={bathroomsInput}
                    onChangeText={(text) => {
                      setBathroomsInput(text);
                      clearFieldError("bathrooms");
                    }}
                    error={fieldErrors.bathrooms}
                    keyboardType="number-pad"
                    editable={!submitMutation.isPending}
                    inputStyle={{ fontVariant: ["tabular-nums"] }}
                  />
                </View>
              </View>

              <InputField
                testID="owner-sell-description"
                label="Property highlights"
                required
                multiline
                placeholder="Plot size, sea or garden view, occupancy status, preferred agency timing"
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  clearFieldError("description");
                }}
                error={fieldErrors.description}
                helperText={`Minimum ${MIN_DESCRIPTION_LENGTH} characters.`}
                maxLength={1500}
                editable={!submitMutation.isPending}
                inputStyle={styles.descriptionInput}
              />

              <AppText variant="bodySm" color="onSurfaceVariant">
                Sending a duplicate request to the same agencies within{" "}
                {LEAD_DUPLICATE_WINDOW_DAYS} days is still delivered and flagged
                as a duplicate.
              </AppText>

              {formError ? (
                <ErrorBanner
                  testID="owner-sell-error"
                  message={formError}
                  onDismiss={() => setFormError(undefined)}
                />
              ) : null}

              <Button
                testID="owner-sell-submit"
                label="Submit request"
                variant="primary"
                fullWidth
                loading={submitMutation.isPending}
                onPress={() => {
                  void handleSubmit();
                }}
              />
            </View>
          )}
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
  noticeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inlineAction: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  priceToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  twoCol: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  descriptionInput: {
    minHeight: 112,
  },
  checkBadge: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  summaryCell: {
    width: "46%",
    gap: 2,
  },
});
