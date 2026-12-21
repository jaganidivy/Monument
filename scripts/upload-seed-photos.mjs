/**
 * Uploads the 192 staged seed JPEGs in `supabase/seed/upload/` to the
 * Supabase Storage bucket `listing-photos` using runtime environment variables ONLY
 * (never store SUPABASE_SERVICE_ROLE_KEY in .env, repo, or chat — invariant I2).
 *
 * Usage:
 *   node scripts/upload-seed-photos.mjs --dry-run
 *
 *   $env:SUPABASE_URL = "https://<project-ref>.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY = "<paste secret key in shell only>"
 *   node scripts/upload-seed-photos.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PLAN_PATH = path.join(ROOT, "supabase", "seed", "upload", "upload_plan.json");

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (!fs.existsSync(PLAN_PATH)) {
    throw new Error(
      `Missing ${PLAN_PATH}. Run 'node scripts/prepare-seed-photos.mjs' first.`
    );
  }
  const plan = JSON.parse(fs.readFileSync(PLAN_PATH, "utf8"));

  if (dryRun) {
    console.log(`DRY_RUN_FILES=${plan.length}`);
    console.log(`SAMPLE_FIRST=${plan[0].bucket}/${plan[0].storagePath}`);
    console.log(`SAMPLE_LAST=${plan[plan.length - 1].bucket}/${plan[plan.length - 1].storagePath}`);
    return;
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your shell session before running (do NOT save the service key in .env or repo)."
    );
  }

  let uploaded = 0;
  let failed = 0;

  for (const item of plan) {
    const filePath = path.join(ROOT, item.localFile);
    const body = fs.readFileSync(filePath);
    const encodedPath = item.storagePath
      .split("/")
      .map(encodeURIComponent)
      .join("/");
    const endpoint = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(item.bucket)}/${encodedPath}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": item.contentType,
        "x-upsert": "true",
        "cache-control": "31536000",
      },
      body,
    });

    if (!res.ok) {
      const text = await res.text();
      console.error(`FAIL ${item.storagePath}: HTTP ${res.status} ${text}`);
      failed++;
    } else {
      uploaded++;
      if (uploaded % 24 === 0 || uploaded === plan.length) {
        console.log(`PROGRESS ${uploaded}/${plan.length}`);
      }
    }
  }

  console.log(`UPLOADED=${uploaded} FAILED=${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
