import { LISTING_MAX_PHOTOS } from "@/shared/constants";
import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type {
  AgentListing,
  ListingPhoto,
  LocalPhotoUpload,
  UpsertListingInput,
} from "./types";

export type {
  AgentListing,
  ListingPhoto,
  ListingStatus,
  LocalPhotoUpload,
  UpsertListingInput,
} from "./types";

export const LISTING_PHOTOS_BUCKET = "listing-photos";

export const listingsQueryKeys = {
  all: ["listings"] as const,
  mine: () => ["listings", "mine"] as const,
  detail: (id: string) => ["listings", "detail", id] as const,
};

type ListingRow = Database["public"]["Tables"]["listings"]["Row"];
type ListingPhotoRow = Database["public"]["Tables"]["listing_photos"]["Row"];
type ListingWithPhotosRow = ListingRow & {
  listing_photos?: ListingPhotoRow[] | null;
};

const LISTING_SELECT =
  "id, agent_id, title, description, city, locality, property_type, price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, latitude, longitude, features, status, review_note, reviewed_by, reviewed_at, created_at, updated_at, listing_photos(id, listing_id, agent_id, storage_path, thumb_path, position, created_at)";

function normalizeListingError(err: unknown): DataError {
  if (typeof err === "object" && err !== null) {
    const raw = err as { code?: unknown; message?: unknown };
    const message = typeof raw.message === "string" ? raw.message : "";
    if (raw.code === "28000" || message === "unauthorized") {
      return new DataError("unauthorized");
    }
    if (message === "agent_id_immutable" || message === "forbidden") {
      return new DataError("forbidden");
    }
    if (raw.code === "P0002" || message === "not_found") {
      return new DataError("not_found");
    }
    if (message.includes("max_photos_exceeded")) {
      return new DataError(
        "invalid_input",
        `A listing can have at most ${LISTING_MAX_PHOTOS} photos.`
      );
    }
  }
  return normalizeError(err);
}

function generateUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function resolvePhotoUrl(storagePath: string): string {
  const supabase = getSupabaseClient();
  return supabase.storage.from(LISTING_PHOTOS_BUCKET).getPublicUrl(storagePath)
    .data.publicUrl;
}

export function mapListingPhoto(row: ListingPhotoRow): ListingPhoto {
  return {
    id: row.id,
    listingId: row.listing_id,
    agentId: row.agent_id,
    storagePath: row.storage_path,
    thumbPath: row.thumb_path,
    publicUrl: resolvePhotoUrl(row.storage_path),
    thumbUrl: resolvePhotoUrl(row.thumb_path),
    position: row.position,
    createdAt: row.created_at,
  };
}

function mapListingPrice(value: number | string | null): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function mapAgentListing(row: ListingWithPhotosRow): AgentListing {
  const photos = [...(row.listing_photos ?? [])]
    .sort((a, b) => {
      if (a.position !== b.position) {
        return a.position - b.position;
      }
      if (a.created_at !== b.created_at) {
        return a.created_at.localeCompare(b.created_at);
      }
      return a.id.localeCompare(b.id);
    })
    .map(mapListingPhoto);

  return {
    id: row.id,
    agentId: row.agent_id,
    title: row.title,
    description: row.description,
    city: row.city,
    locality: row.locality,
    propertyType: row.property_type,
    priceRupees: mapListingPrice(row.price_rupees),
    priceHidden: row.price_hidden,
    areaSqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    latitude: row.latitude,
    longitude: row.longitude,
    features: row.features ?? [],
    status: row.status,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photos,
  };
}

function normalizePriceInput(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new DataError("invalid_input", "Enter a valid whole-rupee price.");
  }
  if (BigInt(trimmed) <= 0n) {
    throw new DataError("invalid_input", "Price must be greater than zero.");
  }
  return trimmed;
}

async function requireAuthenticatedUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const userId = session?.user?.id;
  if (!userId) {
    throw new DataError("unauthorized");
  }
  return userId;
}

async function readLocalImageBytes(uri: string): Promise<ArrayBuffer> {
  const trimmed = uri.trim();
  if (!trimmed) {
    throw new DataError("invalid_input", "Select a valid image file.");
  }
  const response = await fetch(trimmed);
  if (!response.ok) {
    throw new DataError("invalid_input", "Could not read the selected image.");
  }
  return await response.arrayBuffer();
}

