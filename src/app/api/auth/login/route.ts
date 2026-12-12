import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { comparePassword, signToken, getAuthCookieName } from '@/lib/auth';
import { ensureAdminUser } from '@/lib/seed-user';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email / Username and password are required' },
        { status: 400 }
      );
    }

    const rawIdentifier = email.trim();
    const identifier = rawIdentifier.toLowerCase();

    if (identifier === 'admin123') {
      await ensureAdminUser();
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: rawIdentifier },
          { email: identifier },
          { name: rawIdentifier },
          { name: identifier },
        ],
      },
    });

    if (!user) {
      const allUsers = await prisma.user.findMany();
      user =
        allUsers.find(
          (u) =>
            u.email.toLowerCase() === identifier ||
            u.name.toLowerCase() === identifier
        ) || null;
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    if (!user.password) {
      return NextResponse.json(
        { error: 'This account was signed up using Google. Please sign in with Google.' },
        { status: 400 }
      );
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    const token = await signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        fitnessGoal: user.fitnessGoal,
        experienceLevel: user.experienceLevel,
        weight: user.weight,
        goalWeight: user.goalWeight,
        bio: user.bio,
      },
    });

    response.cookies.set({
      name: getAuthCookieName(),
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Failed to log in. Please try again.' },
      { status: 500 }
    );
  }
}
