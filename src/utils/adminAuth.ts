/**
 * Admin-Only Client-Side Encrypted Vault Auth
 * -------------------------------------------
 * Secures the `/#/admin` login gate WITHOUT hardcoding any password
 * or storing plaintext GitHub tokens in source code or localStorage.
 *
 * How it works:
 * - On setup, the user chooses an admin username + password and provides
 *   their Fine-Grained GitHub PAT.
 * - The PAT is verified against api.github.com, then encrypted with
 *   AES-256-GCM using a key derived from the password via PBKDF2-SHA256
 *   (100,000 iterations + random 16-byte salt + random 12-byte IV).
 * - Only `{ version, username, salt, iv, ciphertext }` is persisted.
 * - On future logins, entering the right username + password decrypts
 *   the token in memory and re-verifies it with GitHub.
 */

export const VAULT_STORAGE_KEY = 'pradeep_admin_vault_v1';
export const SESSION_TOKEN_KEY = 'pradeep_admin_session_token';
export const LEGACY_TOKEN_KEY = 'pradeep_admin_gh_pat';

const PBKDF2_ITERATIONS = 100_000;

export interface EncryptedVault {
  version: 1;
  username: string;
  salt: string;
  iv: string;
  ciphertext: string;
  createdAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export function getSavedVault(): EncryptedVault | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EncryptedVault>;
    if (
      parsed.version === 1 &&
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ciphertext === 'string'
    ) {
      return parsed as EncryptedVault;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSavedVault(): void {
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveSessionToken(token: string): void {
  try {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token.trim());
  } catch {
    // Ignore
  }
}

export function clearSessionToken(): void {
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

export function getSessionToken(): string {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export async function createEncryptedVault(
  username: string,
  password: string,
  githubToken: string
): Promise<EncryptedVault> {
  if (!window.crypto?.subtle) {
    throw new Error('Secure Web Crypto API is unavailable in this browser.');
  }

  const cleanUser = username.trim().toLowerCase();
  const cleanToken = githubToken.trim();

  if (cleanUser.length < 3) {
    throw new Error('Username must be at least 3 characters.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (!cleanToken) {
    throw new Error('GitHub token is required.');
  }

  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  crypto.getRandomValues(salt);

  const ivBuf = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuf);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(password, salt);
  const enc = new TextEncoder();
  const payload = JSON.stringify({ username: cleanUser, token: cleanToken });

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(payload)
  );

  const vault: EncryptedVault = {
    version: 1,
    username: cleanUser,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
  // Remove any legacy plaintext token if present
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  return vault;
}

export async function unlockEncryptedVault(
  username: string,
  password: string
): Promise<{ username: string; token: string }> {
  const vault = getSavedVault();
  if (!vault) {
    throw new Error('No admin login is configured on this device yet.');
  }

  const cleanUser = username.trim().toLowerCase();
  if (cleanUser !== vault.username.toLowerCase()) {
    throw new Error('Invalid username or password.');
  }

  try {
    const salt = base64ToBytes(vault.salt);
    const iv = base64ToBytes(vault.iv);
    const ciphertext = base64ToBytes(vault.ciphertext);

    const key = await deriveAesKey(password, salt);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    const text = new TextDecoder().decode(decrypted);
    const parsed = JSON.parse(text) as { username?: string; token?: string };
    if (!parsed.token) {
      throw new Error('Invalid username or password.');
    }
    return {
      username: parsed.username || vault.username,
      token: parsed.token,
    };
  } catch {
    throw new Error('Invalid username or password.');
  }
}
