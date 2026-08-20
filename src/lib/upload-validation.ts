const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

type Signature = { bytes: number[]; wildcards: Set<number> };
type ImageFormat = { extension: string; signatures: Signature[] };

const IMAGE_FORMATS: ImageFormat[] = [
  {
    extension: "png",
    signatures: [{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], wildcards: new Set() }],
  },
  {
    extension: "jpg",
    signatures: [{ bytes: [0xff, 0xd8, 0xff], wildcards: new Set() }],
  },
  {
    extension: "gif",
    signatures: [
      { bytes: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61], wildcards: new Set() },
      { bytes: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], wildcards: new Set() },
    ],
  },
  {
    extension: "webp",
    signatures: [
      // "RIFF" + 4 size bytes (vary) + "WEBP"
      { bytes: [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50], wildcards: new Set([4, 5, 6, 7]) },
    ],
  },
  {
    extension: "avif",
    signatures: [
      // 4 size bytes (vary) + "ftypavif"
      { bytes: [0x00, 0x00, 0x00, 0x00, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], wildcards: new Set([0, 1, 2, 3]) },
    ],
  },
];

export type UploadValidationResult =
  | { ok: true; extension: string }
  | { ok: false; message: string };

export function validateImageUpload(buffer: Buffer, declaredType: string): UploadValidationResult {
  if (!declaredType.startsWith("image/")) {
    return { ok: false, message: "Uploads must be image files" };
  }

  if (!buffer.length) {
    return { ok: false, message: "Uploaded file is empty" };
  }

  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, message: "Images must be 5 MB or smaller" };
  }

  for (const format of IMAGE_FORMATS) {
    for (const signature of format.signatures) {
      if (matchesSignature(buffer, signature)) {
        return { ok: true, extension: format.extension };
      }
    }
  }

  return { ok: false, message: "File is not a recognized image" };
}

function matchesSignature(buffer: Buffer, signature: Signature): boolean {
  if (buffer.length < signature.bytes.length) return false;
  for (let i = 0; i < signature.bytes.length; i += 1) {
    if (signature.wildcards.has(i)) continue;
    if (buffer[i] !== signature.bytes[i]) return false;
  }
  return true;
}

export function sanitizeFilename(originalName: string, extension: string): string {
  const withoutExtension = originalName.replace(/\.[^.]*$/, "");
  const base = withoutExtension.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "image";
  return `${Date.now()}-${base}.${extension}`;
}

export function isLocalUploadUrl(url: string): boolean {
  if (!url) return false;
  if (!url.startsWith("/uploads/")) return false;
  // Allow the URLs produced by the upload routes: /uploads/<ts>-<name>.ext
  return /^\/uploads\/[a-zA-Z0-9._-]+$/.test(url);
}
