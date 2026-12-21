import "server-only";
import { v2 as cloudinary, type UploadApiOptions, type UploadApiResponse } from "cloudinary";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Photos and ID documents.
 *
 * With Cloudinary configured (CLOUDINARY_URL, or CLOUDINARY_CLOUD_NAME + _API_KEY + _API_SECRET):
 * - photos are uploaded as public assets and served from Cloudinary's CDN;
 * - ID and licence documents are uploaded as "authenticated" assets: they have no public URL and
 *   are opened only through short-lived signed links from an admin-only route.
 *
 * Without Cloudinary (local development), files are written to ./storage and served by /files.
 *
 * What is stored in the database:
 * - public photo  → its https URL (Cloudinary) or "public/…" (local)
 * - private doc   → "cld:<resource_type>:<public_id>:<format>" (Cloudinary) or "private/…" (local)
 */

const LOCAL_ROOT = path.join(process.cwd(), "storage");
const FOLDER = process.env.CLOUDINARY_FOLDER ?? "foodli";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const DOC_TYPES: Record<string, string> = { ...IMAGE_TYPES, "application/pdf": "pdf" };
const CONTENT_TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

let configured: boolean | null = null;
function cloudinaryOn() {
  if (configured !== null) return configured;
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  } else {
    // The SDK reads CLOUDINARY_URL (cloudinary://key:secret@cloud) by itself.
    configured = Boolean(process.env.CLOUDINARY_URL);
    if (configured) cloudinary.config({ secure: true });
  }
  return configured;
}

export class UploadError extends Error {}

function uploadBuffer(body: Buffer, options: UploadApiOptions) {
  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, res) =>
      err || !res ? reject(err ?? new Error("Upload failed")) : resolve(res),
    );
    stream.end(body);
  });
}

export async function saveUpload(
  file: File,
  opts: { folder: string; private?: boolean; allowPdf?: boolean; maxMb?: number },
) {
  const types = opts.allowPdf ? DOC_TYPES : IMAGE_TYPES;
  const ext = types[file.type];
  if (!ext) throw new UploadError(opts.allowPdf ? "Upload a JPG, PNG, WebP or PDF file." : "Upload a JPG, PNG or WebP image.");
  const maxMb = opts.maxMb ?? 5;
  if (file.size > maxMb * 1024 * 1024) throw new UploadError(`Files must be under ${maxMb} MB.`);

  const body = Buffer.from(await file.arrayBuffer());
  const id = randomUUID();

  if (cloudinaryOn()) {
    if (opts.private) {
      // PDFs as "raw" so they are delivered as-is; images stay images.
      const resourceType = ext === "pdf" ? "raw" : "image";
      const res = await uploadBuffer(body, {
        folder: `${FOLDER}/private/${opts.folder}`,
        public_id: ext === "pdf" ? `${id}.pdf` : id,
        resource_type: resourceType,
        type: "authenticated",
      });
      return `cld:${resourceType}:${res.public_id}:${res.format ?? ext}`;
    }
    const res = await uploadBuffer(body, {
      folder: `${FOLDER}/${opts.folder}`,
      public_id: id,
      resource_type: "image",
    });
    return res.secure_url;
  }

  const key = `${opts.private ? "private" : "public"}/${opts.folder}/${id}.${ext}`;
  const dest = path.join(LOCAL_ROOT, key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, body);
  return key;
}

/**
 * Browser URL for a stored photo. Cloudinary photos get automatic format and quality
 * (WebP/AVIF where supported) and an optional width.
 */
export function publicUrl(stored: string | null | undefined, width?: number) {
  if (!stored) return null;
  if (stored.includes("res.cloudinary.com") && stored.includes("/image/upload/")) {
    const t = ["f_auto", "q_auto", width ? `w_${width},c_limit` : null].filter(Boolean).join(",");
    return stored.replace("/image/upload/", `/image/upload/${t}/`);
  }
  if (/^https?:\/\//.test(stored) || stored.startsWith("/")) return stored;
  return stored.startsWith("public/") ? `/files/${stored}` : null;
}

/** For private documents: a signed Cloudinary link valid for 10 minutes, or null for local files. */
export function privateDocumentUrl(stored: string) {
  if (!stored.startsWith("cld:") || !cloudinaryOn()) return null;
  const [, resourceType, publicId, format] = stored.split(":");
  if (resourceType === "raw") {
    return cloudinary.utils.private_download_url(publicId, "", {
      resource_type: "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 600,
    });
  }
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 600,
  });
}

/** Reads a locally stored file (development storage only). */
export async function readLocalObject(key: string): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (key.includes("..") || !/^(public|private)\//.test(key)) return null;
  const ext = key.split(".").pop() ?? "";
  try {
    return { body: await readFile(path.join(LOCAL_ROOT, key)), contentType: CONTENT_TYPES[ext] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}
