// Real Web Crypto API AES-GCM encryption & SHA-256 PIN hashing for local-first privacy

const DEVICE_SECRET_KEY = 'medad_device_vault_seed_v1';

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getOrCreateDeviceSeed(): string {
  try {
    let seed = localStorage.getItem(DEVICE_SECRET_KEY);
    if (!seed) {
      const randomBytes = new Uint8Array(32);
      crypto.getRandomValues(randomBytes);
      seed = bufferToBase64(randomBytes);
      localStorage.setItem(DEVICE_SECRET_KEY, seed);
    }
    return seed;
  } catch {
    return 'medad-fallback-local-key';
  }
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function hashPin(pin: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`medad-pin:${pin}`));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(`medad-pin:${pin}`);
}

export async function encryptText(plainText: string, customPassphrase?: string): Promise<string> {
  const secret = customPassphrase?.trim() || getOrCreateDeviceSeed();
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    // Graceful Base64 fallback if Web Crypto is unavailable
    return JSON.stringify({ alg: 'b64', data: btoa(unescape(encodeURIComponent(plainText))) });
  }
  const encoder = new TextEncoder();
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(secret, salt);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    encoder.encode(plainText)
  );

  return JSON.stringify({
    alg: 'AES-GCM',
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    data: bufferToBase64(cipherBuffer),
  });
}

export async function decryptText(payload: string, customPassphrase?: string): Promise<string> {
  try {
    const parsed = JSON.parse(payload);
    if (parsed.alg === 'b64' && typeof parsed.data === 'string') {
      return decodeURIComponent(escape(atob(parsed.data)));
    }
    if (parsed.alg === 'AES-GCM' && typeof crypto !== 'undefined' && crypto.subtle) {
      const secret = customPassphrase?.trim() || getOrCreateDeviceSeed();
      const salt = base64ToUint8(parsed.salt);
      const iv = base64ToUint8(parsed.iv);
      const cipherBytes = base64ToUint8(parsed.data);
      const key = await deriveAesKey(secret, salt);
      const plainBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as unknown as BufferSource },
        key,
        cipherBytes as unknown as BufferSource
      );
      return new TextDecoder().decode(plainBuffer);
    }
    return payload;
  } catch {
    return 'تعذّر فك التشفير — تأكد من رمز الحماية المحلي.';
  }
}
