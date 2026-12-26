import { VerifyEmailPage } from '@/views/VerifyEmail';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Verify email',
  description: 'Verify your EduVault email address.',
  path: '/verify-email',
  noIndex: true,
});

export default function VerifyEmailRoute() {
  return <VerifyEmailPage />;
}
