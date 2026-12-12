import { NextResponse } from 'next/server';
import { getSessionUser, getAuthCookieName } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      const response = NextResponse.json({ authenticated: false, user: null });
      // Clear cookie if user not found in database to clean up stale sessions
      response.cookies.set({
        name: getAuthCookieName(),
        value: '',
        httpOnly: true,
        path: '/',
        maxAge: 0,
      });
      return response;
    }

    return NextResponse.json({
      authenticated: true,
      user,
    });
  } catch (error) {
    console.error('Auth check error:', error);
    return NextResponse.json({ authenticated: false, user: null }, { status: 500 });
  }
}
