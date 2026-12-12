import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { blockId, scheduledWorkoutId } = body;

    let targetBlockId = blockId;
    let scheduledWorkout = null;

    if (scheduledWorkoutId) {
      scheduledWorkout = await prisma.scheduledWorkout.findFirst({
        where: { id: scheduledWorkoutId, userId: user.id },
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

      if (scheduledWorkout) {
        targetBlockId = scheduledWorkout.blockId;
      }
    }

    if (!targetBlockId) {
      return NextResponse.json({ error: 'blockId or scheduledWorkoutId is required' }, { status: 400 });
    }

    const block = await prisma.workoutBlock.findFirst({
      where: { id: targetBlockId, userId: user.id },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!block) {
      return NextResponse.json({ error: 'Workout block not found' }, { status: 404 });
    }

    // For each exercise in the block, find previous logged performance from previous workouts
    const exercisesWithPrev = await Promise.all(
      block.exercises.map(async (ex) => {
        // Find most recent completed workout log that contains an exercise with this name
        const prevExerciseLog = await prisma.exerciseLog.findFirst({
          where: {
            exerciseName: {
              equals: ex.name,
            },
            workoutLog: {
              userId: user.id,
              status: 'COMPLETED',
            },
          },
          include: {
            setLogs: {
              orderBy: { setNumber: 'asc' },
            },
            workoutLog: true,
          },
          orderBy: {
            workoutLog: {
              completedAt: 'desc',
            },
          },
        });

        const prevSets = prevExerciseLog?.setLogs || [];

        const sets = Array.from({ length: ex.targetSets || 3 }, (_, index) => {
          const prevSet = prevSets[index] || prevSets[prevSets.length - 1];
          const prevWeight = prevSet && prevSet.actualWeight > 0 ? prevSet.actualWeight : null;
          const prevReps = prevSet && prevSet.actualReps > 0 ? prevSet.actualReps : null;

          return {
            setNumber: index + 1,
            targetReps: ex.targetReps || 0,
            targetWeight: ex.targetWeight || 0,
            actualReps: '',
            actualWeight: '',
            prevWeight,
            prevReps,
            completed: false,
          };
        });

        return {
          id: ex.id,
          name: ex.name,
          order: ex.order,
          notes: ex.notes,
          restTimeSeconds: ex.restTimeSeconds || 90,
          targetSets: ex.targetSets,
          targetReps: ex.targetReps,
          targetWeight: ex.targetWeight,
          weightUnit: ex.weightUnit || 'lbs',
          sets,
        };
      })
    );

    // Construct initial active workout state
    const sessionData = {
      blockId: block.id,
      blockName: block.name,
      blockCategory: block.category,
      blockColor: block.color,
      scheduledWorkoutId: scheduledWorkout?.id || null,
      scheduledDate: scheduledWorkout?.scheduledDate || null,
      startedAt: new Date().toISOString(),
      exercises: exercisesWithPrev,
    };

    return NextResponse.json({ session: sessionData });
  } catch (error) {
    console.error('Start workout error:', error);
    return NextResponse.json({ error: 'Failed to start workout session' }, { status: 500 });
  }
}
