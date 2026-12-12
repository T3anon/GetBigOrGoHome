import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const block = await prisma.workoutBlock.findFirst({
      where: {
        id: params.id,
        userId: user.id,
      },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!block) {
      return NextResponse.json({ error: 'Workout block not found' }, { status: 404 });
    }

    return NextResponse.json({ block });
  } catch (error) {
    console.error('Fetch block error:', error);
    return NextResponse.json({ error: 'Failed to fetch block' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const block = await prisma.workoutBlock.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!block) {
      return NextResponse.json({ error: 'Workout block not found' }, { status: 404 });
    }

    const body = await req.json();
    const { name, category, description, color, exercises } = body;

    await prisma.workoutBlock.update({
      where: { id: params.id },
      data: {
        name: name ? name.trim() : block.name,
        category: category !== undefined ? category.trim() : block.category,
        description: description !== undefined ? description.trim() : block.description,
        color: color || block.color,
      },
    });

    // If exercises array is provided, replace or update them
    if (Array.isArray(exercises)) {
      // Remove old exercises and insert updated ones to ensure fresh ordering & customization
      await prisma.blockExercise.deleteMany({
        where: { blockId: params.id },
      });

      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        if (ex.name && ex.name.trim()) {
          await prisma.blockExercise.create({
            data: {
              blockId: params.id,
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

    const updated = await prisma.workoutBlock.findUnique({
      where: { id: params.id },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    return NextResponse.json({ block: updated });
  } catch (error) {
    console.error('Update block error:', error);
    return NextResponse.json({ error: 'Failed to update block' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const block = await prisma.workoutBlock.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!block) {
      return NextResponse.json({ error: 'Workout block not found' }, { status: 404 });
    }

    await prisma.workoutBlock.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true, message: 'Workout block deleted' });
  } catch (error) {
    console.error('Delete block error:', error);
    return NextResponse.json({ error: 'Failed to delete block' }, { status: 500 });
  }
}
