import { AuthorizationError } from "./tenant";

const rateBuckets = new Map<string, number[]>();

export function resetSecurityRateLimitsForTest() {
  rateBuckets.clear();
}

export function enforceApiRateLimit(
  bucket: string,
  key: string,
  maxRequests = 60,
  windowMs = 60_000
) {
  const mapKey = `${bucket}:${key}`;
  const now = Date.now();
  const timestamps = (rateBuckets.get(mapKey) || []).filter(
    (t) => now - t < windowMs
  );
  if (timestamps.length >= maxRequests) {
    throw new AuthorizationError(
      "Too many requests. Please slow down and try again shortly.",
      429
    );
  }
  timestamps.push(now);
  rateBuckets.set(mapKey, timestamps);
}

/**
 * Validates file magic bytes against declared MIME type to block spoofed uploads.
 */
export function verifyMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return mimeType === "text/plain";

  switch (mimeType) {
    case "image/png":
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    case "image/jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/webp":
      return (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.length >= 12 &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return buf.subarray(0, 4).toString("ascii") === "%PDF";
    case "text/plain":
      return !buf.includes(0x00);
    case "application/msword":
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      // OLE2 (D0 CF 11 E0) or ZIP/OOXML (50 4B 03 04)
      return (
        (buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) ||
        (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)
      );
    default:
      return false;
  }
}
