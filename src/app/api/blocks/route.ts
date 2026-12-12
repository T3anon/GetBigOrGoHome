import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const blocks = await prisma.workoutBlock.findMany({
      where: { userId: user.id },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ blocks });
  } catch (error) {
    console.error('Fetch blocks error:', error);
    return NextResponse.json({ error: 'Failed to fetch blocks' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, category, description, color, exercises } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Block name is required' }, { status: 400 });
    }

    const block = await prisma.workoutBlock.create({
      data: {
        userId: user.id,
        name: name.trim(),
        category: category?.trim() || 'General Strength',
        description: description?.trim() || '',
        color: color || 'emerald',
      },
    });

    if (Array.isArray(exercises) && exercises.length > 0) {
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        if (ex.name && ex.name.trim()) {
          await prisma.blockExercise.create({
            data: {
              blockId: block.id,
              name: ex.name.trim(),
              order: i,
              targetSets: parseInt(ex.targetSets) || 3,
              targetReps: parseInt(ex.targetReps) || 0,
              targetWeight: parseFloat(ex.targetWeight) || 0,
              weightUnit: ex.weightUnit || 'lbs',
              restTimeSeconds: parseInt(ex.restTimeSeconds) || 90,
              notes: ex.notes?.trim() || '',
            },
          });
        }
      }
    }

    const fullBlock = await prisma.workoutBlock.findUnique({
      where: { id: block.id },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    return NextResponse.json({ block: fullBlock }, { status: 201 });
  } catch (error) {
    console.error('Create block error:', error);
    return NextResponse.json({ error: 'Failed to create workout block' }, { status: 500 });
  }
}
