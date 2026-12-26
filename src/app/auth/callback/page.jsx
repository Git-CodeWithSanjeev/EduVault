import { AuthCallback } from '@/views/AuthCallback';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Signing in',
  description: 'Completing EduVault sign-in.',
  path: '/auth/callback',
  noIndex: true,
});

export default function AuthCallbackRoute() {
  return <AuthCallback />;
}
