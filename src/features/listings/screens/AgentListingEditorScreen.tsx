import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import type {
  AgentListing,
  ListingPhoto,
  ListingStatus,
  UpsertListingInput,
} from "@/data/listings";
import {
  LISTING_MAX_PHOTOS,
  LISTING_MIN_PHOTOS,
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import { formatArea, formatPrice } from "@/shared/format";
import { pickAndCompressListingPhotos } from "@/shared/images";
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
  PropertyDetailSkeleton,
  StatusTag,
  type StatusTagVariant,
} from "@/shared/ui";
import {
  getListingErrorMessage,
  useArchiveListing,
  useDeleteListingPhoto,
  useMyListing,
  useReorderListingPhotos,
  useSaveListingDraft,
  useSubmitListingForReview,
  useUploadListingPhoto,
} from "../useListings";

const SUGGESTED_FEATURES = [
  "Sea view",
  "Private lift",
  "Terrace",
  "Pool",
  "Garden",
  "Vastu compliant",
  "Gated community",
  "Heritage facade",
  "Staff quarters",
  "Covered parking",
] as const;

const STATUS_BADGE: Record<
  ListingStatus,
  { label: string; variant: StatusTagVariant }
> = {
  draft: { label: "Draft", variant: "neutral" },
  pending_review: { label: "Pending review", variant: "outline" },
  published: { label: "Published", variant: "strong" },
  rejected: { label: "Rejected", variant: "muted" },
  archived: { label: "Archived", variant: "neutral" },
};

interface FieldErrors {
  title?: string;
  locality?: string;
  priceRupees?: string;
  areaSqft?: string;
  bedrooms?: string;
  bathrooms?: string;
  coordinates?: string;
  description?: string;
}

function parseWholeNumber(value: string): number | null {
  const cleaned = value.trim();
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : null;
}

