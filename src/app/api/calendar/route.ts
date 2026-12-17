import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get('start');
    const endDate = searchParams.get('end');

    const whereClause: any = { userId: user.id };
    if (startDate && endDate) {
      whereClause.scheduledDate = {
        gte: startDate,
        lte: endDate,
      };
    }

    const scheduledWorkouts = await prisma.scheduledWorkout.findMany({
      where: whereClause,
      include: {
        block: {
          include: {
            exercises: {
              orderBy: { order: 'asc' },
            },
          },
        },
        logs: {
          include: {
            exerciseLogs: {
              include: {
                setLogs: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledDate: 'asc' },
    });

    // Also fetch completed workout logs within this range (history)
    const logs = await prisma.workoutLog.findMany({
      where: {
        userId: user.id,
        exerciseLogs: {
          some: {
            setLogs: {
              some: {
                completed: true,
              },
            },
          },
        },
      },
      include: {
        exerciseLogs: {
          include: {
            setLogs: true,
          },
        },
        block: true,
      },
      orderBy: { startedAt: 'desc' },
    });

    return NextResponse.json({ scheduledWorkouts, logs });
  } catch (error) {
    console.error('Fetch calendar workouts error:', error);
    return NextResponse.json({ error: 'Failed to fetch calendar workouts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { blockId, scheduledDate, notes } = body;

    if (!blockId || !scheduledDate) {
      return NextResponse.json(
        { error: 'blockId and scheduledDate are required' },
        { status: 400 }
      );
    }

    // Verify block belongs to user
    const block = await prisma.workoutBlock.findFirst({
      where: { id: blockId, userId: user.id },
    });

    if (!block) {
      return NextResponse.json({ error: 'Workout block not found' }, { status: 404 });
    }

    const scheduled = await prisma.scheduledWorkout.create({
      data: {
        userId: user.id,
        blockId,
        scheduledDate, // format YYYY-MM-DD
        status: 'SCHEDULED',
        notes: notes?.trim() || '',
      },
      include: {
        block: {
          include: {
            exercises: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    return NextResponse.json({ scheduledWorkout: scheduled }, { status: 201 });
  } catch (error) {
    console.error('Schedule workout error:', error);
    return NextResponse.json({ error: 'Failed to schedule workout' }, { status: 500 });
  }
}
