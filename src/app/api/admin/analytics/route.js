import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { connectMongo, User } from '@/lib/mongodb';
import { getCatalogStats } from '@/lib/catalog-server';

export async function GET(request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    await connectMongo();
    const allUsers = await User.find({}, 'createdAt provider isVerified savedBooks name email googleId').lean();
    const catalog = getCatalogStats();

    const totalUsers = allUsers.length;
    const verifiedUsers = allUsers.filter((u) => u.isVerified !== false).length;
    const googleUsers = allUsers.filter((u) => u.provider === 'google' || u.googleId).length;
    const emailUsers = Math.max(0, totalUsers - googleUsers);
    const totalSavedBooks = allUsers.reduce((acc, u) => acc + ((u.savedBooks && u.savedBooks.length) || 0), 0);

    const daysArr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayMonth = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const signupsOnDay = allUsers.filter((u) => {
        if (!u.createdAt) return false;
        const uDate = new Date(u.createdAt).toISOString().split('T')[0];
        return uDate === dateKey;
      }).length;

      const cumulativeUsers = allUsers.filter((u) => {
        if (!u.createdAt) return false;
        const uDate = new Date(u.createdAt).toISOString().split('T')[0];
        return uDate <= dateKey;
      }).length;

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
      recentUsers: allUsers.slice(-5).reverse().map((u) => ({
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
