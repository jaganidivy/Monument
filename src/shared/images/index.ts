import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

/** Target full-size photo longest edge in pixels (architecture.md §12). */
export const FULL_IMAGE_MAX_EDGE = 1600;
/** Target JPEG compression quality for full-size photos (aims for ≤400 KB). */
export const FULL_IMAGE_QUALITY = 0.72;

/** Target thumbnail longest edge in pixels for list screens (egress budget). */
export const THUMB_IMAGE_MAX_EDGE = 480;
/** Target JPEG compression quality for thumbnail copies. */
export const THUMB_IMAGE_QUALITY = 0.65;

export interface CompressedListingPhoto {
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
}

export interface PickListingPhotosResult {
  canceled: boolean;
  permissionDenied: boolean;
  photos: CompressedListingPhoto[];
}

function getResizeDimensions(
  width: number | undefined,
  height: number | undefined,
  maxEdge: number
): { width?: number; height?: number } | null {
  if (!width || !height || width <= 0 || height <= 0) {
    return null;
  }
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return null;
  }
  if (width >= height) {
    return { width: maxEdge };
  }
  return { height: maxEdge };
}

async function renderCompressedJpeg(
  sourceUri: string,
  maxEdge: number,
  quality: number,
  sourceWidth?: number,
  sourceHeight?: number
): Promise<{ uri: string; width: number; height: number }> {
  const context = ImageManipulator.manipulate(sourceUri, {
    maxWidth: maxEdge,
    maxHeight: maxEdge,
  });

  const resize = getResizeDimensions(sourceWidth, sourceHeight, maxEdge);
  if (resize) {
    context.resize(resize);
  }

  let imageRef: Awaited<ReturnType<typeof context.renderAsync>> | null = null;
  try {
    imageRef = await context.renderAsync();
    const result = await imageRef.saveAsync({
      compress: quality,
      format: SaveFormat.JPEG,
    });
    return {
      uri: result.uri,
      width: result.width,
      height: result.height,
    };
  } finally {
    imageRef?.release();
    context.release();
  }
}

/**
 * Compresses a local image URI into a full-size JPEG (longest edge ~1600px,
 * quality ~0.72) and a thumbnail JPEG (longest edge ~480px, quality ~0.65)
 * using the Expo SDK 58 contextual ImageManipulator API.
 */
export async function compressListingPhoto(
  sourceUri: string,
  sourceWidth?: number,
  sourceHeight?: number
): Promise<CompressedListingPhoto> {
  const full = await renderCompressedJpeg(
    sourceUri,
    FULL_IMAGE_MAX_EDGE,
    FULL_IMAGE_QUALITY,
    sourceWidth,
    sourceHeight
  );

  // Derive thumbnail from the already-downsampled full copy for speed and low memory.
  const thumb = await renderCompressedJpeg(
    full.uri,
    THUMB_IMAGE_MAX_EDGE,
    THUMB_IMAGE_QUALITY,
    full.width,
    full.height
  );

  return {
    uri: full.uri,
    thumbUri: thumb.uri,
    width: full.width,
    height: full.height,
  };
}

/**
 * Opens the Android/system photo library and compresses up to `maxCount`
 * selected images sequentially on device to keep peak memory low.
 */
export async function pickAndCompressListingPhotos(
  maxCount: number
): Promise<PickListingPhotosResult> {
  if (maxCount <= 0) {
    return {
      canceled: true,
      permissionDenied: false,
      photos: [],
    };
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      canceled: true,
      permissionDenied: true,
      photos: [],
    };
  }

  const pickerResult = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: maxCount > 1,
    selectionLimit: maxCount,
    orderedSelection: true,
    quality: 1,
  });

  if (pickerResult.canceled || !pickerResult.assets?.length) {
    return {
      canceled: true,
      permissionDenied: false,
      photos: [],
    };
  }

  const selected = pickerResult.assets.slice(0, maxCount);
  const photos: CompressedListingPhoto[] = [];

  for (const asset of selected) {
    const compressed = await compressListingPhoto(
      asset.uri,
      asset.width,
      asset.height
    );
    photos.push(compressed);
  }

  return {
    canceled: false,
    permissionDenied: false,
    photos,
  };
}
