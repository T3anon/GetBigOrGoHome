import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const scheduled = await prisma.scheduledWorkout.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!scheduled) {
      return NextResponse.json({ error: 'Scheduled workout not found' }, { status: 404 });
    }

    const body = await req.json();
    const { scheduledDate, status, notes } = body;

    const updated = await prisma.scheduledWorkout.update({
      where: { id: params.id },
      data: {
        scheduledDate: scheduledDate || scheduled.scheduledDate,
        status: status || scheduled.status,
        notes: notes !== undefined ? notes : scheduled.notes,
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

    return NextResponse.json({ scheduledWorkout: updated });
  } catch (error) {
    console.error('Update scheduled workout error:', error);
    return NextResponse.json({ error: 'Failed to update scheduled workout' }, { status: 500 });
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

    const scheduled = await prisma.scheduledWorkout.findFirst({
      where: { id: params.id, userId: user.id },
    });

    if (!scheduled) {
      return NextResponse.json({ error: 'Scheduled workout not found' }, { status: 404 });
    }

    await prisma.scheduledWorkout.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true, message: 'Scheduled workout removed' });
  } catch (error) {
    console.error('Delete scheduled workout error:', error);
    return NextResponse.json({ error: 'Failed to delete scheduled workout' }, { status: 500 });
  }
}
