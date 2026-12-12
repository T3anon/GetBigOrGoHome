import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { prisma } from './prisma';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'default-dev-secret-key-replace-in-production'
);

const COOKIE_NAME = 'gym_auth_token';

export function getAppBaseUrl(req?: NextRequest): string {
  // 1. Explicit NEXT_PUBLIC_APP_URL environment variable
  if (process.env.NEXT_PUBLIC_APP_URL) {
    const configuredUrl = process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
    const isProduction = process.env.NODE_ENV === 'production' || process.env.NETLIFY === 'true';
    if (!isProduction || !configuredUrl.includes('localhost')) {
      return configuredUrl;
    }
  }

  // 2. Netlify system environment variables
  if (process.env.URL) {
    return process.env.URL.replace(/\/+$/, '');
  }
  if (process.env.DEPLOY_PRIME_URL) {
    return process.env.DEPLOY_PRIME_URL.replace(/\/+$/, '');
  }

  // 3. Dynamic header detection from incoming request
  if (req) {
    const forwardedHost = req.headers.get('x-forwarded-host');
    const host = forwardedHost || req.headers.get('host');
    const proto = req.headers.get('x-forwarded-proto');

    if (host) {
      if (host.includes('netlify.app') || host.includes('getbigorgohome')) {
        return `https://${host}`;
      }
      if (proto) {
        return `${proto}://${host}`;
      }
      if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
        return `http://${host}`;
      }
      const isHttps = process.env.NODE_ENV === 'production' || !host.includes('localhost');
      return `${isHttps ? 'https' : 'http'}://${host}`;
    }
  }

  // 4. Default production fallback for Netlify app vs development localhost
  if (process.env.NODE_ENV === 'production' || process.env.NETLIFY === 'true') {
    return 'https://getbigorgohome.netlify.app';
  }

  return 'http://localhost:3000';
}

export function getGoogleRedirectUri(req?: NextRequest): string {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI;
  }
  const baseUrl = getAppBaseUrl(req);
  return `${baseUrl}/api/auth/google/callback`;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signToken(payload: { userId: string; email: string; name: string }) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string) {
  try {
    const verified = await jwtVerify(token, JWT_SECRET);
    return verified.payload as { userId: string; email: string; name: string };
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifyToken(token);
    if (!payload?.userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        qrCode: true,
        googleId: true,
        fitnessGoal: true,
        experienceLevel: true,
        weight: true,
        goalWeight: true,
        bio: true,
        createdAt: true,
      },
    });

    return user;
  } catch {
    return null;
  }
}

export function getAuthCookieName() {
  return COOKIE_NAME;
}
