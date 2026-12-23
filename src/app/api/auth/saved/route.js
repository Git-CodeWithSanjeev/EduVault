import { NextResponse } from 'next/server';
import { connectToDatabase, User } from '@/lib/mongodb';
import { verifyAuthToken } from '@/lib/security';

function getSession(request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifyAuthToken(token);
  if (!payload?.email) return null;
  return payload;
}

function cleanIds(list) {
  if (!Array.isArray(list)) return [];
  return Array.from(new Set(list.filter((id) => typeof id === 'string' && id.length > 0 && id.length < 200))).slice(0, 500);
}

export async function GET(request) {
  const session = getSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in to sync your library.' }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const user = await User.findOne({ email: String(session.email).toLowerCase() }).lean();
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, savedBooks: cleanIds(user.savedBooks) });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Could not load saved items.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const session = getSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in to sync your library.' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const savedBooks = cleanIds(body?.savedBooks);
    await connectToDatabase();
    const user = await User.findOneAndUpdate(
      { email: String(session.email).toLowerCase() },
      { $set: { savedBooks } },
      { new: true }
    ).lean();
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, savedBooks: cleanIds(user.savedBooks) });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Could not save library.' }, { status: 500 });
  }
}
