import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, fitnessGoal, experienceLevel, weight, goalWeight, bio } = body;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: name ? name.trim() : user.name,
        fitnessGoal: fitnessGoal !== undefined ? fitnessGoal.trim() : user.fitnessGoal,
        experienceLevel: experienceLevel !== undefined ? experienceLevel.trim() : user.experienceLevel,
        weight: weight !== undefined ? parseFloat(weight) : user.weight,
        goalWeight: goalWeight !== undefined ? parseFloat(goalWeight) : user.goalWeight,
        bio: bio !== undefined ? bio.trim() : user.bio,
      },
      select: {
        id: true,
        email: true,
        name: true,
        fitnessGoal: true,
        experienceLevel: true,
        weight: true,
        goalWeight: true,
        bio: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
