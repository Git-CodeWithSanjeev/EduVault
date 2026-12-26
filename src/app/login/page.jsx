import { Login } from '@/views/Login';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Sign in',
  description: 'Sign in to EduVault to sync your saved books and reading progress.',
  path: '/login',
  noIndex: true,
});

export default function LoginPage() {
  return <Login />;
}
