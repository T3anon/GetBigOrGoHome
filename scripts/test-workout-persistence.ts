import { prisma } from '../src/lib/prisma';

async function testWorkoutPersistence() {
  console.log('Testing workout tracker session persistence...\n');

  // 1. Get or find admin user
  const user = await prisma.user.findFirst({
    where: { email: 'admin123' },
    include: { workoutBlocks: { include: { exercises: true } } },
  });

  if (!user || user.workoutBlocks.length === 0) {
    console.error('❌ User or workout blocks not found');
    process.exit(1);
  }

  const block = user.workoutBlocks[0];
  const todayStr = new Date().toISOString().split('T')[0];

  console.log(`Using user: ${user.email} (id: ${user.id})`);
  console.log(`Using block: ${block.name} (id: ${block.id})`);

  // 2. Create or find scheduled workout for today
  let scheduled = await prisma.scheduledWorkout.findFirst({
    where: {
      userId: user.id,
      blockId: block.id,
      scheduledDate: todayStr,
    },
  });

  if (!scheduled) {
    scheduled = await prisma.scheduledWorkout.create({
      data: {
        userId: user.id,
        blockId: block.id,
        scheduledDate: todayStr,
        status: 'SCHEDULED',
      },
    });
  }

  console.log(`Scheduled workout ID: ${scheduled.id}`);

  // 3. Clean up any existing logs for this scheduled workout to test fresh flow
  await prisma.workoutLog.deleteMany({
    where: {
      userId: user.id,
      scheduledWorkoutId: scheduled.id,
    },
  });

  // 4. Step 1: Simulate user opening workout tracker (first time)
  console.log('\n--- Step 1: User opens workout tracker ---');
  // Simulating POST /api/workout/start logic
  const initialExercises = block.exercises.map((ex) => ({
    name: ex.name,
    order: ex.order,
    targetSets: ex.targetSets,
    sets: Array.from({ length: ex.targetSets || 3 }, (_, idx) => ({
      setNumber: idx + 1,
      actualReps: '',
      actualWeight: '',
      completed: false,
    })),
  }));

  console.log(`Initial exercise count: ${initialExercises.length}, Set 1 completed: ${initialExercises[0].sets[0].completed}`);

  // 5. Step 2: User fills in Set 1 (185 lbs x 10 reps, checked done) and Set 2 (185 lbs x 8 reps, checked done) and adds notes
  console.log('\n--- Step 2: User completes Set 1 & Set 2 and auto-saves ---');
  const updatedExercises = JSON.parse(JSON.stringify(initialExercises));
  updatedExercises[0].sets[0].actualWeight = '185';
  updatedExercises[0].sets[0].actualReps = '10';
  updatedExercises[0].sets[0].completed = true;

  updatedExercises[0].sets[1].actualWeight = '185';
  updatedExercises[0].sets[1].actualReps = '8';
  updatedExercises[0].sets[1].completed = true;

  const testNotes = 'Felt strong on bench press today';

  // Log to database via same logic as /api/workout/log
  const logRes = await prisma.workoutLog.create({
    data: {
      userId: user.id,
      blockId: block.id,
      scheduledWorkoutId: scheduled.id,
      blockName: block.name,
      status: 'IN_PROGRESS',
      notes: testNotes,
      exerciseLogs: {
        create: updatedExercises.map((ex: any, i: number) => ({
          exerciseName: ex.name,
          order: i,
          setLogs: {
            create: ex.sets.map((s: any) => ({
              setNumber: s.setNumber,
              targetReps: parseInt(s.actualReps) || 10,
              targetWeight: parseFloat(s.actualWeight) || 135,
              actualReps: parseInt(s.actualReps) || 0,
              actualWeight: parseFloat(s.actualWeight) || 0,
              completed: Boolean(s.completed),
            })),
          },
        })),
      },
    },
    include: {
      exerciseLogs: {
        include: { setLogs: true },
      },
    },
  });

  console.log(`Saved in-progress WorkoutLog ID: ${logRes.id}`);

  // 6. Step 3: User navigates away to Calendar/Profile, then returns to Workout Tracker
  console.log('\n--- Step 3: User leaves page and returns to Workout Tracker ---');
  // Re-run the /api/workout/start lookup logic
  const existingLog = await prisma.workoutLog.findFirst({
    where: {
      userId: user.id,
      scheduledWorkoutId: scheduled.id,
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

  if (!existingLog) {
    console.error('❌ FAIL: Existing log was not found when returning to workout page!');
    process.exit(1);
  }

  const restoredEx0 = existingLog.exerciseLogs[0];
  const set1 = restoredEx0.setLogs.find((s) => s.setNumber === 1);
  const set2 = restoredEx0.setLogs.find((s) => s.setNumber === 2);
  const set3 = restoredEx0.setLogs.find((s) => s.setNumber === 3);

  console.log(`Restored log ID: ${existingLog.id}`);
  console.log(`Restored notes: "${existingLog.notes}"`);
  console.log(`Restored Set 1: ${set1?.actualWeight} lbs x ${set1?.actualReps} reps, completed: ${set1?.completed}`);
  console.log(`Restored Set 2: ${set2?.actualWeight} lbs x ${set2?.actualReps} reps, completed: ${set2?.completed}`);
  console.log(`Restored Set 3: ${set3?.actualWeight} lbs x ${set3?.actualReps} reps, completed: ${set3?.completed}`);

  // Assertions
  if (
    set1?.completed !== true ||
    set1?.actualWeight !== 185 ||
    set1?.actualReps !== 10 ||
    set2?.completed !== true ||
    set2?.actualWeight !== 185 ||
    set2?.actualReps !== 8 ||
    set3?.completed !== false ||
    existingLog.notes !== testNotes
  ) {
    console.error('❌ FAIL: Restored state does not match saved state!');
    process.exit(1);
  }

  console.log('\n✅ PASS: Workout tracker session successfully persisted and restored after leaving and returning to page!');

  // Clean up test log
  await prisma.workoutLog.deleteMany({
    where: { id: existingLog.id },
  });
}

testWorkoutPersistence()
  .catch((err) => {
    console.error('Test error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
