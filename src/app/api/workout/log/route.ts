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
    const {
      workoutLogId,
      blockId,
      scheduledWorkoutId,
      blockName,
      startedAt,
      completedAt,
      durationMinutes,
      status = 'COMPLETED',
      notes,
      exercises,
    } = body;

    let totalVolume = 0;

    // Calculate total volume lifted
    if (Array.isArray(exercises)) {
      for (const ex of exercises) {
        if (Array.isArray(ex.sets)) {
          for (const s of ex.sets) {
            if (s.completed) {
              const reps = parseInt(s.actualReps) || 0;
              const weight = parseFloat(s.actualWeight) || 0;
              totalVolume += reps * weight;
            }
          }
        }
      }
    }

    let workoutLog;

    if (workoutLogId) {
      // Find existing log owned by user
      const existing = await prisma.workoutLog.findFirst({
        where: { id: workoutLogId, userId: user.id },
      });

      if (existing) {
        // Delete old exercise logs to recreate with updated set state
        await prisma.exerciseLog.deleteMany({
          where: { workoutLogId: existing.id },
        });

        workoutLog = await prisma.workoutLog.update({
          where: { id: existing.id },
          data: {
            blockId: blockId || existing.blockId,
            scheduledWorkoutId: scheduledWorkoutId || existing.scheduledWorkoutId,
            blockName: blockName || existing.blockName,
            completedAt: status === 'COMPLETED' ? new Date() : existing.completedAt,
            durationMinutes: parseInt(durationMinutes) || existing.durationMinutes,
            status: status || existing.status,
            totalVolume,
            notes: notes !== undefined ? notes.trim() : existing.notes,
          },
        });
      }
    }

    if (!workoutLog && scheduledWorkoutId) {
      // Check if a workoutLog already exists for this scheduled workout
      const existingByScheduled = await prisma.workoutLog.findFirst({
        where: { scheduledWorkoutId, userId: user.id },
        orderBy: { updatedAt: 'desc' },
      });

      if (existingByScheduled) {
        await prisma.exerciseLog.deleteMany({
          where: { workoutLogId: existingByScheduled.id },
        });

        workoutLog = await prisma.workoutLog.update({
          where: { id: existingByScheduled.id },
          data: {
            blockId: blockId || existingByScheduled.blockId,
            blockName: blockName || existingByScheduled.blockName,
            completedAt: status === 'COMPLETED' ? new Date() : existingByScheduled.completedAt,
            durationMinutes: parseInt(durationMinutes) || existingByScheduled.durationMinutes,
            status: status || existingByScheduled.status,
            totalVolume,
            notes: notes !== undefined ? notes.trim() : existingByScheduled.notes,
          },
        });
      }
    }

    if (!workoutLog && blockId) {
      // Check if a workoutLog already exists from today for this block
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const existingToday = await prisma.workoutLog.findFirst({
        where: {
          userId: user.id,
          blockId: blockId,
          createdAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        orderBy: { updatedAt: 'desc' },
      });

      if (existingToday) {
        await prisma.exerciseLog.deleteMany({
          where: { workoutLogId: existingToday.id },
        });

        workoutLog = await prisma.workoutLog.update({
          where: { id: existingToday.id },
          data: {
            scheduledWorkoutId: scheduledWorkoutId || existingToday.scheduledWorkoutId,
            blockName: blockName || existingToday.blockName,
            completedAt: status === 'COMPLETED' ? new Date() : existingToday.completedAt,
            durationMinutes: parseInt(durationMinutes) || existingToday.durationMinutes,
            status: status || existingToday.status,
            totalVolume,
            notes: notes !== undefined ? notes.trim() : existingToday.notes,
          },
        });
      }
    }

    if (!workoutLog) {
      workoutLog = await prisma.workoutLog.create({
        data: {
          userId: user.id,
          blockId: blockId || null,
          scheduledWorkoutId: scheduledWorkoutId || null,
          blockName: blockName || 'Custom Workout',
          startedAt: startedAt ? new Date(startedAt) : new Date(),
          completedAt: completedAt ? new Date(completedAt) : new Date(),
          durationMinutes: parseInt(durationMinutes) || 45,
          status: status || 'COMPLETED',
          totalVolume,
          notes: notes?.trim() || '',
        },
      });
    }

    if (Array.isArray(exercises)) {
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        const exerciseLog = await prisma.exerciseLog.create({
          data: {
            workoutLogId: workoutLog.id,
            exerciseName: ex.name || ex.exerciseName || `Exercise ${i + 1}`,
            order: i,
            notes: ex.notes || '',
          },
        });

        if (Array.isArray(ex.sets)) {
          for (let sIdx = 0; sIdx < ex.sets.length; sIdx++) {
            const s = ex.sets[sIdx];
            const isCompleted = s.completed !== undefined ? Boolean(s.completed) : false;
            const enteredReps = parseInt(s.actualReps);
            const reps = !isNaN(enteredReps) ? enteredReps : (isCompleted && s.prevReps ? parseInt(s.prevReps) : 0);

            const enteredWeight = parseFloat(s.actualWeight);
            const weight = !isNaN(enteredWeight) ? enteredWeight : (isCompleted && s.prevWeight ? parseFloat(s.prevWeight) : 0);

            await prisma.setLog.create({
              data: {
                exerciseLogId: exerciseLog.id,
                setNumber: s.setNumber || sIdx + 1,
                targetReps: reps || 0,
                targetWeight: weight || 0,
                actualReps: reps,
                actualWeight: weight,
                completed: isCompleted,
              },
            });
          }
        }
      }
    }

    // If marked completed and there was a scheduled workout, mark it as COMPLETED
    if (status === 'COMPLETED' && (scheduledWorkoutId || workoutLog.scheduledWorkoutId)) {
      const sId = scheduledWorkoutId || workoutLog.scheduledWorkoutId;
      if (sId) {
        await prisma.scheduledWorkout.update({
          where: { id: sId },
          data: { status: 'COMPLETED' },
        });
      }
    }

    const fullLog = await prisma.workoutLog.findUnique({
      where: { id: workoutLog.id },
      include: {
        exerciseLogs: {
          include: {
            setLogs: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, log: fullLog }, { status: 201 });
  } catch (error) {
    console.error('Log workout error:', error);
    return NextResponse.json({ error: 'Failed to save workout log' }, { status: 500 });
  }
}
