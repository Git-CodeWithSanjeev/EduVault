import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { connectMongo, User } from '@/lib/mongodb';
import { getCatalogStats } from '@/lib/catalog-server';

export async function GET(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    await connectMongo();
    const catalog = getCatalogStats();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);

    const [totalUsers, verifiedUsers, googleUsers, savedAgg, recentWindow, recentUsers] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isVerified: { $ne: false } }),
      User.countDocuments({ $or: [{ provider: 'google' }, { googleId: { $nin: ['', null] } }] }),
      User.aggregate([{ $group: { _id: null, total: { $sum: { $size: { $ifNull: ['$savedBooks', []] } } } } }]),
      User.find({ createdAt: { $gte: start } }, 'createdAt').lean(),
      User.find({}, 'createdAt name email provider').sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const emailUsers = Math.max(0, totalUsers - googleUsers);
    const totalSavedBooks = Number(savedAgg?.[0]?.total || 0);

    const daysArr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayMonth = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const signupsOnDay = recentWindow.filter((u) => {
        if (!u.createdAt) return false;
        return new Date(u.createdAt).toISOString().split('T')[0] === dateKey;
      }).length;

      const cumulativeUsers = await User.countDocuments({
        createdAt: { $lte: new Date(`${dateKey}T23:59:59.999Z`) },
      });

      daysArr.push({
        day: dayName,
        date: dayMonth,
        signups: signupsOnDay,
        cumulative: cumulativeUsers,
      });
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers,
        verifiedUsers,
        googleUsers,
        emailUsers,
        totalBooks: catalog.books,
        ncertTextbooks: catalog.ncertTextbooks,
        videos: catalog.videos,
        totalSavedBooks,
      },
      chartData: daysArr,
      recentUsers: recentUsers.map((u) => ({
        name: u.name || 'Student',
        email: u.email,
        provider: u.provider || 'email',
        date: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent',
      })),
    });
  } catch (err) {
    console.error('[Admin Analytics Error]:', err);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
