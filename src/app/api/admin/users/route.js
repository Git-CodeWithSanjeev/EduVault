import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { connectMongo, User } from '@/lib/mongodb';

export async function GET(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    await connectMongo();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(200, Math.max(1, Number.parseInt(searchParams.get('limit') || '50', 10) || 50));
    const skip = (page - 1) * limit;

    const [total, dbUsers] = await Promise.all([
      User.countDocuments({}),
      User.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    const usersList = dbUsers.map((u) => ({
      id: u._id.toString(),
      name: u.name || 'Anonymous User',
      email: u.email,
      avatar: u.avatar || '',
      provider: u.provider || (u.googleId ? 'google' : 'email'),
      role: u.role || 'student',
      isVerified: u.isVerified !== false,
      savedBooksCount: (u.savedBooks || []).length,
      createdAt: u.createdAt || new Date(),
      lastLogin: u.lastLogin || u.updatedAt || u.createdAt,
    }));

    return NextResponse.json({
      success: true,
      count: usersList.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      users: usersList,
    });
  } catch (err) {
    console.error('[Admin Users List Error]:', err);
    return NextResponse.json({ error: 'Failed to load users' }, { status: 500 });
  }
}
