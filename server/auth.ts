import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// Ephemeral random fallback ensures no hardcoded signing key exists in source code.
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role?: 'user' | 'admin';
  jti: string;
  exp: number;
}

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
  userRole?: 'user' | 'admin';
  tokenJti?: string;
  tokenExp?: number;
}

export type AuthUserStatus = 'active' | 'suspended' | 'missing';

interface AuthCheckHooks {
  isTokenRevoked: (jti: string) => Promise<boolean>;
  getUserStatus: (userId: string) => Promise<AuthUserStatus>;
}

let authCheckHooks: AuthCheckHooks = {
  isTokenRevoked: async () => false,
  getUserStatus: async () => 'active',
};

export function configureAuthChecks(hooks: AuthCheckHooks): void {
  authCheckHooks = hooks;
}

export function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf-8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf-8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signToken(userId: string, email: string): string {
  const payload: AuthTokenPayload = {
    userId,
    email,
    role: 'user',
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function signAdminToken(email: string): string {
  const payload: AuthTokenPayload = {
    userId: 'admin',
    email: email.trim().toLowerCase(),
    role: 'admin',
    jti: crypto.randomUUID(),
    exp: Date.now() + ADMIN_TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

export function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as AuthTokenPayload;
    if (!parsed.userId || !parsed.exp || !parsed.jti || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }
  // Keep admin tokens strictly isolated from normal student routes
  if (payload.role === 'admin') {
    res.status(403).json({ error: 'Please sign in with a student account to access student features.' });
    return;
  }
  try {
    const revoked = await authCheckHooks.isTokenRevoked(payload.jti);
    if (revoked) {
      res.status(401).json({ error: 'You have been signed out. Please sign in again.' });
      return;
    }
    const status = await authCheckHooks.getUserStatus(payload.userId);
    if (status === 'missing') {
      res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
      return;
    }
    if (status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact the administrator.' });
      return;
    }
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Unable to verify session right now.' });
    return;
  }
  req.userId = payload.userId;
  req.userEmail = payload.email;
  req.userRole = 'user';
  req.tokenJti = payload.jti;
  req.tokenExp = payload.exp;
  next();
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired admin session. Please sign in again.' });
    return;
  }
  if (payload.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  try {
    const revoked = await authCheckHooks.isTokenRevoked(payload.jti);
    if (revoked) {
      res.status(401).json({ error: 'Admin session has been signed out. Please sign in again.' });
      return;
    }
  } catch (err) {
    console.error('Admin auth verification error:', err);
    res.status(500).json({ error: 'Unable to verify admin session right now.' });
    return;
  }
  req.userId = payload.userId;
  req.userEmail = payload.email;
  req.userRole = 'admin';
  req.tokenJti = payload.jti;
  req.tokenExp = payload.exp;
  next();
}
