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

    // Only return workouts where at least one set was marked as done (completed: true)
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
            setLogs: {
              orderBy: { setNumber: 'asc' },
            },
          },
          orderBy: { order: 'asc' },
        },
        block: true,
      },
      orderBy: { startedAt: 'desc' },
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error('Fetch history error:', error);
    return NextResponse.json({ error: 'Failed to fetch workout history' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { workoutLogId, blockName, startedAt, notes, exercises } = body;

    if (!workoutLogId) {
      return NextResponse.json({ error: 'workoutLogId is required' }, { status: 400 });
    }

    const existingLog = await prisma.workoutLog.findFirst({
      where: { id: workoutLogId, userId: user.id },
    });

    if (!existingLog) {
      return NextResponse.json({ error: 'Workout log not found' }, { status: 404 });
    }

    let totalVolume = 0;
    if (Array.isArray(exercises)) {
      for (const ex of exercises) {
        if (Array.isArray(ex.sets || ex.setLogs)) {
          const setList = ex.sets || ex.setLogs;
          for (const s of setList) {
            if (s.completed) {
              const reps = parseInt(s.actualReps) || 0;
              const weight = parseFloat(s.actualWeight) || 0;
              totalVolume += reps * weight;
            }
          }
        }
      }
    }

    // Parse startedAt date if provided
    let startedAtDate = existingLog.startedAt;
    if (startedAt) {
      const parsed = new Date(startedAt);
      if (!isNaN(parsed.getTime())) {
        startedAtDate = parsed;
      }
    }

    // Delete existing exercise logs to replace with edited list
    if (Array.isArray(exercises)) {
      await prisma.exerciseLog.deleteMany({
        where: { workoutLogId: existingLog.id },
      });
    }

    const updatedLog = await prisma.workoutLog.update({
      where: { id: existingLog.id },
      data: {
        blockName: blockName !== undefined ? blockName.trim() : existingLog.blockName,
        startedAt: startedAtDate,
        notes: notes !== undefined ? notes.trim() : existingLog.notes,
        totalVolume,
        exerciseLogs: Array.isArray(exercises)
          ? {
              create: exercises.map((ex: any, exIdx: number) => {
                const sets = ex.sets || ex.setLogs || [];
                return {
                  exerciseName: ex.exerciseName?.trim() || `Exercise ${exIdx + 1}`,
                  order: exIdx,
                  notes: ex.notes?.trim() || '',
                  setLogs: {
                    create: sets.map((s: any, sIdx: number) => ({
                      setNumber: s.setNumber || sIdx + 1,
                      targetReps: parseInt(s.targetReps) || 10,
                      targetWeight: parseFloat(s.targetWeight) || 0,
                      actualReps: parseInt(s.actualReps) || 0,
                      actualWeight: parseFloat(s.actualWeight) || 0,
                      completed: Boolean(s.completed),
                    })),
                  },
                };
              }),
            }
          : undefined,
      },
      include: {
        exerciseLogs: {
          include: {
            setLogs: {
              orderBy: { setNumber: 'asc' },
            },
          },
          orderBy: { order: 'asc' },
        },
        block: true,
      },
    });

    return NextResponse.json({ log: updatedLog });
  } catch (error) {
    console.error('Update history log error:', error);
    return NextResponse.json({ error: 'Failed to update workout log' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    let workoutLogId = searchParams.get('id');

    if (!workoutLogId) {
      try {
        const body = await req.json();
        workoutLogId = body.workoutLogId || body.id;
      } catch {
        // ignore JSON parse error if no body was sent
      }
    }

    if (!workoutLogId) {
      return NextResponse.json({ error: 'workoutLogId is required' }, { status: 400 });
    }

    const existingLog = await prisma.workoutLog.findFirst({
      where: { id: workoutLogId, userId: user.id },
    });

    if (!existingLog) {
      return NextResponse.json({ error: 'Workout log not found' }, { status: 404 });
    }

    await prisma.workoutLog.delete({
      where: { id: existingLog.id },
    });

    return NextResponse.json({ success: true, message: 'Workout log deleted successfully' });
  } catch (error) {
    console.error('Delete history log error:', error);
    return NextResponse.json({ error: 'Failed to delete workout log' }, { status: 500 });
  }
}
