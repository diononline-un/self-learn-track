/**
 * Zero-Knowledge Vault Cryptography (works identically in Browser WebCrypto & Node 20+)
 *
 * Key separation:
 *   PBKDF2-SHA256(passcode, "tracklocal-v1:" + normalizedUsername, 210_000 iterations) -> 64 bytes
 *   - Bytes 0..31  -> AES-256-GCM encryption key (NEVER leaves client!)
 *   - Bytes 32..63 -> Client Auth Token (sent over HTTPS, hashed again via scrypt on server)
 */

const PBKDF2_ITERATIONS = 210_000;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(username);
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function deriveVaultCredentials(
  rawUsername: string,
  passcode: string
): Promise<{ encryptionKey: CryptoKey; authToken: string; username: string }> {
  const username = normalizeUsername(rawUsername);
  if (!isValidUsername(username)) {
    throw new Error(
      "Username must be 3–32 characters (lowercase letters, digits, - or _)."
    );
  }
  if (passcode.length < 8) {
    throw new Error("Passcode must be at least 8 characters.");
  }

  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passcode),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const salt = enc.encode(`tracklocal-vault-v1:${username}`);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    512
  );

  const allBytes = new Uint8Array(bits);
  const aesKeyBytes = allBytes.slice(0, 32);
  const authBytes = allBytes.slice(32, 64);

  const encryptionKey = await crypto.subtle.importKey(
    "raw",
    aesKeyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );

  return {
    username,
    encryptionKey,
    authToken: bytesToBase64(authBytes),
  };
}

export async function encryptVaultJson(
  plaintextJson: string,
  encryptionKey: CryptoKey
): Promise<{ ciphertext: string; iv: string }> {
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintextJson);
  const encryptedBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBytes },
    encryptionKey,
    encoded
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
    iv: bytesToBase64(ivBytes),
  };
}

export async function decryptVaultJson(
  ciphertext: string,
  iv: string,
  encryptionKey: CryptoKey
): Promise<string> {
  try {
    const cipherBytes = base64ToBytes(ciphertext);
    const ivBytes = base64ToBytes(iv);
    const decryptedBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBytes },
      encryptionKey,
      cipherBytes
    );
    return new TextDecoder().decode(decryptedBuf);
  } catch {
    throw new Error(
      "Decryption failed: wrong passcode or corrupted vault payload."
    );
  }
}
