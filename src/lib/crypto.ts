// PIN hashing and backup encryption with the Web Crypto API.
export const PIN_ITERATIONS = 600_000
const BACKUP_ITERATIONS = 310_000

const enc = new TextEncoder()

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(s)
}
export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n))
}

async function pbkdf2Bits(secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

export async function hashPin(pin: string, saltB64?: string, iterations = PIN_ITERATIONS) {
  const salt = saltB64 ? fromBase64(saltB64) : randomBytes(16)
  const hash = await pbkdf2Bits(pin, salt, iterations)
  return { hash: toBase64(hash), salt: toBase64(salt), iterations }
}

/** Constant-time comparison of two base64 strings. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function verifyPin(pin: string, hash: string, salt: string, iterations: number): Promise<boolean> {
  const result = await hashPin(pin, salt, iterations)
  return safeEqual(result.hash, hash)
}

export interface EncryptedEnvelope {
  format: 'order-tracker-backup'
  encrypted: true
  kdf: 'PBKDF2-SHA-256'
  iterations: number
  salt: string
  iv: string
  data: string
}

async function aesKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptText(plain: string, password: string): Promise<EncryptedEnvelope> {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = await aesKey(password, salt, BACKUP_ITERATIONS)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain))
  return {
    format: 'order-tracker-backup',
    encrypted: true,
    kdf: 'PBKDF2-SHA-256',
    iterations: BACKUP_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(cipher)),
  }
}

export async function decryptText(env: EncryptedEnvelope, password: string): Promise<string> {
  const key = await aesKey(password, fromBase64(env.salt), env.iterations)
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(env.iv) }, key, fromBase64(env.data))
    return new TextDecoder().decode(plain)
  } catch {
    throw new Error('Wrong backup password, or the file is damaged.')
  }
}
