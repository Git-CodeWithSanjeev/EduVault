import { ResetPassword } from '@/views/ResetPassword';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Reset password',
  description: 'Choose a new password for your EduVault account.',
  path: '/reset-password',
  noIndex: true,
});

export default function ResetPasswordRoute() {
  return <ResetPassword />;
}
