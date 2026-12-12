import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { getLabConfig } from './config';

const CERT_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
const adminCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

export interface AdminIdentity {
  uid: string;
  email: string | null;
}

async function loadCerts(): Promise<Record<string, string>> {
  if (certCache && certCache.expiresAt > Date.now()) return certCache.certs;
  const res = await fetch(CERT_URL, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Unable to load Firebase signing certificates (${res.status}).`);
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAt: Date.now() + Math.max(60, maxAge) * 1000 };
  return certs;
}

function decodeSegment<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
}

export interface VerifiedToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

/** Verifies a Firebase ID token (RS256) against Google's published certificates. */
export async function verifyFirebaseIdToken(token: string): Promise<VerifiedToken> {
  const projectId = getLabConfig().firebaseProjectId;
  if (!projectId) throw new AuthConfigError('Firebase project id is not configured on the server.');

  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token.');
  const header = decodeSegment<{ alg?: string; kid?: string }>(parts[0]);
  const payload = decodeSegment<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(parts[1]);

  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported token algorithm.');
  const certs = await loadCerts();
  const cert = certs[header.kid];
  if (!cert) throw new Error('Unknown token signing key.');

  const valid = crypto
    .createVerify('RSA-SHA256')
    .update(`${parts[0]}.${parts[1]}`)
    .verify(crypto.createPublicKey(cert), Buffer.from(parts[2], 'base64url'));
  if (!valid) throw new Error('Invalid token signature.');

  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('Token audience mismatch.');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Token issuer mismatch.');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('Token subject missing.');
  if (!payload.exp || payload.exp < now) throw new Error('Token expired.');
  if (payload.iat && payload.iat > now + 300) throw new Error('Token issued in the future.');

  return {
    uid: payload.sub,
    email: payload.email?.toLowerCase() ?? null,
    emailVerified: payload.email_verified === true,
  };
}

class AuthConfigError extends Error { }

/** Mirrors firestore.rules isAdmin(): verified email AND (admins/{uid} doc OR allow-listed email). */
async function isPlatformAdmin(identity: VerifiedToken, idToken: string): Promise<boolean> {
  if (!identity.emailVerified) return false;
  const cfg = getLabConfig();
  if (identity.email && cfg.adminEmails.includes(identity.email)) return true;

  const cached = adminCache.get(identity.uid);
  if (cached && cached.expiresAt > Date.now()) return cached.isAdmin;

  let isAdmin = false;
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.firebaseProjectId!)}` +
      `/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(identity.uid)}`;
    // The caller's own token is used, so Firestore rules decide (owner may `get` their admin doc).
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(10000),
    });
    isAdmin = res.status === 200;
  } catch {
    isAdmin = false;
  }
  adminCache.set(identity.uid, { isAdmin, expiresAt: Date.now() + 60_000 });
  return isAdmin;
}

/**
 * Opt-in local development bypass: only when LAB_DEV_BYPASS_AUTH=true, outside production and
 * serverless hosts, for direct loopback requests with no proxy headers and no credentials.
 */
function isLocalDevBypass(req: Request): boolean {
  if (process.env.LAB_DEV_BYPASS_AUTH !== 'true') return false;
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) return false;
  if (req.headers.authorization || req.headers['x-forwarded-for'] || req.headers['x-forwarded-host']) return false;
  const addr = req.socket.remoteAddress ?? '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (isLocalDevBypass(req)) {
    (req as Request & { labAdmin?: AdminIdentity }).labAdmin = { uid: 'local-dev', email: 'local-dev@localhost' };
    next();
    return;
  }
  const header = req.headers.authorization ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    res.status(401).json({
      error: 'Sign in with a live administrator account to use the Adaption AI Lab.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  try {
    const identity = await verifyFirebaseIdToken(match[1]);
    if (!(await isPlatformAdmin(identity, match[1]))) {
      res.status(403).json({
        error: 'Administrator access is required for the Adaption AI Lab.',
        code: 'ADMIN_REQUIRED',
      });
      return;
    }
    (req as Request & { labAdmin?: AdminIdentity }).labAdmin = { uid: identity.uid, email: identity.email };
    next();
  } catch (err) {
    if (err instanceof AuthConfigError) {
      res.status(503).json({ error: err.message, code: 'AUTH_NOT_CONFIGURED' });
      return;
    }
    res.status(401).json({
      error: 'Your session could not be verified. Sign in again.',
      code: 'AUTH_INVALID',
    });
  }
}
