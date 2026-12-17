import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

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

    // Check if there is already an existing WorkoutLog for this session
    let existingLog = null;
    if (scheduledWorkoutId) {
      existingLog = await prisma.workoutLog.findFirst({
        where: {
          userId: user.id,
          scheduledWorkoutId: scheduledWorkoutId,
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
        },
        orderBy: { updatedAt: 'desc' },
      });
    }

    if (!existingLog && targetBlockId) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      existingLog = await prisma.workoutLog.findFirst({
        where: {
          userId: user.id,
          blockId: targetBlockId,
          createdAt: {
            gte: startOfDay,
            lte: endOfDay,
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
        },
        orderBy: { updatedAt: 'desc' },
      });
    }

    // Build exercise states with previous historical hints and any existing logged sets
    const exercisesWithData = await Promise.all(
      block.exercises.map(async (ex, exIndex) => {
        // Find most recent exercise log (excluding current session's log) that has completed or logged sets
        const prevExerciseLog = await prisma.exerciseLog.findFirst({
          where: {
            exerciseName: {
              equals: ex.name.trim(),
              mode: 'insensitive',
            },
            workoutLog: {
              userId: user.id,
              ...(existingLog ? { id: { not: existingLog.id } } : {}),
            },
            setLogs: {
              some: {
                OR: [
                  { completed: true },
                  { actualReps: { gt: 0 } },
                  { actualWeight: { gt: 0 } },
                ],
              },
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
              createdAt: 'desc',
            },
          },
        });

        const prevSets = (prevExerciseLog?.setLogs || []).filter(
          (s) => s.completed || s.actualReps > 0 || s.actualWeight > 0
        );

        // Check if existingLog has logs for this exercise (by name or by order)
        const matchingExistingExLog = existingLog?.exerciseLogs.find(
          (el) => el.exerciseName.toLowerCase() === ex.name.toLowerCase() || el.order === exIndex
        );

        let sets: any[] = [];

        if (matchingExistingExLog && matchingExistingExLog.setLogs.length > 0) {
          // Reconstruct sets from existing log
          sets = matchingExistingExLog.setLogs.map((setLog, sIndex) => {
            const prevSet = prevSets[sIndex] || prevSets[prevSets.length - 1];
            const prevWeight =
              prevSet && prevSet.actualWeight > 0
                ? prevSet.actualWeight
                : prevSet && prevSet.targetWeight > 0
                ? prevSet.targetWeight
                : null;
            const prevReps =
              prevSet && prevSet.actualReps > 0
                ? prevSet.actualReps
                : prevSet && prevSet.targetReps > 0
                ? prevSet.targetReps
                : null;

            // If the set was completed or had entered values, preserve them
            let actualReps: string | number = '';
            let actualWeight: string | number = '';

            if (setLog.completed) {
              actualReps = setLog.actualReps !== undefined && setLog.actualReps !== null ? setLog.actualReps : '';
              actualWeight = setLog.actualWeight !== undefined && setLog.actualWeight !== null ? setLog.actualWeight : '';
            } else {
              // Incomplete set: if actuals are non-zero, preserve what the user typed
              if (setLog.actualReps > 0) {
                actualReps = setLog.actualReps;
              }
              if (setLog.actualWeight > 0) {
                actualWeight = setLog.actualWeight;
              }
            }

            return {
              setNumber: setLog.setNumber || sIndex + 1,
              targetReps: setLog.targetReps || ex.targetReps || 0,
              targetWeight: setLog.targetWeight || ex.targetWeight || 0,
              actualReps,
              actualWeight,
              prevWeight,
              prevReps,
              completed: Boolean(setLog.completed),
            };
          });

          // If block template requires more sets than logged, add remaining blank sets
          const targetSetsCount = ex.targetSets || 3;
          if (sets.length < targetSetsCount) {
            for (let i = sets.length; i < targetSetsCount; i++) {
              const prevSet = prevSets[i] || prevSets[prevSets.length - 1];
              const prevWeight =
                prevSet && prevSet.actualWeight > 0
                  ? prevSet.actualWeight
                  : prevSet && prevSet.targetWeight > 0
                  ? prevSet.targetWeight
                  : null;
              const prevReps =
                prevSet && prevSet.actualReps > 0
                  ? prevSet.actualReps
                  : prevSet && prevSet.targetReps > 0
                  ? prevSet.targetReps
                  : null;

              sets.push({
                setNumber: i + 1,
                targetReps: ex.targetReps || 0,
                targetWeight: ex.targetWeight || 0,
                actualReps: '',
                actualWeight: '',
                prevWeight,
                prevReps,
                completed: false,
              });
            }
          }
        } else {
          // Fresh template sets
          sets = Array.from({ length: ex.targetSets || 3 }, (_, index) => {
            const prevSet = prevSets[index] || prevSets[prevSets.length - 1];
            const prevWeight =
              prevSet && prevSet.actualWeight > 0
                ? prevSet.actualWeight
                : prevSet && prevSet.targetWeight > 0
                ? prevSet.targetWeight
                : null;
            const prevReps =
              prevSet && prevSet.actualReps > 0
                ? prevSet.actualReps
                : prevSet && prevSet.targetReps > 0
                ? prevSet.targetReps
                : null;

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
        }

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

    const lastSavedTime = existingLog?.updatedAt
      ? new Date(existingLog.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : null;

    // Construct active workout session state
    const sessionData = {
      blockId: block.id,
      blockName: block.name,
      blockCategory: block.category,
      blockColor: block.color,
      scheduledWorkoutId: scheduledWorkout?.id || existingLog?.scheduledWorkoutId || null,
      scheduledDate: scheduledWorkout?.scheduledDate || null,
      workoutLogId: existingLog?.id || null,
      status: existingLog?.status || scheduledWorkout?.status || 'SCHEDULED',
      notes: existingLog?.notes || '',
      lastSavedTime,
      startedAt: existingLog?.startedAt ? existingLog.startedAt.toISOString() : new Date().toISOString(),
      exercises: exercisesWithData,
    };

    return NextResponse.json({ session: sessionData });
  } catch (error) {
    console.error('Start workout error:', error);
    return NextResponse.json({ error: 'Failed to start workout session' }, { status: 500 });
  }
}
