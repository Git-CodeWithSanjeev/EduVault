import { Profile } from '@/views/Profile';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Profile',
  description: 'Manage your EduVault profile and study preferences.',
  path: '/profile',
  noIndex: true,
});

export default function ProfilePage() {
  return <Profile />;
}
