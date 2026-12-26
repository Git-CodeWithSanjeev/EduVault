import { Register } from '@/views/Register';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Create account',
  description: 'Create a free EduVault account to keep your library across devices.',
  path: '/register',
  noIndex: true,
});

export default function RegisterPage() {
  return <Register />;
}
