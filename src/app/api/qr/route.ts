import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Maximum allowed image size in bytes (2 MB)
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { qrCode: true, name: true, email: true },
    });

    return NextResponse.json({
      success: true,
      qrCode: dbUser?.qrCode || null,
    });
  } catch (error) {
    console.error('Fetch QR code error:', error);
    return NextResponse.json({ error: 'Failed to fetch QR code' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { image } = body;

    if (!image || typeof image !== 'string') {
      return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
    }

    // Validate that it's an image data URL or HTTP URL
    if (!image.startsWith('data:image/') && !image.startsWith('http://') && !image.startsWith('https://')) {
      return NextResponse.json(
        { error: 'Invalid image format. Please upload a PNG, JPEG, WEBP, or GIF image.' },
        { status: 400 }
      );
    }

    // If base64 data URL, calculate and validate approximate size
    if (image.startsWith('data:image/')) {
      // Base64 overhead is ~4/3 of binary size
      const base64Data = image.split(',')[1] || '';
      const estimatedBytes = Math.ceil((base64Data.length * 3) / 4);

      if (estimatedBytes > MAX_FILE_SIZE_BYTES) {
        const sizeInMb = (estimatedBytes / (1024 * 1024)).toFixed(2);
        return NextResponse.json(
          {
            error: `Image size (${sizeInMb} MB) is too large. Maximum allowed size is 2 MB. Please compress or resize your image before uploading.`,
          },
          { status: 400 }
        );
      }
    }

    // Update user's qrCode in database
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { qrCode: image },
      select: {
        id: true,
        qrCode: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'QR code updated successfully',
      qrCode: updated.qrCode,
    });
  } catch (error) {
    console.error('Upload QR code error:', error);
    return NextResponse.json({ error: 'Failed to save QR code' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { qrCode: null },
    });

    return NextResponse.json({
      success: true,
      message: 'QR code deleted successfully',
      qrCode: null,
    });
  } catch (error) {
    console.error('Delete QR code error:', error);
    return NextResponse.json({ error: 'Failed to delete QR code' }, { status: 500 });
  }
}
