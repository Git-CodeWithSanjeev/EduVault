import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAdmin } from '@/lib/admin-auth';

export async function POST(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  const uri = (process.env.MONGODB_URI || '').trim();

  if (!uri) {
    return NextResponse.json(
      {
        success: false,
        error: 'MongoDB URI is required. Please set MONGODB_URI in the host environment.',
      },
      { status: 200 }
    );
  }

  const startTime = Date.now();
  try {
    const tempConn = await mongoose.createConnection(uri, {
      serverSelectionTimeoutMS: 6000,
      connectTimeoutMS: 6000,
    }).asPromise();

    await tempConn.db.admin().ping();
    const collections = await tempConn.db.listCollections().toArray();
    const duration = Date.now() - startTime;

    await tempConn.close();

    return NextResponse.json({
      success: true,
      latencyMs: duration,
      databaseName: tempConn.name || 'eduvault',
      collectionsCount: collections.length,
      collections: collections.map((c) => c.name),
      message: `MongoDB connected successfully in ${duration}ms!`,
    });
  } catch (err) {
    console.error('[Admin MongoDB Test Error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'MongoDB connection failed',
        latencyMs: Date.now() - startTime,
      },
      { status: 200 }
    );
  }
}
