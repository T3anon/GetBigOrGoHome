import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { signToken, getAuthCookieName } from '@/lib/auth';
import { seedStarterBlocksForUser } from '@/lib/seed-user';

interface GoogleUserInfo {
  id: string;
  email: string;
  verified_email?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host || 'localhost:3000';
  const protocol = req.headers.get('x-forwarded-proto') || (url.protocol.replace(':', '')) || 'http';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;

  const code = url.searchParams.get('code');
  const errorParam = url.searchParams.get('error');

  if (errorParam) {
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(`Google login error: ${errorParam}`)}`, appUrl));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=no_code_provided', appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/login?error=google_not_configured', appUrl));
  }

  const redirectUri = `${appUrl}/api/auth/google/callback`;

  try {
    // 1. Exchange authorization code for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      console.error('Google token exchange error:', errText);
      return NextResponse.redirect(new URL('/login?error=google_token_exchange_failed', appUrl));
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      return NextResponse.redirect(new URL('/login?error=google_no_access_token', appUrl));
    }

    // 2. Fetch user profile from Google
    const userinfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userinfoResponse.ok) {
      console.error('Google userinfo fetch error:', await userinfoResponse.text());
      return NextResponse.redirect(new URL('/login?error=google_userinfo_failed', appUrl));
    }

    const googleUser: GoogleUserInfo = await userinfoResponse.json();

    if (!googleUser.email) {
      return NextResponse.redirect(new URL('/login?error=no_email_provided_by_google', appUrl));
    }

    const normalizedEmail = googleUser.email.toLowerCase().trim();
    const displayName = googleUser.name?.trim() || googleUser.given_name?.trim() || normalizedEmail.split('@')[0];

    // 3. Find existing user by googleId or email
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { googleId: googleUser.id },
          { email: normalizedEmail },
        ],
      },
    });

    if (user) {
      // Update googleId and image if not already attached
      const updateData: { googleId?: string; image?: string; name?: string } = {};
      if (!user.googleId) {
        updateData.googleId = googleUser.id;
      }
      if (!user.image && googleUser.picture) {
        updateData.image = googleUser.picture;
      }
      if (Object.keys(updateData).length > 0) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
      }
    } else {
      // Create new user for first-time Google sign in
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: displayName,
          googleId: googleUser.id,
          image: googleUser.picture || null,
          fitnessGoal: 'Build Muscle & Get Big',
          experienceLevel: 'Intermediate',
          weight: 185.0,
          goalWeight: 180.0,
          bio: 'Dedicated lifter. Get big or go home!',
        },
      });

      // Seed starter workout blocks (Chest, Back, Legs, Shoulders)
      try {
        await seedStarterBlocksForUser(user.id);
      } catch (seedErr) {
        console.error('Error seeding starter blocks for Google user:', seedErr);
      }
    }

    // 4. Generate JWT session token
    const token = await signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const redirectResponse = NextResponse.redirect(new URL('/', appUrl));

    redirectResponse.cookies.set({
      name: getAuthCookieName(),
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    // Clear oauth state cookie
    redirectResponse.cookies.delete('google_oauth_state');

    return redirectResponse;
  } catch (error) {
    console.error('Unhandled Google OAuth error:', error);
    return NextResponse.redirect(new URL('/login?error=google_auth_failed', appUrl));
  }
}
