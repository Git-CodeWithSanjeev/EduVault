import { verifyAuthToken } from '@/lib/security';
import { connectToDatabase, User } from '@/lib/mongodb';

export function getBearerToken(request) {
  const authHeader = request.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export async function getAuthSession(request) {
  const payload = verifyAuthToken(getBearerToken(request));
  if (!payload?.email) return null;

  await connectToDatabase();
  const user = await User.findOne({ email: String(payload.email).toLowerCase().trim() });
  if (!user) return null;

  const claimed = Number(payload.tokenVersion || 0);
  const current = Number(user.tokenVersion || 0);
  if (claimed !== current) return null;
  if (user.isVerified === false) return null;

  return { ...payload, user };
}
