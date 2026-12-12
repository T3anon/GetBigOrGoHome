import { prisma } from './prisma';
import bcrypt from 'bcryptjs';

export const STARTER_BLOCKS = [
  {
    name: 'Chest',
    category: 'Chest',
    description: 'Chest compound pressing and isolation exercises.',
    color: 'amber',
    exercises: [
      { name: 'Barbell Bench Press', order: 0, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 120, notes: '' },
      { name: 'Incline Dumbbell Press', order: 1, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 90, notes: '' },
      { name: 'Dips', order: 2, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 90, notes: '' },
      { name: 'Cable Chest Flyes', order: 3, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 60, notes: '' },
    ],
  },
  {
    name: 'Back',
    category: 'Back',
    description: 'Deadlifts, rows, and vertical pulling.',
    color: 'emerald',
    exercises: [
      { name: 'Deadlift', order: 0, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 150, notes: '' },
      { name: 'Barbell Row', order: 1, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 90, notes: '' },
      { name: 'Lat Pulldown', order: 2, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 75, notes: '' },
      { name: 'Seated Cable Row', order: 3, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 60, notes: '' },
    ],
  },
  {
    name: 'Legs',
    category: 'Legs',
    description: 'Squats, hinges, and leg accessories.',
    color: 'rose',
    exercises: [
      { name: 'Barbell Squat', order: 0, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 150, notes: '' },
      { name: 'Romanian Deadlift', order: 1, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 90, notes: '' },
      { name: 'Leg Press', order: 2, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 90, notes: '' },
      { name: 'Calf Raises', order: 3, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 45, notes: '' },
    ],
  },
  {
    name: 'Shoulders & Arms',
    category: 'Shoulders / Arms',
    description: 'Overhead press, lateral raises, triceps, and biceps.',
    color: 'blue',
    exercises: [
      { name: 'Overhead Press', order: 0, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 120, notes: '' },
      { name: 'Dumbbell Lateral Raise', order: 1, targetSets: 4, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 60, notes: '' },
      { name: 'Tricep Pushdown', order: 2, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 60, notes: '' },
      { name: 'Barbell Bicep Curl', order: 3, targetSets: 3, targetReps: 0, targetWeight: 0, weightUnit: 'lbs', restTimeSeconds: 60, notes: '' },
    ],
  },
];

export async function seedStarterBlocksForUser(userId: string) {
  for (const blockData of STARTER_BLOCKS) {
    const block = await prisma.workoutBlock.create({
      data: {
        userId,
        name: blockData.name,
        category: blockData.category,
        description: blockData.description,
        color: blockData.color,
      },
    });

    for (const ex of blockData.exercises) {
      await prisma.blockExercise.create({
        data: {
          blockId: block.id,
          name: ex.name,
          order: ex.order,
          targetSets: ex.targetSets,
          targetReps: ex.targetReps || 0,
          targetWeight: ex.targetWeight || 0,
          weightUnit: ex.weightUnit || 'lbs',
          restTimeSeconds: ex.restTimeSeconds || 90,
          notes: ex.notes || '',
        },
      });
    }
  }
}

export async function ensureAdminUser() {
  try {
    const adminEmail = 'admin123';
    let adminUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: 'admin123' },
          { email: 'admin123@gym.local' },
          { name: 'admin123' },
        ],
      },
    });

    if (!adminUser) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      adminUser = await prisma.user.create({
        data: {
          email: 'admin123',
          name: 'admin123',
          password: hashedPassword,
          weight: 185,
          goalWeight: 180,
        },
      });
      await seedStarterBlocksForUser(adminUser.id);
    }

    return adminUser;
  } catch (error) {
    console.error('Error ensuring admin user:', error);
    return null;
  }
}
