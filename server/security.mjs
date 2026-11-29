import crypto from 'node:crypto';

const rateBuckets = new Map();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !String(storedHash).includes(':')) return false;
  try {
    const [salt, expectedHex] = String(storedHash).split(':');
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpSecret(otp, salt) {
  return crypto.scryptSync(String(otp), String(salt), 32).toString('hex');
}

export function verifyOtpSecret(otp, salt, expectedHex) {
  if (!otp || !salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(String(otp), String(salt), 32);
    const expected = Buffer.from(String(expectedHex), 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function signSessionToken(payload, secret, ttlMs = 12 * 3600 * 1000) {
  const fullPayload = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', String(secret)).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token, secret) {
  if (!token || !secret || !String(token).includes('.')) return null;
  try {
    const [body, sig] = String(token).split('.');
    const expectedSig = crypto.createHmac('sha256', String(secret)).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || !parsed.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req?.headers?.cookie || '';
  const map = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  });
  return map;
}

export function serializeCookie(name, value, maxAgeSeconds = 43200, clear = false) {
  const parts = [`${name}=${clear ? '' : encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (clear) {
    parts.push('Max-Age=0');
  } else if (Number.isFinite(maxAgeSeconds)) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  }
  if (process.env.NODE_ENV === 'production' && process.env.FORCE_SECURE_COOKIES === 'true') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function checkRateLimit(bucketName, identifier, maxAttempts = 5, windowMs = 15 * 60 * 1000) {
  const key = `${bucketName}:${identifier || 'global'}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 0, resetAt: now + windowMs });
    return { allowed: true, remaining: maxAttempts, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, remaining: Math.max(0, maxAttempts - entry.count), retryAfterSec: 0 };
}

export function recordRateHit(bucketName, identifier, windowMs = 15 * 60 * 1000) {
  const key = `${bucketName}:${identifier || 'global'}`;
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  existing.count += 1;
}

export function resetRateLimit(bucketName, identifier) {
  rateBuckets.delete(`${bucketName}:${identifier || 'global'}`);
}

export function maskSecret(secretValue) {
  const s = String(secretValue || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `••••••${s.slice(-4)}`;
}

export function verifyRazorpayHmac({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  try {
    const expected = crypto
      .createHmac('sha256', String(secret))
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const a = Buffer.from(String(signature).trim(), 'hex');
    const b = Buffer.from(expected, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