export async function listMyListings(): Promise<AgentListing[]> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("listings")
      .select(LISTING_SELECT)
      .eq("agent_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw error;
    }

    return ((data ?? []) as unknown as ListingWithPhotosRow[]).map(
      mapAgentListing
    );
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function getMyListingById(id: string): Promise<AgentListing> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("listings")
      .select(LISTING_SELECT)
      .eq("id", trimmedId)
      .eq("agent_id", userId)
      .single();

    if (error) {
      throw error;
    }

    return mapAgentListing(data as unknown as ListingWithPhotosRow);
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function saveListingDraft(
  input: UpsertListingInput
): Promise<AgentListing> {
  try {
    const userId = await requireAuthenticatedUserId();
    const title = input.title.trim();
    const description = (input.description ?? "").trim();
    const locality = input.locality.trim();
    const priceRupees = normalizePriceInput(input.priceRupees);
    const features = (input.features ?? [])
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    if (
      title.length < 3 ||
      title.length > 140 ||
      description.length > 4000 ||
      locality.length < 2 ||
      locality.length > 120 ||
      !Number.isInteger(input.areaSqft) ||
      input.areaSqft <= 0 ||
      !Number.isInteger(input.bedrooms) ||
      input.bedrooms < 0 ||
      input.bedrooms > 30 ||
      !Number.isInteger(input.bathrooms) ||
      input.bathrooms < 0 ||
      input.bathrooms > 40
    ) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();

    if (input.id) {
      const { data, error } = await supabase
        .from("listings")
        .update({
          title,
          description,
          city: input.city,
          locality,
          property_type: input.propertyType,
          price_rupees: priceRupees,
          price_hidden: input.priceHidden,
          area_sqft: input.areaSqft,
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          features,
        })
        .eq("id", input.id)
        .eq("agent_id", userId)
        .select(LISTING_SELECT)
        .single();

      if (error) {
        throw error;
      }

      return mapAgentListing(data as unknown as ListingWithPhotosRow);
    }

    const { data, error } = await supabase
      .from("listings")
      .insert({
        agent_id: userId,
        title,
        description,
        city: input.city,
        locality,
        property_type: input.propertyType,
        price_rupees: priceRupees,
        price_hidden: input.priceHidden,
        area_sqft: input.areaSqft,
        bedrooms: input.bedrooms,
        bathrooms: input.bathrooms,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        features,
        status: "draft",
      })
      .select(LISTING_SELECT)
      .single();

    if (error) {
      throw error;
    }

    return mapAgentListing(data as unknown as ListingWithPhotosRow);
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function submitListingForReview(
  listingId: string
): Promise<AgentListing> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("listings")
      .update({ status: "pending_review" })
      .eq("id", trimmedId)
      .eq("agent_id", userId)
      .select(LISTING_SELECT)
      .single();

    if (error) {
      throw error;
    }

    return mapAgentListing(data as unknown as ListingWithPhotosRow);
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function archiveListing(listingId: string): Promise<AgentListing> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("listings")
      .update({ status: "archived" })
      .eq("id", trimmedId)
      .eq("agent_id", userId)
      .select(LISTING_SELECT)
      .single();

    if (error) {
      throw error;
    }

    return mapAgentListing(data as unknown as ListingWithPhotosRow);
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function uploadListingPhoto(
  listingId: string,
  photo: LocalPhotoUpload
): Promise<ListingPhoto> {
  const supabase = getSupabaseClient();
  let uploadedMainPath: string | null = null;
  let uploadedThumbPath: string | null = null;

  try {
    const trimmedListingId = listingId.trim();
    if (!trimmedListingId) {
      throw new DataError("invalid_input");
    }

    const agentId = await requireAuthenticatedUserId();

    const { data: existingPhotos, error: countError } = await supabase
      .from("listing_photos")
      .select("position")
      .eq("listing_id", trimmedListingId)
      .order("position", { ascending: true });

    if (countError) {
      throw countError;
    }

    if ((existingPhotos?.length ?? 0) >= LISTING_MAX_PHOTOS) {
      throw new DataError(
        "invalid_input",
        `A listing can have at most ${LISTING_MAX_PHOTOS} photos.`
      );
    }

    const usedPositions = new Set((existingPhotos ?? []).map((p) => p.position));
    let targetPosition = photo.position;
    if (targetPosition === undefined) {
      for (let i = 0; i < LISTING_MAX_PHOTOS; i += 1) {
        if (!usedPositions.has(i)) {
          targetPosition = i;
          break;
        }
      }
      targetPosition = targetPosition ?? 0;
    }

    if (
      !Number.isInteger(targetPosition) ||
      targetPosition < 0 ||
      targetPosition >= LISTING_MAX_PHOTOS
    ) {
      throw new DataError("invalid_input");
    }

    const photoUuid = generateUuid();
    const storagePath = `${agentId}/${trimmedListingId}/${photoUuid}.jpg`;
    const thumbPath = `${agentId}/${trimmedListingId}/${photoUuid}_thumb.jpg`;

    const mainBytes = await readLocalImageBytes(photo.uri);
    const thumbBytes = photo.thumbUri
      ? await readLocalImageBytes(photo.thumbUri)
      : mainBytes;

    const { error: mainUploadError } = await supabase.storage
      .from(LISTING_PHOTOS_BUCKET)
      .upload(storagePath, mainBytes, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (mainUploadError) {
      throw mainUploadError;
    }
    uploadedMainPath = storagePath;

    const { error: thumbUploadError } = await supabase.storage
      .from(LISTING_PHOTOS_BUCKET)
      .upload(thumbPath, thumbBytes, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (thumbUploadError) {
      throw thumbUploadError;
    }
    uploadedThumbPath = thumbPath;

    const { data, error: insertError } = await supabase
      .from("listing_photos")
      .insert({
        listing_id: trimmedListingId,
        agent_id: agentId,
        storage_path: storagePath,
        thumb_path: thumbPath,
        position: targetPosition,
      })
      .select(
        "id, listing_id, agent_id, storage_path, thumb_path, position, created_at"
      )
      .single();

    if (insertError) {
      throw insertError;
    }

    return mapListingPhoto(data);
  } catch (err) {
    const pathsToRemove = [uploadedMainPath, uploadedThumbPath].filter(
      (p): p is string => p !== null
    );
    if (pathsToRemove.length > 0) {
      try {
        await supabase.storage.from(LISTING_PHOTOS_BUCKET).remove(pathsToRemove);
      } catch {
        // Ignore cleanup failure so the original error surfaces cleanly.
      }
    }
    throw normalizeListingError(err);
  }
}

export async function deleteListingPhoto(photoId: string): Promise<void> {
  try {
    const trimmedId = photoId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const agentId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data: photo, error: fetchError } = await supabase
      .from("listing_photos")
      .select("id, storage_path, thumb_path")
      .eq("id", trimmedId)
      .eq("agent_id", agentId)
      .single();

    if (fetchError) {
      throw fetchError;
    }

    // Delete DB row FIRST so I5 min_photos_required blocks deletion before files are removed.
    const { error: deleteError } = await supabase
      .from("listing_photos")
      .delete()
      .eq("id", trimmedId)
      .eq("agent_id", agentId);

    if (deleteError) {
      throw deleteError;
    }

    try {
      await supabase.storage
        .from(LISTING_PHOTOS_BUCKET)
        .remove([photo.storage_path, photo.thumb_path]);
    } catch {
      // Storage cleanup is best-effort after the DB row is safely removed.
    }
  } catch (err) {
    throw normalizeListingError(err);
  }
}

export async function reorderListingPhotos(
  listingId: string,
  orderedPhotoIds: string[]
): Promise<ListingPhoto[]> {
  try {
    const trimmedListingId = listingId.trim();
    if (
      !trimmedListingId ||
      orderedPhotoIds.length === 0 ||
      orderedPhotoIds.length > LISTING_MAX_PHOTOS
    ) {
      throw new DataError("invalid_input");
    }

    const uniqueIds = new Set(orderedPhotoIds);
    if (uniqueIds.size !== orderedPhotoIds.length) {
      throw new DataError("invalid_input");
    }

    const agentId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const results = await Promise.all(
      orderedPhotoIds.map((photoId, index) =>
        supabase
          .from("listing_photos")
          .update({ position: index })
          .eq("id", photoId)
          .eq("listing_id", trimmedListingId)
          .eq("agent_id", agentId)
          .select(
            "id, listing_id, agent_id, storage_path, thumb_path, position, created_at"
          )
          .single()
      )
    );

    const photos: ListingPhoto[] = [];
    for (const result of results) {
      if (result.error) {
        throw result.error;
      }
      photos.push(mapListingPhoto(result.data));
    }

    return photos.sort((a, b) => a.position - b.position);
  } catch (err) {
    throw normalizeListingError(err);
  }
}
