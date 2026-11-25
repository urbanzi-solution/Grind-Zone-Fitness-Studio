import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function deriveKey() {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) throw new Error("ACCESS_TOKEN_SECRET is not set — required for credential encryption");
  // SHA-256 of the app secret → stable 32-byte AES key
  return createHash("sha256").update(secret).digest();
}

/**
 * Encrypts a string using AES-256-GCM.
 * Output format: <iv_hex>:<authTag_hex>:<ciphertext_hex>
 */
export function encryptValue(plaintext) {
  const key    = deriveKey();
  const iv     = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc    = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const tag    = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

/**
 * Decrypts a value produced by encryptValue.
 */
export function decryptValue(encoded) {
  const parts = (encoded || "").split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted value format");
  const [ivHex, tagHex, encHex] = parts;
  const key      = deriveKey();
  const iv       = Buffer.from(ivHex,  "hex");
  const tag      = Buffer.from(tagHex, "hex");
  const enc      = Buffer.from(encHex, "hex");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(enc) + decipher.final("utf8");
}
