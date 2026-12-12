import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const logs = await prisma.workoutLog.findMany({
      where: { userId: user.id },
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

    return NextResponse.json({ logs });
  } catch (error) {
    console.error('Fetch history error:', error);
    return NextResponse.json({ error: 'Failed to fetch workout history' }, { status: 500 });
  }
}
