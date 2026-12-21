/**
 * Maps the 48×2 photo + thumbnail pairs from `temp/` (string seed keys)
 * onto the exact UUID storage paths already expected by `public.listing_photos`
 * and `supabase/seed/seed.sql`.
 *
 * Output staged in `supabase/seed/upload/` (git-ignored).
 * Also updates `supabase/seed/manifest.json` and `supabase/seed/PHOTO_MANIFEST.md`.
 *
 * Usage: node scripts/prepare-seed-photos.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TEMP_DIR = path.join(ROOT, "temp");
const SEED_DIR = path.join(ROOT, "supabase", "seed");
const UPLOAD_DIR = path.join(SEED_DIR, "upload");
const SEED_MANIFEST_PATH = path.join(SEED_DIR, "manifest.json");
const TEMP_MANIFEST_PATH = path.join(TEMP_DIR, "manifest.json");
const PHOTO_MANIFEST_MD_PATH = path.join(SEED_DIR, "PHOTO_MANIFEST.md");

const MAX_FULL_BYTES = 400 * 1024;
const MAX_THUMB_BYTES = 60 * 1024;

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function main() {
  if (!fs.existsSync(TEMP_MANIFEST_PATH)) {
    throw new Error(`Missing ${TEMP_MANIFEST_PATH}`);
  }
  const seedManifest = JSON.parse(fs.readFileSync(SEED_MANIFEST_PATH, "utf8"));
  const tempManifest = JSON.parse(fs.readFileSync(TEMP_MANIFEST_PATH, "utf8"));

  const usedTempIds = new Set();
  const assignments = new Map(); // seed.id -> { tempListing, matchKind }

  // Pass 1: exact (city, property_type) match
  for (const sListing of seedManifest.listings) {
    const match = tempManifest.listings.find(
      (t) =>
        !usedTempIds.has(t.listing_id) &&
        t.city === sListing.city &&
        t.property_type === sListing.property_type
    );
    if (match) {
      usedTempIds.add(match.listing_id);
      assignments.set(sListing.id, { tempListing: match, matchKind: "exact" });
    }
  }

  // Pass 2: property_type-only fallback for the 3 city-count swaps
  const crossCityNotes = [];
  for (const sListing of seedManifest.listings) {
    if (assignments.has(sListing.id)) continue;
    const match = tempManifest.listings.find(
      (t) =>
        !usedTempIds.has(t.listing_id) &&
        t.property_type === sListing.property_type
    );
    if (!match) {
      throw new Error(
        `No unused temp photo pair found for ${sListing.id} (${sListing.city} / ${sListing.property_type})`
      );
    }
    usedTempIds.add(match.listing_id);
    assignments.set(sListing.id, {
      tempListing: match,
      matchKind: `cross-city (${match.city} -> ${sListing.city})`,
    });
    crossCityNotes.push(
      `#${sListing.num} ${sListing.title}: ${sListing.property_type} (${sListing.city}) <- temp ${match.listing_id} (${match.city})`
    );
  }

  if (fs.existsSync(UPLOAD_DIR)) {
    fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const uploadPlan = [];
  const mdRows = [];
  let maxFullBytes = 0;
  let maxThumbBytes = 0;
  let totalBytes = 0;

  for (const sListing of seedManifest.listings) {
    const { tempListing, matchKind } = assignments.get(sListing.id);
    const sortedTempPhotos = [...tempListing.photos].sort(
      (a, b) => a.sort_order - b.sort_order
    );

    if (sortedTempPhotos.length !== 2 || sListing.photo_slots.length !== 2) {
      throw new Error(`Expected 2 photos for listing ${sListing.id}`);
    }

    for (let i = 0; i < 2; i++) {
      const slot = sListing.photo_slots[i];
      const tPhoto = sortedTempPhotos[i];

      const srcFull = path.join(TEMP_DIR, tPhoto.relative_path);
      const srcThumb = path.join(TEMP_DIR, tPhoto.thumbnail_relative_path);
      if (!fs.existsSync(srcFull)) throw new Error(`Missing ${srcFull}`);
      if (!fs.existsSync(srcThumb)) throw new Error(`Missing ${srcThumb}`);

      const fullBytes = fs.statSync(srcFull).size;
      const thumbBytes = fs.statSync(srcThumb).size;
      if (fullBytes > MAX_FULL_BYTES) {
        throw new Error(`Full photo exceeds 400 KB: ${srcFull} (${fullBytes})`);
      }
      if (thumbBytes > MAX_THUMB_BYTES) {
        throw new Error(`Thumb exceeds 60 KB: ${srcThumb} (${thumbBytes})`);
      }

      const fullSha = sha256File(srcFull);
      const thumbSha = sha256File(srcThumb);
      if (tPhoto.sha256 && fullSha !== tPhoto.sha256) {
        throw new Error(`SHA-256 mismatch for ${srcFull}`);
      }
      if (tPhoto.thumbnail_sha256 && thumbSha !== tPhoto.thumbnail_sha256) {
        throw new Error(`SHA-256 mismatch for ${srcThumb}`);
      }

      const dstFull = path.join(UPLOAD_DIR, slot.storage_path);
      const dstThumb = path.join(UPLOAD_DIR, slot.thumb_path);
      fs.mkdirSync(path.dirname(dstFull), { recursive: true });
      fs.copyFileSync(srcFull, dstFull);
      fs.copyFileSync(srcThumb, dstThumb);

      maxFullBytes = Math.max(maxFullBytes, fullBytes);
      maxThumbBytes = Math.max(maxThumbBytes, thumbBytes);
      totalBytes += fullBytes + thumbBytes;

      const sourceLabel =
        matchKind === "exact"
          ? `${tPhoto.source} (${tempListing.listing_id}/${tPhoto.role})`
          : `${tPhoto.source} (${tempListing.listing_id}/${tPhoto.role}; ${matchKind})`;

      slot.source = sourceLabel;
      slot.licence = tPhoto.licence;
      slot.width = tPhoto.width;
      slot.height = tPhoto.height;
      slot.bytes = fullBytes;
      slot.sha256 = fullSha;
      slot.thumbnail_width = tPhoto.thumbnail_width;
      slot.thumbnail_height = tPhoto.thumbnail_height;
      slot.thumbnail_bytes = thumbBytes;
      slot.thumbnail_sha256 = thumbSha;
      slot.alt_text = tPhoto.alt_text;

      uploadPlan.push({
        bucket: seedManifest.meta.storage_bucket,
        storagePath: slot.storage_path,
        localFile: path.relative(ROOT, dstFull).replace(/\\/g, "/"),
        bytes: fullBytes,
        contentType: "image/jpeg",
      });
      uploadPlan.push({
        bucket: seedManifest.meta.storage_bucket,
        storagePath: slot.thumb_path,
        localFile: path.relative(ROOT, dstThumb).replace(/\\/g, "/"),
        bytes: thumbBytes,
        contentType: "image/jpeg",
      });

      mdRows.push(
        `| ${sListing.num} | ${sListing.city} | ${sListing.property_type} | ${slot.position} | \`${slot.storage_path}\` | \`${slot.thumb_path}\` | ${tPhoto.width}x${tPhoto.height} (${(fullBytes / 1024).toFixed(1)} KB) | ${sourceLabel} | ${tPhoto.licence} |`
      );
    }
  }

  seedManifest.meta.note =
    "All brands, users, agencies, addresses, RERA numbers, and listings are fictional demo data. All 96 photo slots (48 full + 48 second gallery + 96 thumbnails) are staged from the AI-generated demo pack in temp/ (45 exact city+type matches, 3 cross-city property_type matches).";
  seedManifest.meta.upload_plan_count = uploadPlan.length;
  seedManifest.meta.cross_city_photo_matches = crossCityNotes;

  fs.writeFileSync(
    SEED_MANIFEST_PATH,
    JSON.stringify(seedManifest, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, "upload_plan.json"),
    JSON.stringify(uploadPlan, null, 2) + "\n",
    "utf8"
  );

  const md = [
    "# Monument Seed Photo Manifest",
    "",
    "Source and licence tracking for all 96 seeded `listing_photos` slots (48 listings × 2 photos + 96 thumbnails), matching `supabase/seed/seed.sql` and `supabase/seed/manifest.json` (ADR-019, invariant I19).",
    "",
    "- **Storage bucket:** `listing-photos` (public read, owner-restricted writes)",
    "- **Total staged files:** 192 JPEGs (96 full + 96 thumbnails)",
    `- **Total size:** ${(totalBytes / (1024 * 1024)).toFixed(2)} MB (max full: ${(maxFullBytes / 1024).toFixed(1)} KB / 400 KB; max thumb: ${(maxThumbBytes / 1024).toFixed(1)} KB / 60 KB)`,
    "- **Source:** AI-generated demo pack imported from `temp/` (no external Pexels/Unsplash photographer URLs; verify rights before any commercial/public use).",
    "- **Mapping:** 45 exact `(city, property_type)` matches + 3 cross-city `property_type` matches (zero duplicate photos across listings):",
    ...crossCityNotes.map((n) => `  - ${n}`),
    "",
    "| # | City | Type | Pos | Storage path | Thumb path | Spec / Size | Source | Licence |",
    "|---:|---|---|---:|---|---|---|---|---|",
    ...mdRows,
    "",
  ].join("\n");
  fs.writeFileSync(PHOTO_MANIFEST_MD_PATH, md, "utf8");

  console.log(`PREPARED_FILES=${uploadPlan.length}`);
  console.log(`TOTAL_MB=${(totalBytes / (1024 * 1024)).toFixed(2)}`);
  console.log(`MAX_FULL_KB=${(maxFullBytes / 1024).toFixed(1)}`);
  console.log(`MAX_THUMB_KB=${(maxThumbBytes / 1024).toFixed(1)}`);
  console.log(`EXACT_MATCHES=${48 - crossCityNotes.length}`);
  console.log(`CROSS_CITY_MATCHES=${crossCityNotes.length}`);
  for (const n of crossCityNotes) {
    console.log(`  SWAP: ${n}`);
  }
}

main();