function parseOptionalRupees(value: string): string | null {
  const cleaned = value.replace(/[,\s₹]/g, "").trim();
  if (!cleaned) {
    return null;
  }
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function parseOptionalCoord(
  value: string,
  min: number,
  max: number
): { valid: boolean; value: number | null } {
  const cleaned = value.trim();
  if (!cleaned) {
    return { valid: true, value: null };
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { valid: false, value: null };
  }
  return { valid: true, value: parsed };
}

interface EditorFormProps {
  listing: AgentListing | null;
  activeId: string | undefined;
  onCreatedListingId: (id: string) => void;
  onBack: () => void;
}

function AgentListingEditorForm({
  listing,
  activeId,
  onCreatedListingId,
  onBack,
}: EditorFormProps) {
  const { colors, radii, spacing } = useTheme();
  const saveMutation = useSaveListingDraft();
  const submitMutation = useSubmitListingForReview();
  const archiveMutation = useArchiveListing();
  const uploadMutation = useUploadListingPhoto();
  const deletePhotoMutation = useDeleteListingPhoto();
  const reorderMutation = useReorderListingPhotos();

  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [city, setCity] = useState<MarketCity>(listing?.city ?? MARKET_CITIES[0]);
  const [locality, setLocality] = useState(listing?.locality ?? "");
  const [propertyType, setPropertyType] = useState<PropertyType>(
    listing?.propertyType ?? PROPERTY_TYPES[0]
  );
  const [priceInput, setPriceInput] = useState(listing?.priceRupees ?? "");
  const [priceHidden, setPriceHidden] = useState(listing?.priceHidden ?? false);
  const [areaInput, setAreaInput] = useState(
    listing && listing.areaSqft > 0 ? String(listing.areaSqft) : ""
  );
  const [bedroomsInput, setBedroomsInput] = useState(
    listing ? String(listing.bedrooms) : "4"
  );
  const [bathroomsInput, setBathroomsInput] = useState(
    listing ? String(listing.bathrooms) : "4"
  );
  const [latitudeInput, setLatitudeInput] = useState(
    listing?.latitude !== null && listing?.latitude !== undefined
      ? String(listing.latitude)
      : ""
  );
  const [longitudeInput, setLongitudeInput] = useState(
    listing?.longitude !== null && listing?.longitude !== undefined
      ? String(listing.longitude)
      : ""
  );
  const [features, setFeatures] = useState<string[]>(listing?.features ?? []);
  const [customFeature, setCustomFeature] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const status: ListingStatus | null = listing?.status ?? null;
  const isArchived = status === "archived";
  const isPublished = status === "published";

  const photos = listing?.photos;
  const sortedPhotos = useMemo<ListingPhoto[]>(() => {
    if (!photos?.length) {
      return [];
    }
    return [...photos].sort((a, b) => a.position - b.position);
  }, [photos]);

  const parsedPricePreview = useMemo(() => {
    const parsed = parseOptionalRupees(priceInput);
    if (!parsed) {
      return null;
    }
    return formatPrice(parsed, { priceHidden: false });
  }, [priceInput]);

  const parsedAreaSqYd = useMemo(() => {
    const num = parseWholeNumber(areaInput);
    if (!num || num <= 0) {
      return null;
    }
    return formatArea(num, "sqyd");
  }, [areaInput]);

  const isBusy =
    saveMutation.isPending ||
    submitMutation.isPending ||
    archiveMutation.isPending ||
    uploadMutation.isPending ||
    deletePhotoMutation.isPending ||
    reorderMutation.isPending ||
    uploadStatus !== null;

  function toggleFeature(tag: string) {
    if (isArchived) {
      return;
    }
    setFeatures((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function addCustomFeature() {
    if (isArchived) {
      return;
    }
    const trimmed = customFeature.trim();
    if (!trimmed) {
      return;
    }
    if (!features.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setFeatures((prev) => [...prev, trimmed]);
    }
    setCustomFeature("");
  }

  function validateForm(): UpsertListingInput | null {
    const nextErrors: FieldErrors = {};
    const trimmedTitle = title.trim();
    const trimmedLocality = locality.trim();
    const trimmedDesc = description.trim();
    const parsedRupees = parseOptionalRupees(priceInput);
    const parsedArea = parseWholeNumber(areaInput);
    const parsedBeds = parseWholeNumber(bedroomsInput);
    const parsedBaths = parseWholeNumber(bathroomsInput);
    const latCheck = parseOptionalCoord(latitudeInput, -90, 90);
    const lngCheck = parseOptionalCoord(longitudeInput, -180, 180);

    if (trimmedTitle.length < 3) {
      nextErrors.title = "Enter a property title (at least 3 characters).";
    } else if (trimmedTitle.length > 140) {
      nextErrors.title = "Title must be 140 characters or fewer.";
    }
    if (trimmedLocality.length < 2) {
      nextErrors.locality = "Enter the locality or neighbourhood.";
    } else if (trimmedLocality.length > 120) {
      nextErrors.locality = "Locality must be 120 characters or fewer.";
    }
    if (priceInput.trim() && !parsedRupees) {
      nextErrors.priceRupees = "Enter a whole rupee amount without decimals.";
    } else if (!priceHidden && !parsedRupees) {
      nextErrors.priceRupees =
        "Enter the asking price in rupees or enable Price on request.";
    }
    if (!parsedArea || parsedArea <= 0) {
      nextErrors.areaSqft = "Enter a valid area in sq ft.";
    }
    if (parsedBeds === null || parsedBeds < 0 || parsedBeds > 30) {
      nextErrors.bedrooms = "Enter bedrooms (0–30).";
    }
    if (parsedBaths === null || parsedBaths < 0 || parsedBaths > 40) {
      nextErrors.bathrooms = "Enter bathrooms (0–40).";
    }
    if (!latCheck.valid || !lngCheck.valid) {
      nextErrors.coordinates =
        "Latitude must be -90 to 90 and longitude -180 to 180.";
    } else if ((latCheck.value === null) !== (lngCheck.value === null)) {
      nextErrors.coordinates =
        "Enter both latitude and longitude, or leave both blank.";
    }
    if (trimmedDesc.length < 10) {
      nextErrors.description = "Add a short description (at least 10 characters).";
    } else if (trimmedDesc.length > 4000) {
      nextErrors.description = "Description must be 4,000 characters or fewer.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    return {
      ...(activeId ? { id: activeId } : {}),
      title: trimmedTitle,
      description: trimmedDesc,
      city,
      locality: trimmedLocality,
      propertyType,
      priceRupees: parsedRupees,
      priceHidden,
      areaSqft: parsedArea as number,
      bedrooms: parsedBeds as number,
      bathrooms: parsedBaths as number,
      latitude: latCheck.value,
      longitude: lngCheck.value,
      features,
    };
  }

  async function persistDraft(): Promise<string | null> {
    setFormError(null);
    setFormNotice(null);
    const payload = validateForm();
    if (!payload) {
      setFormError("Fix the highlighted fields before saving.");
      return null;
    }

    try {
      const saved = await saveMutation.mutateAsync(payload);
      if (!activeId) {
        onCreatedListingId(saved.id);
      }
      return saved.id;
    } catch (err) {
      setFormError(getListingErrorMessage(err));
      return null;
    }
  }

  async function handleSaveDraft() {
    const savedId = await persistDraft();
    if (savedId) {
      setFormNotice(
        isPublished ? "Changes saved and live right away." : "Draft saved."
      );
    }
  }

  async function handleSubmitForReview() {
    const savedId = await persistDraft();
    if (!savedId) {
      return;
    }

    if (sortedPhotos.length < LISTING_MIN_PHOTOS) {
      setFormError(
        `Add at least ${LISTING_MIN_PHOTOS} photos before submitting for review. Draft is saved.`
      );
      return;
    }

    try {
      await submitMutation.mutateAsync(savedId);
      setFormNotice("Submitted for admin review.");
      onBack();
    } catch (err) {
      setFormError(getListingErrorMessage(err));
    }
  }

  async function handlePickAndUploadPhotos() {
    setFormError(null);
    setFormNotice(null);

    const remaining = LISTING_MAX_PHOTOS - sortedPhotos.length;
    if (remaining <= 0) {
      setFormError(`Maximum ${LISTING_MAX_PHOTOS} photos per listing.`);
      return;
    }

    let targetListingId = activeId;
    if (!targetListingId) {
      setFormNotice("Saving draft before uploading photos…");
      targetListingId = (await persistDraft()) ?? undefined;
      if (!targetListingId) {
        setFormNotice(null);
        setFormError(
          "Complete the required listing details above, then add photos."
        );
        return;
      }
      setFormNotice(null);
    }

    try {
      setUploadStatus("Opening photo library…");
      const pickResult = await pickAndCompressListingPhotos(remaining);
      if (pickResult.permissionDenied) {
        setFormError(
          "Photo library permission was denied. Enable it in Android settings to upload images."
        );
        return;
      }
      if (pickResult.canceled || pickResult.photos.length === 0) {
        return;
      }

      const startPos = sortedPhotos.length;
      for (let i = 0; i < pickResult.photos.length; i += 1) {
        const photo = pickResult.photos[i];
        setUploadStatus(
          `Uploading photo ${i + 1} of ${pickResult.photos.length}…`
        );
        await uploadMutation.mutateAsync({
          listingId: targetListingId,
          photo: {
            uri: photo.uri,
            thumbUri: photo.thumbUri,
            position: startPos + i,
          },
        });
      }
      setFormNotice(
        pickResult.photos.length === 1
          ? "Photo uploaded."
          : `${pickResult.photos.length} photos uploaded.`
      );
    } catch (err) {
      setFormError(getListingErrorMessage(err));
    } finally {
      setUploadStatus(null);
    }
  }

  function handleDeletePhoto(photo: ListingPhoto) {
    if (!activeId || isArchived) {
      return;
    }
    if (isPublished && sortedPhotos.length <= LISTING_MIN_PHOTOS) {
      setFormError(
        `Published listings must keep at least ${LISTING_MIN_PHOTOS} photos.`
      );
      return;
    }

    Alert.alert("Remove photo?", "This photo will be deleted from the listing.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          setFormError(null);
          void deletePhotoMutation
            .mutateAsync({ listingId: activeId, photoId: photo.id })
            .catch((err) => setFormError(getListingErrorMessage(err)));
        },
      },
    ]);
  }

  function handleMovePhoto(index: number, direction: -1 | 1) {
    if (!activeId || isArchived) {
      return;
    }
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedPhotos.length) {
      return;
    }
    const nextOrder = [...sortedPhotos];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);

    setFormError(null);
    void reorderMutation
      .mutateAsync({
        listingId: activeId,
        orderedPhotoIds: nextOrder.map((photo) => photo.id),
      })
      .catch((err) => setFormError(getListingErrorMessage(err)));
  }

  function handleArchive() {
    if (!activeId || isArchived) {
      return;
    }
    Alert.alert(
      "Archive listing?",
      "This listing will be hidden from buyers. You can still view it under Archived.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => {
            setFormError(null);
            void archiveMutation
              .mutateAsync(activeId)
              .then(() => onBack())
              .catch((err) => setFormError(getListingErrorMessage(err)));
          },
        },
      ]
    );
  }

  const extraFeatures = features.filter(
    (tag) => !(SUGGESTED_FEATURES as readonly string[]).includes(tag)
  );
  const canDeletePhotos =
    !isArchived && (!isPublished || sortedPhotos.length > LISTING_MIN_PHOTOS);

  return (
    <KeyboardAvoidingView
      style={styles.flex1}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: spacing.pageMargin,
          paddingTop: spacing.lg,
          paddingBottom: spacing.section,
          gap: spacing.xl,
        }}
      >
        {isPublished ? (
          <ErrorBanner
            testID="listing-editor-published-notice"
            tone="neutral"
            message={`Edits to a published listing stay live with no re-approval. You must keep at least ${LISTING_MIN_PHOTOS} photos.`}
          />
        ) : null}

        {status === "rejected" ? (
          <ErrorBanner
            testID="listing-editor-rejected-notice"
            tone="error"
            message={
              listing?.reviewNote
                ? `Rejected by admin review: ${listing.reviewNote}`
                : "Rejected by admin review. Update the details below and resubmit."
            }
          />
        ) : null}

        {!status || status === "draft" ? (
          <ErrorBanner
            testID="listing-editor-draft-notice"
            tone="neutral"
            message={`Saved as draft. Add ${LISTING_MIN_PHOTOS} to ${LISTING_MAX_PHOTOS} photos to submit this listing for review.`}
          />
        ) : null}

        {status === "pending_review" ? (
          <ErrorBanner
            testID="listing-editor-pending-notice"
            tone="neutral"
            message="Waiting for admin review. You can still update details while it is in the queue."
          />
        ) : null}

        {isArchived ? (
          <ErrorBanner
            testID="listing-editor-archived-notice"
            tone="neutral"
            message="This listing is archived and hidden from buyers."
          />
        ) : null}

        {formError ? (
          <ErrorBanner
            testID="listing-editor-form-error"
            tone="error"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        ) : null}

        {formNotice ? (
          <ErrorBanner
            testID="listing-editor-form-notice"
            tone="neutral"
            message={formNotice}
            onDismiss={() => setFormNotice(null)}
          />
        ) : null}

        <View style={{ gap: spacing.lg }}>
          <InputField
            testID="listing-input-title"
            accessibilityLabel="Property title"
            label="Property title"
            required
            editable={!isArchived}
            placeholder="e.g. Sea Crest Residence"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (fieldErrors.title) {
                setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }
            }}
            error={fieldErrors.title}
          />

          <View style={{ gap: spacing.xs }}>
            <AppText variant="labelMd" color="onSurfaceVariant">
              Property type *
            </AppText>
            <View style={[styles.wrapRow, { gap: spacing.sm }]}>
              {PROPERTY_TYPES.map((type) => (
                <Chip
                  key={type}
                  testID={`listing-type-${type.toLowerCase().replace(/\s+/g, "-")}`}
                  accessibilityLabel={`Property type ${type}`}
                  label={type}
                  selected={propertyType === type}
                  disabled={isArchived}
                  onPress={() => setPropertyType(type)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="labelMd" color="onSurfaceVariant">
              City *
            </AppText>
            <View style={[styles.wrapRow, { gap: spacing.sm }]}>
              {MARKET_CITIES.map((option) => (
                <Chip
                  key={option}
                  testID={`listing-city-${option.toLowerCase().replace(/\s+/g, "-")}`}
                  accessibilityLabel={`City ${option}`}
                  label={option}
                  selected={city === option}
                  disabled={isArchived}
                  onPress={() => setCity(option)}
                />
              ))}
            </View>
          </View>

          <InputField
            testID="listing-input-locality"
            accessibilityLabel="Locality"
            label="Locality"
            required
            editable={!isArchived}
            placeholder="e.g. Worli, Malabar Hill, Assagao"
            value={locality}
            onChangeText={(text) => {
              setLocality(text);
              if (fieldErrors.locality) {
                setFieldErrors((prev) => ({ ...prev, locality: undefined }));
              }
            }}
            error={fieldErrors.locality}
          />
        </View>

        <Card padding="md" style={{ gap: spacing.md }}>
          <InputField
            testID="listing-input-price"
            accessibilityLabel="Asking price in rupees"
            label="Asking price (₹)"
            required={!priceHidden}
            editable={!isArchived}
            keyboardType="number-pad"
            placeholder="e.g. 185000000"
            value={priceInput}
            onChangeText={(text) => {
              setPriceInput(text.replace(/[^\d]/g, ""));
              if (fieldErrors.priceRupees) {
                setFieldErrors((prev) => ({
                  ...prev,
                  priceRupees: undefined,
                }));
              }
            }}
            error={fieldErrors.priceRupees}
            helperText={
              parsedPricePreview
                ? priceHidden
                  ? `Internal asking ${parsedPricePreview} (hidden from buyers)`
                  : `Displays as ${parsedPricePreview}`
                : "Whole INR rupees (for example 185000000 for ₹18.5 Cr)"
            }
          />

          <Divider />

          <Pressable
            testID="listing-price-hidden-toggle"
            accessibilityRole="switch"
            accessibilityLabel="Price on request, hide price from buyers"
            accessibilityState={{ checked: priceHidden, disabled: isArchived }}
            disabled={isArchived}
            onPress={() => setPriceHidden((prev) => !prev)}
            style={[styles.toggleRow, { gap: spacing.md }]}
          >
            <View style={styles.flex1}>
              <AppText variant="titleMd" color="onSurface">
                Price on request
              </AppText>
              <AppText variant="bodySm" color="onSurfaceVariant">
                Hide the asking price from buyers in search and detail views.
              </AppText>
            </View>
            <Switch
              value={priceHidden}
              disabled={isArchived}
              onValueChange={setPriceHidden}
              trackColor={{
                false: colors.surfaceContainerHigh,
                true: colors.primary,
              }}
              thumbColor={colors.surfaceContainerLowest}
            />
          </Pressable>
        </Card>

        <View style={{ gap: spacing.lg }}>
          <InputField
            testID="listing-input-area"
            accessibilityLabel="Area in square feet"
            label="Carpet / built-up area (sq ft)"
            required
            editable={!isArchived}
            keyboardType="number-pad"
            placeholder="e.g. 4520"
            value={areaInput}
            onChangeText={(text) => {
              setAreaInput(text.replace(/[^\d]/g, ""));
              if (fieldErrors.areaSqft) {
                setFieldErrors((prev) => ({ ...prev, areaSqft: undefined }));
              }
            }}
            error={fieldErrors.areaSqft}
            helperText={
              parsedAreaSqYd
                ? `Equivalent to ${parsedAreaSqYd} (1 sq yd = 9 sq ft)`
                : "Stored in sq ft"
            }
          />

          <View style={[styles.twoCol, { gap: spacing.md }]}>
            <View style={styles.flex1}>
              <InputField
                testID="listing-input-bedrooms"
                accessibilityLabel="Bedrooms"
                label="Bedrooms"
                required
                editable={!isArchived}
                keyboardType="number-pad"
                value={bedroomsInput}
                onChangeText={(text) =>
                  setBedroomsInput(text.replace(/[^\d]/g, ""))
                }
                error={fieldErrors.bedrooms}
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                testID="listing-input-bathrooms"
                accessibilityLabel="Bathrooms"
                label="Bathrooms"
                required
                editable={!isArchived}
                keyboardType="number-pad"
                value={bathroomsInput}
                onChangeText={(text) =>
                  setBathroomsInput(text.replace(/[^\d]/g, ""))
                }
                error={fieldErrors.bathrooms}
              />
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="labelMd" color="onSurfaceVariant">
              Coordinates (optional)
            </AppText>
            <View style={[styles.twoCol, { gap: spacing.md }]}>
              <View style={styles.flex1}>
                <InputField
                  testID="listing-input-latitude"
                  accessibilityLabel="Latitude"
                  editable={!isArchived}
                  keyboardType="decimal-pad"
                  placeholder="Latitude"
                  value={latitudeInput}
                  onChangeText={setLatitudeInput}
                />
              </View>
              <View style={styles.flex1}>
                <InputField
                  testID="listing-input-longitude"
                  accessibilityLabel="Longitude"
                  editable={!isArchived}
                  keyboardType="decimal-pad"
                  placeholder="Longitude"
                  value={longitudeInput}
                  onChangeText={setLongitudeInput}
                />
              </View>
            </View>
            {fieldErrors.coordinates ? (
              <AppText variant="labelMd" color="error" accessibilityRole="alert">
                {fieldErrors.coordinates}
              </AppText>
            ) : null}
          </View>

          <InputField
            testID="listing-input-description"
            accessibilityLabel="Editorial description"
            label="Editorial description"
            required
            multiline
            editable={!isArchived}
            placeholder="Describe the architecture, light, views, and private amenities."
            value={description}
            onChangeText={(text) => {
              setDescription(text);
              if (fieldErrors.description) {
                setFieldErrors((prev) => ({
                  ...prev,
                  description: undefined,
                }));
              }
            }}
            error={fieldErrors.description}
          />
        </View>

        <View style={{ gap: spacing.md }}>
          <AppText variant="labelMd" color="onSurfaceVariant">
            Feature tags
          </AppText>
          <View style={[styles.wrapRow, { gap: spacing.sm }]}>
            {SUGGESTED_FEATURES.map((tag) => (
              <Chip
                key={tag}
                testID={`listing-feature-${tag.toLowerCase().replace(/\s+/g, "-")}`}
                accessibilityLabel={`Feature ${tag}`}
                label={tag}
                selected={features.includes(tag)}
                disabled={isArchived}
                onPress={() => toggleFeature(tag)}
              />
            ))}
            {extraFeatures.map((tag) => (
              <Chip
                key={tag}
                testID={`listing-feature-custom-${tag.toLowerCase().replace(/\s+/g, "-")}`}
                accessibilityLabel={`Remove feature ${tag}`}
                label={`${tag} ×`}
                selected
                disabled={isArchived}
                onPress={() => toggleFeature(tag)}
              />
            ))}
          </View>

          {!isArchived ? (
            <View style={[styles.customFeatureRow, { gap: spacing.sm }]}>
              <View style={styles.flex1}>
                <InputField
                  testID="listing-input-custom-feature"
                  accessibilityLabel="Add custom feature tag"
                  placeholder="Add custom feature"
                  value={customFeature}
                  onChangeText={setCustomFeature}
                  onSubmitEditing={addCustomFeature}
                  returnKeyType="done"
                />
              </View>
              <Button
                testID="listing-add-feature-button"
                accessibilityLabel="Add custom feature"
                label="Add"
                variant="secondary"
                size="sm"
                disabled={!customFeature.trim()}
                onPress={addCustomFeature}
              />
            </View>
          ) : null}
        </View>

        <View style={{ gap: spacing.md }}>
          <View style={[styles.sectionHeader, { gap: spacing.sm }]}>
            <AppText variant="labelMd" color="onSurface">
              Photos
            </AppText>
            <AppText variant="labelSm" color="onSurfaceVariant" tabular>
              {sortedPhotos.length} / {LISTING_MAX_PHOTOS} · Min{" "}
              {LISTING_MIN_PHOTOS} required
            </AppText>
          </View>

          {isPublished && sortedPhotos.length <= LISTING_MIN_PHOTOS ? (
            <AppText variant="bodySm" color="onSurfaceVariant">
              Add another photo before removing one. Published listings must
              keep at least {LISTING_MIN_PHOTOS} photos.
            </AppText>
          ) : null}

          {sortedPhotos.map((photo, index) => (
            <Card
              key={photo.id}
              testID={`listing-photo-item-${index}`}
              padding="sm"
              style={{ gap: spacing.sm }}
            >
              <View style={[styles.photoRow, { gap: spacing.md }]}>
                <Image
                  source={{ uri: photo.thumbUrl || photo.publicUrl }}
                  accessibilityLabel={`Listing photo ${index + 1}`}
                  style={[
                    styles.photoThumb,
                    {
                      borderRadius: radii.sm,
                      backgroundColor: colors.surfaceContainer,
                    },
                  ]}
                  resizeMode="cover"
                />
                <View style={[styles.flex1, { gap: spacing.xs }]}>
                  <View style={[styles.photoMetaRow, { gap: spacing.sm }]}>
                    <AppText variant="titleMd" color="onSurface" tabular>
                      Photo {index + 1}
                    </AppText>
                    {index === 0 ? (
                      <StatusTag label="Cover" variant="strong" />
                    ) : null}
                  </View>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    {index === 0
                      ? "Shown first in search and detail galleries."
                      : "Use arrows to move this photo earlier or later."}
                  </AppText>
                  {!isArchived ? (
                    <View style={[styles.photoActionsRow, { gap: spacing.xs }]}>
                      <Pressable
                        testID={`listing-photo-left-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Move photo ${index + 1} left`}
                        disabled={index === 0 || isBusy}
                        onPress={() => handleMovePhoto(index, -1)}
                        style={({ pressed }) => [
                          styles.photoIconBtn,
                          {
                            borderRadius: radii.full,
                            borderColor: colors.outlineVariant,
                            backgroundColor: colors.surfaceContainer,
                            opacity:
                              index === 0 || isBusy ? 0.35 : pressed ? 0.75 : 1,
                          },
                        ]}
                      >
                        <AppText variant="titleMd" color="onSurface">
                          ‹
                        </AppText>
                      </Pressable>
                      <Pressable
                        testID={`listing-photo-right-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Move photo ${index + 1} right`}
                        disabled={index === sortedPhotos.length - 1 || isBusy}
                        onPress={() => handleMovePhoto(index, 1)}
                        style={({ pressed }) => [
                          styles.photoIconBtn,
                          {
                            borderRadius: radii.full,
                            borderColor: colors.outlineVariant,
                            backgroundColor: colors.surfaceContainer,
                            opacity:
                              index === sortedPhotos.length - 1 || isBusy
                                ? 0.35
                                : pressed
                                  ? 0.75
                                  : 1,
                          },
                        ]}
                      >
                        <AppText variant="titleMd" color="onSurface">
                          ›
                        </AppText>
                      </Pressable>
                      <Pressable
                        testID={`listing-photo-delete-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove photo ${index + 1}`}
                        disabled={!canDeletePhotos || isBusy}
                        onPress={() => handleDeletePhoto(photo)}
                        style={({ pressed }) => [
                          styles.photoDeleteBtn,
                          {
                            borderRadius: radii.full,
                            borderColor: colors.outlineVariant,
                            opacity:
                              !canDeletePhotos || isBusy
                                ? 0.35
                                : pressed
                                  ? 0.75
                                  : 1,
                          },
                        ]}
                      >
                        <AppText variant="labelMd" color="error">
                          Remove
                        </AppText>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            </Card>
          ))}

          {uploadStatus ? (
            <View
              testID="listing-photo-upload-progress"
              style={[
                styles.uploadRow,
                {
                  borderRadius: radii.md,
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  padding: spacing.md,
                  gap: spacing.sm,
                },
              ]}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <AppText variant="bodySm" color="onSurface">
                {uploadStatus}
              </AppText>
            </View>
          ) : null}

          {!isArchived ? (
            <Button
              testID="listing-photo-add"
              accessibilityLabel="Add photos"
              label={
                sortedPhotos.length >= LISTING_MAX_PHOTOS
                  ? `Photo limit reached (${LISTING_MAX_PHOTOS} / ${LISTING_MAX_PHOTOS})`
                  : `Add photos (${LISTING_MAX_PHOTOS - sortedPhotos.length} remaining)`
              }
              variant="secondary"
              disabled={sortedPhotos.length >= LISTING_MAX_PHOTOS || isBusy}
              onPress={() => {
                void handlePickAndUploadPhotos();
              }}
            />
          ) : null}
        </View>

        {activeId && !isArchived ? (
          <View style={{ paddingTop: spacing.sm }}>
            <Button
              testID="listing-editor-archive"
              accessibilityLabel="Archive listing"
              label="Archive listing"
              variant="ghost"
              fullWidth
              disabled={isBusy}
              loading={archiveMutation.isPending}
              onPress={handleArchive}
            />
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.surfaceContainerLow,
            borderTopColor: colors.outlineVariant,
            paddingHorizontal: spacing.pageMargin,
            paddingVertical: spacing.md,
            gap: spacing.md,
          },
        ]}
      >
        {isArchived ? (
          <Button
            testID="listing-editor-done-archived"
            label="Back to listings"
            variant="secondary"
            fullWidth
            onPress={onBack}
          />
        ) : isPublished || status === "pending_review" ? (
          <Button
            testID="listing-editor-save"
            label="Save changes"
            variant="primary"
            fullWidth
            loading={saveMutation.isPending}
            disabled={isBusy}
            onPress={() => {
              void handleSaveDraft();
            }}
          />
        ) : (
          <>
            <Button
              testID="listing-editor-save-draft"
              label="Save draft"
              variant="secondary"
              loading={saveMutation.isPending}
              disabled={isBusy}
              onPress={() => {
                void handleSaveDraft();
              }}
              style={styles.flex1}
            />
            <Button
              testID="listing-editor-submit"
              label="Submit for review"
              variant="primary"
              loading={submitMutation.isPending}
              disabled={isBusy}
              onPress={() => {
                void handleSubmitForReview();
              }}
              style={styles.flex1}
            />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

export function AgentListingEditorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const routeId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { colors, radii, spacing } = useTheme();
  const [createdListing, setCreatedListing] = useState<{
    forRoute: boolean;
    id: string;
  } | null>(null);
  const [newFormSession, setNewFormSession] = useState(0);

  const activeId =
    routeId ?? (createdListing && !createdListing.forRoute ? createdListing.id : undefined);

  const {
    data: listing,
    isLoading,
    error: loadError,
    refetch,
  } = useMyListing(activeId);

  function handleBack() {
    if (!routeId) {
      setCreatedListing(null);
      setNewFormSession((prev) => prev + 1);
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(agent)");
    }
  }

  const badge = listing
    ? STATUS_BADGE[listing.status]
    : { label: "New draft", variant: "neutral" as StatusTagVariant };

  const headerBar = (
    <View
      style={[
        styles.headerBar,
        {
          borderBottomColor: colors.outlineVariant,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
          gap: spacing.sm,
        },
      ]}
    >
      <Pressable
        testID="listing-editor-back"
        accessibilityRole="button"
        accessibilityLabel="Back to My listings"
        onPress={handleBack}
        style={({ pressed }) => [
          styles.backButton,
          { borderRadius: radii.full, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <AppText variant="headlineMd" color="onSurface">
          ‹
        </AppText>
      </Pressable>
      <AppText variant="headlineMd" color="onSurface" style={styles.flex1}>
        {activeId ? "Edit listing" : "Add listing"}
      </AppText>
      <StatusTag
        testID="listing-editor-status-badge"
        label={badge.label}
        variant={badge.variant}
      />
    </View>
  );

  if (routeId && isLoading) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {headerBar}
        <ScrollView
          contentContainerStyle={{
            padding: spacing.pageMargin,
            gap: spacing.lg,
          }}
        >
          <PropertyDetailSkeleton testID="listing-editor-skeleton" />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (routeId && loadError) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {headerBar}
        <View style={{ padding: spacing.pageMargin }}>
          <ErrorState
            testID="listing-editor-load-error"
            title="Couldn't load listing"
            message={getListingErrorMessage(loadError)}
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (routeId && !listing) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {headerBar}
        <View style={{ padding: spacing.pageMargin }}>
          <ErrorState
            testID="listing-editor-not-found"
            title="Listing not found"
            message="This listing may have been removed or belongs to another account."
            retryLabel="Back to listings"
            onRetry={handleBack}
          />
        </View>
      </SafeAreaView>
    );
  }

  const formKey = routeId ?? `new-${newFormSession}`;

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {headerBar}
      <AgentListingEditorForm
        key={formKey}
        listing={listing ?? null}
        activeId={activeId}
        onCreatedListingId={(id) =>
          setCreatedListing({ forRoute: Boolean(routeId), id })
        }
        onBack={handleBack}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    minHeight: 56,
  },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  twoCol: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  customFeatureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  photoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  photoThumb: {
    width: 84,
    height: 84,
  },
  photoMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  photoActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    paddingTop: 4,
  },
  photoIconBtn: {
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  photoDeleteBtn: {
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
  },
  flex1: {
    flex: 1,
  },
});
