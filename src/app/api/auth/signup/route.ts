import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, signToken, getAuthCookieName } from '@/lib/auth';
import { seedStarterBlocksForUser } from '@/lib/seed-user';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, name, password, fitnessGoal, experienceLevel, weight, goalWeight } = body;

    if (!email || !name || !password) {
      return NextResponse.json(
        { error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        name: name.trim(),
        password: hashedPassword,
        fitnessGoal: fitnessGoal || 'Build Muscle & Get Big',
        experienceLevel: experienceLevel || 'Intermediate',
        weight: weight ? parseFloat(weight) : 185.0,
        goalWeight: goalWeight ? parseFloat(goalWeight) : 180.0,
      },
    });

    // Seed default starter gym blocks (Chest, Back, Legs, Shoulders)
    await seedStarterBlocksForUser(user.id);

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
    console.error('Signup error:', error);
    return NextResponse.json(
      { error: 'Failed to create account. Please try again.' },
      { status: 500 }
    );
  }
}
